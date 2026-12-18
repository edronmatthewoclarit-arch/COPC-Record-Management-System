import { useEffect, useState, useRef } from "react";
import mammoth from "mammoth";
import { initialDocuments, validateDocumentFile } from "../../api/CopcViewAPI/document.api";
import Modal from "../../components/ui/Modal";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const SERVER_BASE = API_BASE.replace(/\/api$/, "");

export function DocumentDetails({
  index = 0,
  document: passedDoc,
  documents = initialDocuments,
  setPage,
  source = "documents",
  record,
  parentRequirement,
  userRole = "Program Head",
  token: passedToken = "",
  onUpdateDocumentStatus,
  onResubmitFile,
  openApprove,
  openRevision,
}) {
  const authToken =
    passedToken ||
    (typeof window !== "undefined" ? localStorage.getItem("copc-token") || "" : "");
  const resubmitInputRef = useRef(null);
  const base =
    passedDoc ||
    documents[index] ||
    initialDocuments[index] ||
    initialDocuments[0];

  const formatFileName = (name) => {
    if (!name) return "Document.pdf";
    if (/\.[a-z0-9]{2,5}$/i.test(name)) return name;
    return `${name.replace(/\s+/g, "_")}.pdf`;
  };

  const initialDoc = record
    ? {
        id: record.documentId || record.id,
        documentId: record.documentId || null,
        recordId: record.recordId || record.id,
        name: record.file || formatFileName(record.name),
        filePath: record.filePath || null,
        fileType: record.fileType || "",
        localFile: record.fileObj || (record.file instanceof File ? record.file : null),
        size: record.size || "—",
        requirement: parentRequirement || record.requirement || "COPC Requirement",
        record: record.name || "Compliance Record",
        program: record.program || "Bachelor of Science in Information Technology",
        uploader: record.assigned || record.uploader || "—",
        role: record.role || "Faculty",
        date: record.updated ? record.updated.split(" • ")[0] : "—",
        time: record.updated ? record.updated.split(" • ")[1] || "" : "",
        version: record.version || "v1",
        status: record.status || "For Review",
        remark: record.remark || "",
      }
    : {
        id: base?.id,
        documentId: base?.documentId || base?.id || null,
        recordId: base?.recordId,
        name: base?.name ? formatFileName(base.name) : "Document.pdf",
        filePath: base?.filePath || null,
        fileType: base?.fileType || "",
        localFile: base?.file instanceof File ? base.file : null,
        size: base?.size || "—",
        requirement: base?.requirement || parentRequirement || "COPC Requirement",
        record: base?.record || base?.name?.replace(/\.[^.]+$/, "").replace(/_/g, " ") || "Document",
        program: base?.program || "Bachelor of Science in Information Technology",
        uploader: base?.uploader || "—",
        role: base?.role || "Faculty",
        date: base?.date || "—",
        time: base?.time || "",
        version: base?.version || "v1",
        status: base?.status || "For Review",
        remark: base?.remark || "",
      };

  const [localBlobUrl, setLocalBlobUrl] = useState(null);
  useEffect(() => {
    if (initialDoc.filePath || !(initialDoc.localFile instanceof File)) {
      setLocalBlobUrl(null);
      return;
    }
    const url = URL.createObjectURL(initialDoc.localFile);
    setLocalBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [initialDoc.filePath, initialDoc.localFile]);

  const rawFilePath = initialDoc.filePath
    ? String(initialDoc.filePath).replace(/^\.?\//, "")
    : null;
  const legacyFileUrl = rawFilePath
    ? /^https?:\/\//i.test(rawFilePath)
      ? rawFilePath
      : `${SERVER_BASE}/${rawFilePath}`
    : null;
  const downloadEndpoint =
    authToken && (initialDoc.documentId || initialDoc.id) && rawFilePath
      ? `${API_BASE}/documents/${initialDoc.documentId || initialDoc.id}/download`
      : null;

  const [authedFileUrl, setAuthedFileUrl] = useState(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileAccessError, setFileAccessError] = useState("");

  useEffect(() => {
    if (initialDoc.localFile instanceof File) {
      setAuthedFileUrl(null);
      setFileLoading(false);
      setFileAccessError("");
      return;
    }
    if (!downloadEndpoint && !legacyFileUrl) {
      setAuthedFileUrl(null);
      setFileLoading(false);
      setFileAccessError("");
      return;
    }

    let active = true;
    let createdObjectUrl = null;
    setFileLoading(true);
    setFileAccessError("");

    const fetchWithAuth = async (url) => {
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
      return fetch(url, { headers });
    };

    const loadFile = async () => {
      try {
        let res = null;
        if (downloadEndpoint) {
          res = await fetchWithAuth(downloadEndpoint);
          if ((res.status === 404 || res.status === 405) && legacyFileUrl) {
            res = await fetchWithAuth(legacyFileUrl);
          }
        } else if (legacyFileUrl) {
          res = await fetchWithAuth(legacyFileUrl);
        }

        if (!res) {
          if (active) setAuthedFileUrl(null);
          return;
        }
        if (res.status === 401 || res.status === 403) {
          if (active) {
            setAuthedFileUrl(null);
            setFileAccessError("You do not have permission to view or download this file.");
          }
          return;
        }
        if (!res.ok) {
          throw new Error("Unable to load document file.");
        }

        const blob = await res.blob();
        createdObjectUrl = URL.createObjectURL(blob);
        if (active) {
          setAuthedFileUrl(createdObjectUrl);
        } else {
          URL.revokeObjectURL(createdObjectUrl);
        }
      } catch (err) {
        if (!active) return;
        if (legacyFileUrl && !downloadEndpoint) {
          setAuthedFileUrl(legacyFileUrl);
        } else {
          setFileAccessError(err.message || "Unable to load document file.");
        }
      } finally {
        if (active) setFileLoading(false);
      }
    };

    loadFile();

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [downloadEndpoint, legacyFileUrl, authToken, initialDoc.localFile]);

  const fileUrl = localBlobUrl || authedFileUrl;
  const extMatch = (initialDoc.name || "").match(/\.([a-z0-9]+)$/i);
  const fileExt = (extMatch ? extMatch[1] : "PDF").toUpperCase();
  const isPdf = fileExt === "PDF" || (initialDoc.fileType || "").includes("pdf");
  const isImage = ["JPG", "JPEG", "PNG", "WEBP"].includes(fileExt) || (initialDoc.fileType || "").startsWith("image/");
  const isDocx = fileExt === "DOCX";

  const [docxHtml, setDocxHtml] = useState("");
  const [docxLoading, setDocxLoading] = useState(false);
  const [docxError, setDocxError] = useState("");

  useEffect(() => {
    if (!fileUrl || !isDocx) {
      setDocxHtml("");
      setDocxError("");
      return;
    }
    let active = true;
    setDocxLoading(true);
    setDocxError("");
    fetch(fileUrl)
      .then((res) => {
        if (!res.ok) throw new Error("Unable to fetch document file.");
        return res.arrayBuffer();
      })
      .then((arrayBuffer) => mammoth.convertToHtml({ arrayBuffer }))
      .then((result) => {
        if (!active) return;
        setDocxHtml(result.value || "<p>(Empty document)</p>");
      })
      .catch((err) => {
        if (!active) return;
        setDocxError(err.message || "Unable to preview DOCX file.");
      })
      .finally(() => {
        if (active) setDocxLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fileUrl, isDocx]);

  const [currentStatus, setCurrentStatus] = useState(initialDoc.status);
  const [remarks, setRemarks] = useState(initialDoc.remark || "");
  const [attachment, setAttachment] = useState(null);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [approveError, setApproveError] = useState("");
  const [revisionUploadError, setRevisionUploadError] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [resubmitError, setResubmitError] = useState("");
  const [resubmitting, setResubmitting] = useState(false);

  const fileInputRef = useRef(null);

  const isApproved = currentStatus === "Approved";
  const canReview =
    userRole !== "Faculty" && userRole !== "Office Representative";

  const handleBack = () => {
    if (source === "requirements" || parentRequirement) {
      setPage("requirementDetail");
    } else if (source === "requests") {
      setPage("requests");
    } else if (source === "dean") {
      setPage("dean");
    } else if (source === "faculty") {
      setPage("faculty");
    } else if (source === "officeRepresentative") {
      setPage("officeRepresentative");
    } else {
      setPage("documents");
    }
  };

  const getBackLabel = () => {
    if (parentRequirement) {
      return `Back to ${parentRequirement}`;
    }
    if (source === "requirements") {
      return "Back to Faculty Information";
    }
    if (source === "requests") {
      return "Back to Requests";
    }
    if (
      source === "programDocuments" ||
      userRole === "Program Head" ||
      userRole === "Dean"
    ) {
      return "Back to Program Documents";
    }
    return "Back to Documents";
  };

  const handleConfirmApprove = async () => {
    if (reviewSubmitting) return;
    setApproveError("");
    setReviewSubmitting(true);
    try {
      if (onUpdateDocumentStatus) {
        const result = await onUpdateDocumentStatus({
          id: initialDoc.documentId || initialDoc.id,
          recordId: initialDoc.recordId,
          name: initialDoc.name,
          status: "Approved",
        });
        if (result?.ok === false) {
          setApproveError(result.error || "Failed to approve document.");
          return;
        }
      }
      setCurrentStatus("Approved");
      setShowApproveConfirm(false);
      setToastMessage("Document approved successfully.");

      if (openApprove) {
        openApprove({ ...initialDoc, status: "Approved" });
      }

      setTimeout(() => {
        setToastMessage("");
      }, 4000);
    } catch (err) {
      setApproveError(err?.message || "Failed to approve document.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleConfirmRevision = async () => {
    if (reviewSubmitting) return;
    if (attachment) {
      const validation = validateDocumentFile(attachment);
      if (!validation.valid) {
        setRevisionUploadError(validation.error);
        return;
      }
    }
    const finalRemark = remarks.trim() || "Please revise and resubmit.";
    setRevisionUploadError("");
    setReviewSubmitting(true);
    try {
      if (onUpdateDocumentStatus) {
        const result = await onUpdateDocumentStatus({
          id: initialDoc.documentId || initialDoc.id,
          recordId: initialDoc.recordId,
          name: initialDoc.name,
          status: "For Revision",
          remark: finalRemark,
          attachment: attachment ? attachment.name : null,
        });
        if (result?.ok === false) {
          setRevisionUploadError(result.error || "Failed to request revision.");
          return;
        }
      }
      setCurrentStatus("For Revision");
      setShowRevisionModal(false);
      setToastMessage(
        attachment
          ? `Revision request submitted with remarks and attached file (${attachment.name}).`
          : "Revision request submitted with remarks."
      );

      if (openRevision) {
        openRevision({
          ...initialDoc,
          status: "For Revision",
          remark: finalRemark,
          attachment: attachment ? attachment.name : null,
        });
      }

      setTimeout(() => {
        setToastMessage("");
      }, 4000);
    } catch (err) {
      setRevisionUploadError(err?.message || "Failed to request revision.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const applyRevisionAttachment = (file) => {
    if (!file) return;
    const validation = validateDocumentFile(file);
    if (!validation.valid) {
      setRevisionUploadError(validation.error);
      setAttachment(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }
    setRevisionUploadError("");
    setAttachment(file);
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      applyRevisionAttachment(e.target.files[0]);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      applyRevisionAttachment(e.dataTransfer.files[0]);
    }
  };

  const removeAttachment = (e) => {
    e.stopPropagation();
    setAttachment(null);
    setRevisionUploadError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Determine page title based on view context
  const docTitle =
    !isApproved && initialDoc.requirement
      ? initialDoc.requirement
      : initialDoc.record || "Faculty Profile";

  const dateFormatted = `${initialDoc.date} - ${initialDoc.time}`;

  // Version history calculation for approved documents
  const currentVerNum = parseInt(String(initialDoc.version).replace(/\D/g, ""), 10) || 2;
  const versions = [
    { version: `Version ${currentVerNum}`, isCurrent: true },
    { version: `Version ${Math.max(1, currentVerNum - 1)}`, isCurrent: false },
  ];

  return (
    <div className="doc-view-container">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="doc-view-toast" role="status">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Bar: Back Button */}
      <div className="doc-view-top-bar">
        <button
          type="button"
          className="doc-view-back-btn"
          onClick={handleBack}
          aria-label={getBackLabel()}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
          <span>{getBackLabel()}</span>
        </button>
      </div>

      {/* Header Row: Title on Left, Actions on Right */}
      <div className="doc-view-header-row">
        <h1 className="doc-view-title">{docTitle}</h1>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {onResubmitFile &&
            (currentStatus || "").toLowerCase().includes("revision") && (
              <>
                <input
                  ref={resubmitInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  style={{ display: "none" }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file || resubmitting) return;
                    const validation = validateDocumentFile(file);
                    if (!validation.valid) {
                      setResubmitError(validation.error);
                      e.target.value = "";
                      return;
                    }
                    setResubmitError("");
                    setResubmitting(true);
                    try {
                      const result = await onResubmitFile(initialDoc, file);
                      if (result?.ok === false) {
                        setResubmitError(result.error || "Failed to upload revised file.");
                        return;
                      }
                      setCurrentStatus("For Review");
                    } catch (err) {
                      setResubmitError(err?.message || "Failed to upload revised file.");
                    } finally {
                      setResubmitting(false);
                      e.target.value = "";
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn primary"
                  disabled={resubmitting}
                  onClick={() => resubmitInputRef.current?.click()}
                >
                  {resubmitting ? "Uploading..." : "Upload Revised File"}
                </button>
              </>
            )}
          <button
            type="button"
            className="doc-view-print-btn"
            onClick={() => window.print()}
          >
            Print
          </button>
        </div>
      </div>

      {resubmitError && (
        <div className="ph-modal-error" role="alert" style={{ marginBottom: "12px" }}>
          {resubmitError}
        </div>
      )}

      {/* Main Content Layout */}
      <div className="doc-view-grid">
        {/* Left Column: Preview Sheet */}
        <div className="doc-view-left-col">
          <div className="doc-view-file-bar">
            <div className="doc-view-file-badge">
              <span className="doc-view-pdf-tag">{fileExt}</span>
              <span className="doc-view-file-name">{initialDoc.name}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="doc-view-preview-label">Preview</span>
              {fileUrl && (
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  download={initialDoc.name}
                  className="btn secondary small"
                  style={{ textDecoration: "none", padding: "4px 10px", fontSize: "12px" }}
                >
                  Download
                </a>
              )}
            </div>
          </div>

          <div
            className="doc-view-paper"
            style={{
              padding: isPdf ? "0" : "24px",
              overflow: "auto",
              minHeight: "560px",
              maxHeight: "760px",
              textAlign: "left",
            }}
          >
            {fileLoading ? (
              <div style={{ textAlign: "center", padding: "48px 16px", color: "#64748b" }}>
                Loading document preview...
              </div>
            ) : fileAccessError ? (
              <div style={{ textAlign: "center", padding: "48px 16px", color: "#b91c1c" }}>
                {fileAccessError}
              </div>
            ) : fileUrl && isPdf ? (
              <iframe
                src={fileUrl}
                title={initialDoc.name}
                style={{ width: "100%", height: "680px", border: "none", display: "block" }}
              />
            ) : fileUrl && isImage ? (
              <img
                src={fileUrl}
                alt={initialDoc.name}
                style={{ maxWidth: "100%", height: "auto", display: "block", margin: "0 auto", borderRadius: "6px" }}
              />
            ) : fileUrl && isDocx ? (
              docxLoading ? (
                <p style={{ textAlign: "center", color: "#64748b", padding: "40px 0" }}>
                  Loading DOCX preview...
                </p>
              ) : docxError ? (
                <div style={{ textAlign: "center", padding: "40px 16px" }}>
                  <p style={{ color: "#b91c1c", marginBottom: "12px" }}>{docxError}</p>
                  <a href={fileUrl} target="_blank" rel="noreferrer" download={initialDoc.name} className="btn primary">
                    Download {initialDoc.name}
                  </a>
                </div>
              ) : (
                <div
                  className="docx-preview-content"
                  style={{ fontSize: "14px", lineHeight: 1.65, color: "#1e293b" }}
                  dangerouslySetInnerHTML={{ __html: docxHtml }}
                />
              )
            ) : fileUrl ? (
              <div style={{ textAlign: "center", padding: "48px 16px" }}>
                <p style={{ color: "#475569", marginBottom: "14px" }}>
                  Preview is not directly supported for <b>.{fileExt.toLowerCase()}</b> files.
                </p>
                <a href={fileUrl} target="_blank" rel="noreferrer" download={initialDoc.name} className="btn primary">
                  Download / Open File
                </a>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "48px 16px", color: "#64748b" }}>
                No uploaded file attached to this record yet.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Document Information Card */}
        <div className="doc-view-right-col">
          <div className="doc-view-info-card">
            <div className="doc-view-info-header">
              <h2 className="doc-view-card-title">Document Information</h2>
              {isApproved && (
                <span className="doc-view-status-badge">Approved</span>
              )}
            </div>

            <div className="doc-view-meta-list">
              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">File</span>
                <span className="doc-view-meta-value doc-view-meta-file">
                  {initialDoc.name}
                </span>
              </div>

              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">Requirement</span>
                <span className="doc-view-meta-value">
                  {initialDoc.requirement}
                </span>
              </div>
              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">Required Record</span>
                <span className="doc-view-meta-value">
                  {initialDoc.record}
                </span>
              </div>
              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">Program</span>
                <span className="doc-view-meta-value">
                  {initialDoc.program}
                </span>
              </div>

              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">Uploaded by</span>
                <span className="doc-view-meta-value">{initialDoc.uploader}</span>
              </div>
              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">Date uploaded</span>
                <span className="doc-view-meta-value">{dateFormatted}</span>
              </div>
              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">Current version</span>
                <span className="doc-view-meta-value">{initialDoc.version}</span>
              </div>
              <div className="doc-view-meta-row">
                <span className="doc-view-meta-label">File size</span>
                <span className="doc-view-meta-value">{initialDoc.size}</span>
              </div>
            </div>

            {/* Version History displayed when Approved */}
            {isApproved && (
              <div className="doc-view-version-section">
                <h3 className="doc-view-version-title">Version History</h3>
                <div className="doc-view-version-list">
                  {versions.map((ver, idx) => (
                    <div className="doc-view-version-item" key={idx}>
                      <span
                        className={`doc-view-version-dot ${
                          ver.isCurrent ? "dot-green" : "dot-red"
                        }`}
                      >
                        ●
                      </span>
                      <span className="doc-view-version-name">{ver.version}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons for Review / Needs Approval */}
          {canReview && !isApproved && (
            <div className="doc-view-bottom-actions">
              <button
                type="button"
                className="doc-view-btn-approve"
                onClick={() => {
                  setApproveError("");
                  setShowApproveConfirm(true);
                }}
              >
                Approve
              </button>
              <button
                type="button"
                className="doc-view-btn-revision"
                onClick={() => {
                  setRevisionUploadError("");
                  setShowRevisionModal(true);
                }}
              >
                Revision
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Approve (matching Required Record modal style) */}
      {showApproveConfirm && (
        <Modal
          title="Approve Document?"
          className="required-record-modal approve-confirm-modal"
          onClose={() => setShowApproveConfirm(false)}
          showClose={false}
          action={handleConfirmApprove}
          actionLabel={reviewSubmitting ? "Approving..." : "Approve"}
          actionDisabled={reviewSubmitting}
        >
          <div className="required-record-form">
            {approveError && (
              <div className="ph-modal-error" style={{ marginBottom: "12px" }}>
                {approveError}
              </div>
            )}
            <p style={{ margin: "4px 0 12px", fontSize: "14.5px", lineHeight: "1.55", color: "#334155" }}>
              Are you sure you want to approve <strong>{initialDoc.name}</strong> as a verified COPC compliance document?
            </p>
          </div>
        </Modal>
      )}

      {/* Modular Form Modal for Revision (matching Required Record modal style from Image 1) */}
      {showRevisionModal && (
        <Modal
          title="Request Revision"
          className="required-record-modal revision-modal"
          onClose={() => setShowRevisionModal(false)}
          showClose={false}
          action={handleConfirmRevision}
          actionLabel={reviewSubmitting ? "Sending..." : "Send"}
          actionDisabled={Boolean(revisionUploadError) || reviewSubmitting}
        >
          <div className="required-record-form">
            {revisionUploadError && (
              <div className="ph-modal-error" style={{ marginBottom: "12px" }}>
                {revisionUploadError}
              </div>
            )}
            <div className="record-form-group">
              <label>Document Name</label>
              <input
                className="record-form-input"
                type="text"
                value={initialDoc.name}
                readOnly
              />
            </div>

            <div className="record-form-group">
              <label>Instructions/Remarks</label>
              <textarea
                className="record-form-textarea"
                rows="3"
                placeholder="Enter revision instructions or feedback for the submitter..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                autoFocus
              />
            </div>

            <div className="record-form-group">
              <label>Attachments (Optional)</label>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: "none" }}
                onChange={handleFileSelect}
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              />
              <div
                className="record-dropzone-box"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                role="button"
                tabIndex={0}
              >
                {attachment ? (
                  <div className="modal-attached-file">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    <div className="modal-file-details">
                      <span className="modal-file-name">{attachment.name}</span>
                      <span className="modal-file-size">
                        {(attachment.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      className="modal-remove-file"
                      onClick={removeAttachment}
                      aria-label="Remove attachment"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="modal-dropzone-content">
                    <svg
                      className="modal-upload-icon"
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#1e1b4b"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                      <polyline points="12 18 12 12"></polyline>
                      <polyline points="9 15 12 12 15 15"></polyline>
                    </svg>
                    <div className="modal-dropzone-text">
                      <p className="modal-dropzone-prompt">
                        <span className="modal-dropzone-link">Click to Upload</span> or drag and drop
                      </p>
                      <p className="modal-dropzone-hint">PDF, DOC, DOCX, JPG, PNG</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default DocumentDetails;
