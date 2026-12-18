import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { initialDocuments, validateDocumentFile } from "../../api/CopcViewAPI/document.api";
import Badge from "../../components/ui/Badge";
import PageHead from "../../components/ui/PageHead";
import UiIcon from "../../components/ui/UiIcon";
import Modal from "../../components/ui/Modal";

export function Documents({
  documents = [],
  requests = [],
  notices = [],
  currentUser = null,
  users = [],
  facultyRecords = [],
  openDocument,
  openSendFile,
  userRole = "Program Head",
  userProgram = "Information Technology",
  onRequest,
  onUpdateDocument,
  openNewRequest,
}) {
  const isCoordinator = userRole === "COPC Coordinator";
  const isProgramHead = userRole === "Program Head";
  const isDean = userRole === "Dean";
  const isFaculty = userRole === "Faculty";
  const isOfficeRep = userRole === "Office Representative";
  const isContributorRole = isFaculty || isOfficeRep;
  const isSubmitterRole =
    userRole === "Dean" ||
    userRole === "Faculty" ||
    userRole === "Office Representative";

  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [status, setStatus] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [draftStatus, setDraftStatus] = useState("All");
  const [draftRole, setDraftRole] = useState("All");
  const [sortOrder, setSortOrder] = useState("Latest Upload");
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestDocName, setRequestDocName] = useState("");
  const [requestUploader, setRequestUploader] = useState("");
  const [requestDate, setRequestDate] = useState("November 13, 2026");
  const [requestInstructions, setRequestInstructions] = useState("");
  const [requestError, setRequestError] = useState("");
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const datePickerRef = useRef(null);

  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [activeFacultyDoc, setActiveFacultyDoc] = useState(null);
  const [facultyRemarks, setFacultyRemarks] = useState("");
  const [facultyFile, setFacultyFile] = useState(null);
  const [facultyUploadError, setFacultyUploadError] = useState("");
  const [facultySubmitting, setFacultySubmitting] = useState(false);
  const facultyFileInputRef = useRef(null);

  const getIsoDate = (dateStr) => {
    if (!dateStr) return "";
    const parsed = Date.parse(dateStr);
    if (!isNaN(parsed)) {
      const d = new Date(parsed);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    }
    return "";
  };

  const handleNativeDateChange = (e) => {
    const val = e.target.value;
    if (!val) return;
    const parts = val.split("-");
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      const formatted = d.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
      setRequestDate(formatted);
    }
  };

  const openCalendarPicker = () => {
    if (datePickerRef.current) {
      if (typeof datePickerRef.current.showPicker === "function") {
        datePickerRef.current.showPicker();
      } else {
        datePickerRef.current.focus();
        datePickerRef.current.click();
      }
    }
  };

  const normalizeDocKey = (val) =>
    String(val || "")
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[.!]+$/, "")
      .trim()
      .toLowerCase();

  // Extract requests from notifications (e.g. when Program Head requests document from Faculty)
  const requestsFromNotices = (notices || [])
    .filter((n) => {
      const typeStr = (n.type || n.title || "").toUpperCase();
      const descStr = (n.description || n.message || "").toLowerCase();
      const isRequestNotice =
        typeStr.includes("REQUEST") ||
        descStr.includes("request") ||
        n.target === "requestDetail" ||
        Boolean(n.related_request_id || n.request_id);
      return isRequestNotice;
    })
    .map((n) => {
      let docName = (n.document_name || n.documentName || n.name || "").trim();
      const desc = n.description || n.message || "";
      if (!docName && desc) {
        const quoteMatch = desc.match(/["'“]([^"'”]+)["'”]/);
        if (quoteMatch) {
          docName = quoteMatch[1].trim();
        } else if (desc.includes(":")) {
          docName = desc.split(":").slice(1).join(":").trim();
        } else {
          docName = desc
            .replace(/^New document request for\s+/i, "")
            .replace(/^Document request:?\s*/i, "")
            .replace(/^Requested document:?\s*/i, "")
            .replace(/^Program Head requested\s+/i, "")
            .replace(/has requested(?: a document:?)?\s*/i, "")
            .trim();
        }
      }
      docName = docName.replace(/[.!]+$/, "").trim();
      if (!docName && n.meta) {
        docName = n.meta.replace(/[.!]+$/, "").trim();
      }
      if (!docName) {
        docName = "Requested Document";
      }

      const instructions =
        n.instructions ||
        n.details ||
        n.remarks ||
        n.remark ||
        (desc !== docName ? desc : "") ||
        n.meta ||
        "Please upload the requested document.";

      const reqDate =
        n.date ||
        (n.created_at
          ? new Date(n.created_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "—");

      return {
        id: n.related_request_id || n.request_id || `notice-${n.id}`,
        requestId: n.related_request_id || n.request_id || n.id,
        name: docName,
        documentName: docName,
        record: docName,
        uploader: currentUser?.name || (isOfficeRep ? "Office Representative" : "Faculty"),
        role: isOfficeRep ? "Office Representative" : "Faculty",
        requestedBy: n.requested_by || n.sender || (isOfficeRep ? "COPC Coordinator" : "Program Head"),
        requestedByRole: isOfficeRep ? "COPC Coordinator" : "Program Head",
        date: reqDate,
        dateRequested: reqDate,
        status: "Requested",
        submitted: false,
        program: n.program || userProgram || "Information Technology",
        details: instructions,
        instructions: instructions,
        remark: instructions,
        remarks: instructions,
        fromNotice: true,
      };
    });

  // Combine raw requests from API/state and notifications
  const allRawRequests = [
    ...requests,
    ...requestsFromNotices.filter((nReq) => {
      const nKey = normalizeDocKey(nReq.documentName || nReq.name);
      return !requests.some((r) => {
        const rKey = normalizeDocKey(
          r.documentName || r.name || (Array.isArray(r) ? r[0] : "")
        );
        return (
          (r.id && nReq.id && String(r.id) === String(nReq.id)) ||
          (r.requestId && nReq.requestId && String(r.requestId) === String(nReq.requestId)) ||
          (nKey && rKey && rKey === nKey)
        );
      });
    }),
  ];

  // Collapse multiple versions of the same record to the latest version across all roles
  const latestDocuments = Object.values(
    documents.reduce((acc, doc) => {
      const key = doc.recordId
        ? `rec:${doc.recordId}`
        : `doc:${normalizeDocKey(doc.record || doc.documentName || doc.name) || doc.id}`;
      const prev = acc[key];
      if (!prev || (Number(doc.versionNumber) || 1) >= (Number(prev.versionNumber) || 1)) {
        acc[key] = doc;
      }
      return acc;
    }, {})
  );

  // Map requests into document format (skipping any already represented in uploaded documents)
  const seenRequestKeys = new Set();
  const mappedRequests = allRawRequests
    .filter((req) => {
      const reqName = (
        req.documentName ||
        req.name ||
        (Array.isArray(req) ? req[0] : "")
      ).trim();
      const reqKey = normalizeDocKey(reqName);
      if (!reqKey) return false;
      const reqId = req.requestId || req.id;

      const hasMatchingDoc = latestDocuments.some(
        (d) =>
          (d.id && req.id && String(d.id) === String(req.id)) ||
          (d.requestId && reqId && String(d.requestId) === String(reqId)) ||
          (d.recordId && req.recordId && String(d.recordId) === String(req.recordId)) ||
          normalizeDocKey(d.name) === reqKey ||
          normalizeDocKey(d.documentName) === reqKey ||
          normalizeDocKey(d.record) === reqKey
      );
      if (hasMatchingDoc) return false;

      const dedupeKey = req.recordId
        ? `rec:${req.recordId}`
        : reqId
        ? `req:${reqId}`
        : `name:${reqKey}`;
      if (seenRequestKeys.has(dedupeKey)) return false;
      seenRequestKeys.add(dedupeKey);
      return true;
    })
    .map((req, reqIdx) => {
      const docName =
        req.documentName || req.name || (Array.isArray(req) ? req[0] : "Document");
      const uploader =
        req.uploader || (Array.isArray(req) ? req[1] : (currentUser?.name || "Unassigned"));

      const reqByRole =
        req.requestedByRole ||
        (req.role === "COPC Coordinator"
          ? "COPC Coordinator"
          : isOfficeRep
          ? "COPC Coordinator"
          : "Program Head");

      const matchedTargetUser = users.find(
        (u) => u.name && uploader && u.name.toLowerCase() === uploader.toLowerCase()
      );
      let targetRole = matchedTargetUser?.role || "Faculty";
      if (!matchedTargetUser) {
        if (req.role === "Office Representative" || isOfficeRep) {
          targetRole = "Office Representative";
        } else if (req.role === "Faculty" || isFaculty) {
          targetRole = "Faculty";
        } else if (reqByRole.toLowerCase().includes("program head")) {
          targetRole = "Faculty";
        } else if (uploader.toLowerCase().includes("representative")) {
          targetRole = "Office Representative";
        }
      }

      const detailsText =
        req.details ||
        req.instructions ||
        req.remark ||
        req.remarks ||
        (Array.isArray(req) ? req[6] : "") ||
        "";

      const reqDate =
        req.dateRequested || req.date || (Array.isArray(req) ? req[3] : "—");

      const reqStatus = req.status || (Array.isArray(req) ? req[4] : "Requested");

      return {
        id: req.id || `req-${normalizeDocKey(docName)}-${reqIdx}`,
        requestId: req.requestId || req.id || null,
        recordId: req.recordId || null,
        name: docName,
        record: docName,
        uploader,
        role: targetRole,
        requestedBy: req.requestedBy || reqByRole,
        requestedByRole: reqByRole,
        details: detailsText,
        instructions: detailsText,
        remark: detailsText,
        remarks: detailsText,
        date: reqDate,
        dateRequested: reqDate,
        status: reqStatus,
        submitted: reqStatus === "Submitted",
        program: req.program || userProgram || "Information Technology",
        isRequestItem: true,
      };
    });

  // Combine existing documents and incoming document requests
  const allDocuments = [...latestDocuments, ...mappedRequests];

  const scopedDocuments = allDocuments.filter((d) => {
    const docProg = (d.program || "").toLowerCase();
    const usrProg = (userProgram || "").toLowerCase();
    const matchesProgram =
      isCoordinator ||
      !docProg ||
      !usrProg ||
      docProg === usrProg ||
      docProg.includes(usrProg) ||
      usrProg.includes(docProg) ||
      docProg.includes("information technology") ||
      usrProg.includes("information technology");
    if (!matchesProgram) return false;

    if (isCoordinator || isDean) {
      return true;
    }

    if (isProgramHead) {
      const uploaderRole = (d.role || "").toLowerCase();
      return (
        uploaderRole === "faculty" ||
        uploaderRole === "office representative"
      );
    }

    if (isFaculty) {
      if (d.requestId || d.isRequestItem || (d.status || "").toLowerCase().includes("request")) {
        if (d.isRequestItem && !d.fromNotice) {
          return true;
        }
        const isFromProgramHead =
          !d.requestedByRole ||
          d.requestedByRole.toLowerCase().includes("program head") ||
          (d.requestedBy && d.requestedBy.toLowerCase().includes("program head"));
        const matchesUser =
          !currentUser?.name ||
          !d.uploader ||
          d.uploader === "Unassigned" ||
          d.uploader.toLowerCase() === currentUser.name.toLowerCase() ||
          d.uploader.toLowerCase().includes(currentUser.name.toLowerCase()) ||
          currentUser.name.toLowerCase().includes(d.uploader.toLowerCase());
        const matchesFacultyRole =
          d.role === "Faculty" ||
          (d.uploader && d.uploader.toLowerCase().includes("faculty"));

        return (isFromProgramHead && (matchesUser || matchesFacultyRole)) || matchesFacultyRole || matchesUser;
      }

      const matchesFacultyRole =
        !d.role ||
        d.role === "Faculty" ||
        (d.uploader && d.uploader.toLowerCase().includes("faculty")) ||
        (currentUser?.name && d.uploader && d.uploader.toLowerCase() === currentUser.name.toLowerCase());
      return matchesFacultyRole;
    }

    if (isOfficeRep) {
      if (d.requestId || d.isRequestItem || (d.status || "").toLowerCase().includes("request")) {
        if (d.isRequestItem && !d.fromNotice) {
          return true;
        }
        const isFromCoordinator =
          !d.requestedByRole ||
          d.requestedByRole.toLowerCase().includes("coordinator") ||
          (d.requestedBy && d.requestedBy.toLowerCase().includes("coordinator"));
        const matchesUser =
          !currentUser?.name ||
          !d.uploader ||
          d.uploader === "Unassigned" ||
          d.uploader.toLowerCase() === currentUser.name.toLowerCase() ||
          d.uploader.toLowerCase().includes(currentUser.name.toLowerCase()) ||
          currentUser.name.toLowerCase().includes(d.uploader.toLowerCase());
        const matchesOfficeRole =
          d.role === "Office Representative" ||
          (d.uploader && d.uploader.toLowerCase().includes("representative"));

        return (isFromCoordinator && (matchesUser || matchesOfficeRole)) || matchesOfficeRole || matchesUser;
      }

      const matchesOfficeRepRole =
        !d.role ||
        d.role === "Office Representative" ||
        (d.uploader && d.uploader.toLowerCase().includes("office representative")) ||
        (currentUser?.name && d.uploader && d.uploader.toLowerCase() === currentUser.name.toLowerCase());
      return matchesOfficeRepRole;
    }

    return true;
  });

  const allCount = scopedDocuments.length;
  const reviewCount = scopedDocuments.filter((d) =>
    (d.status || "").toLowerCase().includes("review")
  ).length;
  const approvedCount = scopedDocuments.filter(
    (d) => (d.status || "").toLowerCase() === "approved"
  ).length;
  const pendingCount = scopedDocuments.filter((d) => {
    const s = (d.status || "").toLowerCase();
    return (
      s.includes("pending") ||
      s.includes("not") ||
      s.includes("requested")
    );
  }).length;
  const revisionCount = scopedDocuments.filter((d) =>
    (d.status || "").toLowerCase().includes("revision")
  ).length;

  const summaryMetrics = [
    { count: allCount, label: "All Documents", color: "#4f46e5" },
    { count: reviewCount, label: "For Review", color: "#a16207" },
    { count: approvedCount, label: "Approved", color: "#15803d" },
    { count: pendingCount, label: "Pending", color: "#a16207" },
    { count: revisionCount, label: "For Revision", color: "#b91c1c" },
  ];

  const getContributorDocStatus = (d) => {
    const raw = (d.status || "").toLowerCase();
    const isSubmittedDoc =
      !d.isRequestItem ||
      Boolean(d.filePath || d.file || d.documentId) ||
      Boolean(d.submitted) ||
      raw === "submitted" ||
      raw === "approved" ||
      raw === "for review" ||
      raw === "for revision" ||
      raw === "revision";
    if (!isSubmittedDoc) return "Not Submitted";
    if (raw === "for revision" || raw === "revision") return "For Revision";
    return "Submitted";
  };

  const filteredDocs = scopedDocuments
    .map((d) => ({
      ...d,
      index: documents.findIndex((orig) => orig === d || (orig.id && orig.id === d.id)),
    }))
    .filter((d) => {
      const facultyStatus = getContributorDocStatus(d);

      const matchesQuery = `${d.name} ${d.documentName || ""} ${d.requirement || ""} ${d.record || ""} ${d.uploader || ""} ${d.role || ""} ${d.program || ""}`
        .toLowerCase()
        .includes(query.toLowerCase());

      const matchesStatus =
        status === "All" ||
        (isContributorRole
          ? status === "Submitted"
            ? facultyStatus !== "Not Submitted"
            : facultyStatus === status
          : d.status === status);

      const matchesRole =
        roleFilter === "All" || (d.role || "") === roleFilter;

      return matchesQuery && matchesStatus && matchesRole;
    });

  const docs = sortOrder === "Oldest Upload" ? [...filteredDocs].reverse() : filteredDocs;

  const activeFilterCount =
    (status !== "All" ? 1 : 0) + (roleFilter !== "All" ? 1 : 0);

  const handleFacultySubmit = async () => {
    if (!activeFacultyDoc || facultySubmitting) return;
    if (facultyFile) {
      const validation = validateDocumentFile(facultyFile);
      if (!validation.valid) {
        setFacultyUploadError(validation.error);
        return;
      }
    }

    const updatedDoc = {
      ...activeFacultyDoc,
      status: "Submitted",
      submitted: true,
      remarks: facultyRemarks,
      attachment: facultyFile ? facultyFile.name : activeFacultyDoc.attachment,
      file: facultyFile,
      date: activeFacultyDoc.date || new Date().toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
    };

    setFacultyUploadError("");
    setFacultySubmitting(true);
    try {
      if (onUpdateDocument) {
        const result = await onUpdateDocument(updatedDoc);
        if (result?.ok === false) {
          setFacultyUploadError(result.error || "Failed to upload document.");
          return;
        }
      }
      setFacultyModalOpen(false);
      setFacultyRemarks("");
      setFacultyFile(null);
      setActiveFacultyDoc(null);
      setFacultyUploadError("");
    } catch (err) {
      setFacultyUploadError(err?.message || "Failed to upload document.");
    } finally {
      setFacultySubmitting(false);
    }
  };

  const handleRequestSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (requestSubmitting) return;
    if (!requestDocName.trim()) {
      setRequestError("Document name is required.");
      return;
    }
    if (!requestUploader) {
      setRequestError("Please select a faculty member.");
      return;
    }
    const finalDocName = requestDocName.trim().replace(/\.pdf$/i, "");
    const finalDate = requestDate || new Date().toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const cleanUploader = requestUploader.split(/\s+[—–-]\s+/)[0].trim();
    const matchedUser = users.find(
      (u) => u.name && u.name.toLowerCase() === cleanUploader.toLowerCase()
    );

    setRequestError("");
    setRequestSubmitting(true);
    try {
      if (onRequest) {
        const result = await onRequest({
          documentName: finalDocName,
          uploader: cleanUploader,
          assigned_to: matchedUser?.user_id || null,
          date: finalDate,
          details: requestInstructions.trim() || `Please upload ${finalDocName}.`,
          instructions: requestInstructions.trim() || `Please upload ${finalDocName}.`,
        });
        if (result?.ok === false) {
          setRequestError(result.error || "Failed to send document request.");
          return;
        }
      }
      setRequestError("");
      setRequestDocName("");
      setRequestInstructions("");
      setRequestUploader("");
      setRequestModalOpen(false);
    } catch (err) {
      setRequestError(err?.message || "Failed to send document request.");
    } finally {
      setRequestSubmitting(false);
    }
  };

  return (
    <>
      <PageHead
        title={isProgramHead || isDean ? "Program Documents" : "Documents"}
      />

      {!isProgramHead && !isDean && !isContributorRole && (
        <section className="card document-summary-card">
          {summaryMetrics.map((m) => (
            <div key={m.label} className="doc-metric-item">
              <span
                className="doc-metric-swatch"
                style={{ backgroundColor: m.color }}
              />
              <div className="doc-metric-data">
                <strong className="doc-metric-count">{m.count}</strong>
                <span className="doc-metric-label">{m.label}</span>
              </div>
            </div>
          ))}
        </section>
      )}

      <section
        className={`card table-card documents-workspace ${isProgramHead || isDean ? "ph-documents-workspace" : isContributorRole ? "faculty-documents-workspace" : ""}`}
      >
        <div className="document-toolbar">
          <div className="doc-search-wrapper">
            <UiIcon name="search" />
            <input
              className="doc-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search documents"
              placeholder={
                isProgramHead || isDean
                  ? "Search Documents..."
                  : "Search document name, requirement, or uploader..."
              }
            />
          </div>

          <div className="doc-toolbar-actions">
            <div className="filter-wrap">
              <button
                type="button"
                className={`doc-outlined-btn ${activeFilterCount > 0 ? "has-filters" : ""}`}
                onClick={() => {
                  setDraftStatus(status);
                  setDraftRole(roleFilter);
                  setFilterOpen(!filterOpen);
                }}
              >
                Filter
                {activeFilterCount > 0 && (
                  <em className="doc-filter-badge">{activeFilterCount}</em>
                )}
              </button>

              {filterOpen && (
                <div className="filter-popover document-filter">
                  <div className="filter-popover-head">
                    <b>Filter Documents</b>
                    <button type="button" onClick={() => setFilterOpen(false)}>
                      ×
                    </button>
                  </div>

                  <div className="filter-section">
                    <span>DOCUMENT STATUS</span>
                    {(isContributorRole
                      ? ["All", "Submitted", "Not Submitted"]
                      : [
                          "All",
                          "Requested",
                          "For Review",
                          "Approved",
                          "For Revision",
                          "Revision",
                        ]
                    ).map((x) => (
                      <label key={x}>
                        <input
                          type="radio"
                          name="doc-status"
                          checked={draftStatus === x}
                          onChange={() => setDraftStatus(x)}
                        />
                        {x}
                      </label>
                    ))}
                  </div>

                  {(isCoordinator || isProgramHead || isDean) && (
                    <div className="filter-section">
                      <span>SUBMITTER ROLE</span>
                      {(isCoordinator
                        ? [
                            "All",
                            "Faculty",
                            "Office Representative",
                            "Program Head",
                          ]
                        : [
                            "All",
                            "Dean",
                            "Faculty",
                            "Office Representative",
                            "Program Head",
                          ]
                      ).map((r) => (
                        <label key={r}>
                          <input
                            type="radio"
                            name="doc-role"
                            checked={draftRole === r}
                            onChange={() => setDraftRole(r)}
                          />
                          {r}
                        </label>
                      ))}
                    </div>
                  )}

                  <div className="filter-actions">
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => {
                        setDraftStatus("All");
                        setDraftRole("All");
                      }}
                    >
                      Clear Filters
                    </button>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        setStatus(draftStatus);
                        setRoleFilter(draftRole);
                        setFilterOpen(false);
                      }}
                    >
                      Apply Filters
                    </button>
                  </div>
                </div>
              )}
            </div>

            {isProgramHead || isDean ? (
              <button
                type="button"
                className="ph-doc-request-btn"
                onClick={() => setRequestModalOpen(true)}
              >
                Request
              </button>
            ) : isContributorRole ? null : (
              <button
                type="button"
                className="doc-outlined-btn"
                onClick={() =>
                  setSortOrder((prev) =>
                    prev === "Latest Upload" ? "Oldest Upload" : "Latest Upload"
                  )
                }
              >
                {sortOrder}
              </button>
            )}
          </div>
        </div>

        <table>
          <thead>
            {isContributorRole ? (
              <tr>
                <th>Document Name</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            ) : isProgramHead || isDean ? (
              <tr>
                <th>Document Name</th>
                <th>Uploaded by</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            ) : (
              <tr>
                <th>Document</th>
                <th>Record</th>
                <th>Uploaded by</th>
                <th>Date Uploaded</th>
                <th>Status</th>
              </tr>
            )}
          </thead>
          <tbody>
            {docs.map((d) => {
              const isRequested = (d.status || "").toLowerCase().includes("request");
              const rawDisplayTitle = isContributorRole
                ? d.record || d.documentName || d.name
                : d.name;
              const displayName = rawDisplayTitle
                ? rawDisplayTitle.replace(/\.pdf$/i, "")
                : "Document";
              const facultyStatus = getContributorDocStatus(d);
              const isUnsubmittedContributorRequest =
                isContributorRole && facultyStatus === "Not Submitted";
              const isClickable = isContributorRole || !isRequested;

              return (
                <tr
                  key={`${d.id || d.name}-${d.index}`}
                  className={`document-row ${isClickable ? "clickable-row" : "not-clickable"}`}
                  onClick={() => {
                    if (isContributorRole) {
                      if (isUnsubmittedContributorRequest) {
                        setActiveFacultyDoc(d);
                        setFacultyRemarks(d.instructions || d.details || d.remark || d.remarks || "");
                        setFacultyFile(null);
                        setFacultyUploadError("");
                        setFacultyModalOpen(true);
                      } else {
                        openDocument(d.index !== -1 ? d.index : 0, d);
                      }
                    } else if (isClickable) {
                      openDocument(d.index !== -1 ? d.index : 0, d);
                    }
                  }}
                >
                  <td>
                    {isProgramHead || isDean || isContributorRole ? (
                      <b>{displayName}</b>
                    ) : (
                      <div className="document-file">
                        {!isRequested && <i>PDF</i>}
                        <span>
                          <b>{displayName}</b>
                          {isRequested ? (
                            d.program ? <small>{d.program}</small> : null
                          ) : (
                            <small>
                              PDF • {d.size || "1.8 MB"}
                              {d.program ? ` • ${d.program}` : ""}
                            </small>
                          )}
                        </span>
                      </div>
                    )}
                  </td>
                  {!isProgramHead && !isDean && !isContributorRole && (
                    <td>
                      <b>{d.record || d.requirement || "—"}</b>
                      {d.requirement && d.record && d.requirement !== d.record && (
                        <small>{d.requirement}</small>
                      )}
                    </td>
                  )}
                  {!isContributorRole && (
                    <td>
                      <b>{d.uploader || "Ana Reyes"}</b>
                      <small>{d.role || userRole}</small>
                    </td>
                  )}
                  <td>
                    {d.date || "November 13, 2026"}
                    {d.time && <small>{d.time}</small>}
                  </td>
                  <td>
                    <Badge status={isContributorRole ? facultyStatus : (d.status || "For Review")} />
                  </td>
                </tr>
              );
            })}

            {docs.length === 0 && (
              <tr>
                <td colSpan={isContributorRole ? 3 : isProgramHead || isDean ? 4 : 5}>
                  <div className="requirements-empty">
                    <UiIcon name="file" />
                    <b>No documents found.</b>
                    <p>Try changing your search or filters.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {requestModalOpen &&
        createPortal(
          <Modal
            title="Request"
            className="required-record-modal"
            showClose={false}
            onClose={() => {
              setRequestError("");
              setRequestModalOpen(false);
            }}
            action={handleRequestSubmit}
            actionLabel={requestSubmitting ? "Sending..." : "Send"}
            actionDisabled={requestSubmitting}
          >
            <div className="required-record-form">
              {requestError && (
                <div className="ph-modal-error" style={{ marginBottom: "12px" }}>
                  {requestError}
                </div>
              )}
              <div className="record-form-group">
                <label>Document Name</label>
                <input
                  className="record-form-input"
                  value={requestDocName}
                  onChange={(e) => {
                    setRequestDocName(e.target.value);
                    if (requestError) setRequestError("");
                  }}
                  autoFocus
                />
              </div>

              <div className="record-form-group">
                <label>Uploader</label>
                <div className="record-select-wrapper">
                  <select
                    className="record-form-select"
                    value={requestUploader}
                    onChange={(e) => setRequestUploader(e.target.value)}
                  >
                    {(() => {
                      const facultyList =
                        facultyRecords.length > 0
                          ? facultyRecords.filter((f) => (f.status || "Active") !== "Inactive")
                          : users.filter(
                              (u) => u.role === "Faculty" && u.account_status !== "Inactive"
                            );
                      if (facultyList.length === 0) {
                        return <option value="">No faculty accounts found</option>;
                      }
                      return (
                        <>
                          <option value="">Select faculty</option>
                          {facultyList.map((f) => {
                            const label = `${f.name} - ${f.position || "Faculty"}`;
                            return (
                              <option key={f.id || f.user_id || f.email} value={f.name}>
                                {label}
                              </option>
                            );
                          })}
                        </>
                      );
                    })()}
                  </select>
                  <span className="record-select-arrow" aria-hidden="true">
                    <UiIcon name="chevron-down" />
                  </span>
                </div>
              </div>

              <div className="record-form-group">
                <label>Date</label>
                <div className="record-date-wrapper">
                  <input
                    type="text"
                    className="record-date-input"
                    value={requestDate}
                    onChange={(e) => setRequestDate(e.target.value)}
                    placeholder="November 13, 2026"
                  />
                  <input
                    type="date"
                    ref={datePickerRef}
                    className="record-native-date-picker"
                    value={getIsoDate(requestDate)}
                    onChange={handleNativeDateChange}
                    tabIndex={-1}
                    aria-label="Pick submission date"
                  />
                  <button
                    type="button"
                    className="record-date-btn"
                    onClick={openCalendarPicker}
                    title="Choose submission date"
                    aria-label="Choose submission date"
                  >
                    <UiIcon name="calendar" />
                  </button>
                </div>
              </div>

              <div className="record-form-group">
                <label>Instructions/Remarks</label>
                <textarea
                  className="record-form-textarea"
                  value={requestInstructions}
                  onChange={(e) => setRequestInstructions(e.target.value)}
                  placeholder="Enter instructions or remarks for this request..."
                  rows={3}
                />
              </div>
            </div>
          </Modal>,
          document.body
        )}
      {facultyModalOpen && activeFacultyDoc &&
        createPortal(
          <Modal
            title="Requested Document"
            className="required-record-modal"
            showClose={false}
            onClose={() => {
              setFacultyModalOpen(false);
              setFacultyUploadError("");
              setFacultyFile(null);
            }}
            action={handleFacultySubmit}
            actionLabel={facultySubmitting ? "Sending..." : "Send"}
            actionDisabled={Boolean(facultyUploadError) || facultySubmitting}
          >
            <div className="required-record-form">
              {facultyUploadError && (
                <div className="ph-modal-error" style={{ marginBottom: "12px" }}>
                  {facultyUploadError}
                </div>
              )}
              <div className="record-form-group">
                <label>Document Name</label>
                <div className="faculty-doc-preview-input">
                  <span className="faculty-doc-preview-icon" aria-hidden="true">
                    <UiIcon name="file" />
                  </span>
                  <span className="faculty-doc-preview-name">
                    {activeFacultyDoc.name.replace(/\.pdf$/i, "")}
                  </span>
                </div>
              </div>

              <div className="record-form-group">
                <label>Instructions/Remarks</label>
                <textarea
                  className="record-form-textarea readonly-tinted"
                  value={
                    facultyRemarks ||
                    activeFacultyDoc.instructions ||
                    activeFacultyDoc.details ||
                    activeFacultyDoc.remark ||
                    activeFacultyDoc.remarks ||
                    "Please upload the requested document."
                  }
                  readOnly
                  rows={3}
                  style={{
                    cursor: "default",
                    resize: "none",
                  }}
                />
              </div>

              <div className="record-form-group">
                <label>Attachments (Optional)</label>
                <input
                  type="file"
                  ref={facultyFileInputRef}
                  style={{ display: "none" }}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (!selected) return;
                    const validation = validateDocumentFile(selected);
                    if (!validation.valid) {
                      setFacultyUploadError(validation.error);
                      setFacultyFile(null);
                      e.target.value = "";
                      return;
                    }
                    setFacultyUploadError("");
                    setFacultyFile(selected);
                  }}
                />
                <div
                  className="faculty-upload-box"
                  onClick={() => facultyFileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer?.files?.[0];
                    if (!dropped) return;
                    const validation = validateDocumentFile(dropped);
                    if (!validation.valid) {
                      setFacultyUploadError(validation.error);
                      setFacultyFile(null);
                      if (facultyFileInputRef.current) {
                        facultyFileInputRef.current.value = "";
                      }
                      return;
                    }
                    setFacultyUploadError("");
                    setFacultyFile(dropped);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      facultyFileInputRef.current?.click();
                    }
                  }}
                >
                  <span className="faculty-upload-icon" aria-hidden="true">
                    <UiIcon name="upload" />
                  </span>
                  <div className="faculty-upload-text">
                    {facultyFile ? (
                      <span className="faculty-file-selected">
                        {facultyFile.name} ({(facultyFile.size / 1024).toFixed(0)} KB)
                      </span>
                    ) : (
                      <>
                        <span className="faculty-upload-prompt">
                          <strong>Click to Upload</strong> or drag and drop
                        </span>
                        <span className="faculty-upload-types">
                          PDF, DOC, DOCX, JPG, PNG
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </Modal>,
          document.body
        )}
    </>
  );
}

export default Documents;
