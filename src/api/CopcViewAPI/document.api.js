import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

export const MAX_DOCUMENT_FILE_SIZE_BYTES = 15 * 1024 * 1024;

const ALLOWED_DOCUMENT_MIME_BY_EXT = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

/**
 * Validate a document file against the backend's 15 MB and MIME/extension rules.
 * @param {File} file
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateDocumentFile(file) {
  if (!file) {
    return { valid: false, error: "Please attach a valid document file." };
  }
  const name = String(file.name || "");
  const dotIdx = name.lastIndexOf(".");
  const ext = dotIdx > 0 ? name.slice(dotIdx + 1).toLowerCase() : "";
  const expectedMime = ALLOWED_DOCUMENT_MIME_BY_EXT[ext];
  const mime = String(file.type || "").toLowerCase();

  if (!expectedMime || !mime || mime !== expectedMime) {
    return {
      valid: false,
      error: "Unsupported file type. Allowed: PDF, DOC, DOCX, JPG, PNG.",
    };
  }
  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: "File too large. Maximum allowed size is 15 MB.",
    };
  }
  return { valid: true };
}

const getAuthHeaders = (token) => ({
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
  },
});

export const initialDocuments = [];

export const initialRequests = [];

export const initialNotices = [];

function formatBytes(bytes) {
  if (!bytes || Number.isNaN(Number(bytes))) return "—";
  const mb = Number(bytes) / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(Number(bytes) / 1024))} KB`;
}

function normalizeDocument(d) {
  const uploadedDate = d.uploaded_at ? new Date(d.uploaded_at) : null;
  return {
    id: d.document_id ?? d.id,
    recordId: d.record_id,
    previousVersionId: d.previous_version_id ?? null,
    versionNumber: Number(d.version_number) || 1,
    name: d.file_name ?? d.name,
    fileName: d.file_name ?? d.name,
    documentName: d.document_name ?? d.record_name ?? d.record ?? d.file_name ?? d.name,
    filePath: d.file_path,
    fileType: d.file_type,
    size: formatBytes(d.file_size_bytes),
    requirement: d.requirement_name ?? d.requirement ?? "General",
    record: d.record_name ?? d.record ?? d.document_name ?? d.file_name,
    program: d.program_name ?? d.program ?? "Bachelor of Science in Information Technology",
    uploader: d.uploader_name ?? d.uploader ?? "User",
    role: d.uploader_role ?? d.role ?? "Faculty",
    date: uploadedDate
      ? uploadedDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : d.date || "—",
    time: uploadedDate
      ? uploadedDate.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        })
      : d.time || "",
    version: d.version_number ? `v${d.version_number}` : d.version || "v1",
    status: d.status || "For Review",
    remark: d.latest_remark ?? d.remark ?? "",
  };
}

/**
 * Fetch all submitted COPC documents
 * @param {string} token - JWT Bearer token
 */
export const getAllDocuments = async (token) => {
  try {
    const response = await axios.get(`${BASE_URL}/documents`, getAuthHeaders(token));
    return Array.isArray(response.data) ? response.data.map(normalizeDocument) : [];
  } catch (error) {
    console.error("Error fetching all documents:", error.response?.data?.error || error.message);
    throw error;
  }
};

/**
 * Upload a new document (supports multipart/form-data)
 * @param {FormData} formData - Multipart form data containing the file and metadata
 * @param {string} token - JWT Bearer token
 */
export const uploadDocument = async (formData, token) => {
  try {
    const response = await axios.post(`${BASE_URL}/documents/upload`, formData, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data.document
      ? normalizeDocument(response.data.document)
      : response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error("Error uploading document:", message);
    throw new Error(message);
  }
};

/**
 * Update the review status of a document (Approved, For Revision, Rejected)
 * @param {string|number} id - Document ID
 * @param {Object} statusData - Status payload (e.g., { decision: "Approved", comments: "..." })
 * @param {string} token - JWT Bearer token
 */
export const updateDocumentStatus = async (id, statusData, token) => {
  try {
    const response = await axios.patch(
      `${BASE_URL}/documents/${id}/review`,
      {
        decision: statusData.decision || statusData.status,
        comments: statusData.comments ?? statusData.remarks ?? "",
      },
      getAuthHeaders(token)
    );
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error(`Error updating status for document ID ${id}:`, message);
    throw new Error(message);
  }
};

export default {
  getAllDocuments,
  uploadDocument,
  updateDocumentStatus,
};
