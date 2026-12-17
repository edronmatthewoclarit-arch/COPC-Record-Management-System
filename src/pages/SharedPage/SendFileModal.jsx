import { useState } from "react";
import { validateDocumentFile } from "../../api/CopcViewAPI/document.api";
import Modal from "../../components/ui/Modal";
import UiIcon from "../../components/ui/UiIcon";

export function SendFileModal({
  onClose,
  onSendFile,
  defaultRole = "Faculty",
  defaultUploader = "",
  programs = [],
}) {
  const getDefaultName = () => defaultUploader || "";

  const [documentName, setDocumentName] = useState("");
  const [program, setProgram] = useState(
    programs[0]?.program_name || "Bachelor of Science in Information Technology"
  );
  const [requirement, setRequirement] = useState(
    defaultRole === "Dean"
      ? "Curriculum Information"
      : defaultRole === "Office Representative"
        ? "Facilities"
        : "Faculty Information"
  );
  const [customRequirement, setCustomRequirement] = useState("");
  const [uploader, setUploader] = useState(getDefaultName());
  const [role, setRole] = useState(defaultRole);
  const [file, setFile] = useState(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [fileError, setFileError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (submitting) return;
    if (!documentName.trim()) {
      setError("Please provide a document name.");
      return;
    }
    if (!uploader.trim()) {
      setError("Please specify the uploader name.");
      return;
    }
    const finalRequirement =
      requirement === "Other Requirements"
        ? customRequirement.trim()
        : requirement;
    if (requirement === "Other Requirements" && !finalRequirement) {
      setError("Please specify the requirement name.");
      return;
    }
    if (fileError) {
      return;
    }
    if (file) {
      const validation = validateDocumentFile(file);
      if (!validation.valid) {
        setFileError(validation.error);
        return;
      }
    }

    const fileName = file
      ? file.name
      : `${documentName.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
    const fileSize = file
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : "1.8 MB";

    setError("");
    setSubmitting(true);
    try {
      const result = await onSendFile({
        name: fileName,
        documentName: documentName.trim(),
        record: documentName.trim(),
        requirement: finalRequirement,
        program,
        uploader: uploader.trim(),
        role,
        size: fileSize,
        notes: notes.trim(),
        file,
        status: "Revision", // Status should only be approved and revision
      });
      if (result?.ok === false) {
        setError(result.error || "Failed to upload document.");
        return;
      }
      onClose();
    } catch (err) {
      setError(err?.message || "Failed to upload document.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Send File to Coordinator"
      eyebrow={role}
      subtitle="Upload and send documentary records directly to the COPC Coordinator."
      icon="upload"
      onClose={onClose}
      action={handleSubmit}
      actionLabel={submitting ? "Sending..." : "Send File"}
      actionDisabled={Boolean(fileError || error) || submitting}
    >
      <form onSubmit={handleSubmit} className="send-file-modal-form">
        {(fileError || error) && <div className="ph-modal-error">{fileError || error}</div>}

        <div className="form-grid modal-form">
          <label className="full">
            Document Name *
            <input
              type="text"
              value={documentName}
              onChange={(e) => {
                setDocumentName(e.target.value);
                if (error) setError("");
              }}
              autoFocus
            />
          </label>

          <label className="full">
            Program *
            <select
              value={program}
              onChange={(e) => setProgram(e.target.value)}
            >
              {(programs.length > 0
                ? programs
                : [{ program_id: 1, program_name: "Bachelor of Science in Information Technology" }]
              ).map((p) => (
                <option key={p.program_id || p.program_name} value={p.program_name}>
                  {p.program_name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Requirement / Category *
            <select
              value={requirement}
              onChange={(e) => {
                setRequirement(e.target.value);
                if (e.target.value !== "Other Requirements") {
                  setCustomRequirement("");
                }
              }}
            >
              <option>Faculty Information</option>
              <option>Syllabi</option>
              <option>Teaching Loads</option>
              <option>Curriculum Information</option>
              <option>Facilities</option>
              <option>Library</option>
              <option>Research and Extension</option>
              <option>Student Records</option>
              <option>Other Requirements</option>
            </select>
          </label>

          {requirement === "Other Requirements" && (
            <label className="full">
              Specify Requirement *
              <input
                type="text"
                value={customRequirement}
                placeholder="Enter custom requirement"
                onChange={(e) => {
                  setCustomRequirement(e.target.value);
                  if (error) setError("");
                }}
              />
            </label>
          )}

          <label>
            Sender Role *
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
              }}
            >
              <option>Faculty</option>
              <option>Dean</option>
              <option>Office Representative</option>
            </select>
          </label>

          <label className="full">
            Uploader Name *
            <input
              type="text"
              value={uploader}
              onChange={(e) => setUploader(e.target.value)}
            />
          </label>

          <label className="full">
            Attach Document File
            {file ? (
              <span className="uploaded-file">
                <i>
                  <UiIcon name="file" />
                </i>
                <span>
                  <b>{file.name}</b>
                  <small>{(file.size / 1024 / 1024).toFixed(1)} MB</small>
                </span>
                <button
                  type="button"
                  className="remove-file-btn"
                  onClick={() => {
                    setFile(null);
                    setFileError("");
                  }}
                >
                  Remove ×
                </button>
              </span>
            ) : (
              <span className="upload-drop">
                <UiIcon name="upload" />
                <span>
                  <b>Click to choose file</b> or drag and drop here
                  <small>PDF, DOC, DOCX, JPG, PNG • Up to 15MB</small>
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (!selected) return;
                    const validation = validateDocumentFile(selected);
                    if (!validation.valid) {
                      setFileError(validation.error);
                      setFile(null);
                      e.target.value = "";
                      return;
                    }
                    setFileError("");
                    setError("");
                    setFile(selected);
                    if (!documentName) {
                      const baseName = selected.name.replace(/\.[^/.]+$/, "");
                      setDocumentName(baseName.replace(/_/g, " "));
                    }
                  }}
                />
              </span>
            )}
          </label>

          <label className="full">
            Remarks / Context for COPC Coordinator (Optional)
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
        </div>
      </form>
    </Modal>
  );
}

export default SendFileModal;
