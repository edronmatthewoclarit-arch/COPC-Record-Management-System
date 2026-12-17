import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const getAuthHeaders = (token) => ({
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
  },
});

export const initialProgramHeadRequests = [];

export { initialFacultyRecords } from "./faculty.api";

function normalizeRequest(r) {
  const created = r.created_at ? new Date(r.created_at) : null;
  const updated = r.updated_at ? new Date(r.updated_at) : created;
  const rawStatus = r.status || "Open";
  const displayStatus =
    rawStatus === "Open" || rawStatus === "Requested"
      ? "Pending"
      : rawStatus === "Completed"
        ? "Submitted"
        : rawStatus;

  return {
    id: r.request_id ?? r.id,
    recordId: r.record_id ?? null,
    requirementId: r.requirement_id ?? null,
    documentName: r.document_name ?? r.documentName ?? r.name,
    name: r.document_name ?? r.documentName ?? r.name,
    requestedBy: r.requested_by_name ?? r.requester_name ?? r.requested_by ?? r.requestedBy ?? "COPC Coordinator",
    uploader: r.uploader ?? r.assigned_to_name ?? "Unassigned",
    role: r.requested_by_role ?? r.role ?? "COPC Coordinator",
    dateRequested: created
      ? created.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : r.dateRequested || "—",
    status: displayStatus,
    lastActivity: updated
      ? updated.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      : r.lastActivity || "Just now",
    details: r.details ?? r.request_message ?? "",
    requestedByRole: r.requester_role ?? r.requested_by_role ?? r.requestedByRole ?? "",
  };
}

/**
 * Fetch all document requests
 * @param {string} token - JWT Bearer token
 */
export const getMyRequests = async (token) => {
  try {
    const response = await axios.get(`${BASE_URL}/requests`, getAuthHeaders(token));
    return Array.isArray(response.data) ? response.data.map(normalizeRequest) : [];
  } catch (error) {
    console.error("Error fetching requests:", error.response?.data?.error || error.message);
    throw error;
  }
};

/**
 * Fetch a single document request by ID
 * @param {string|number} id - Request ID
 * @param {string} token - JWT Bearer token
 */
export const getRequestById = async (id, token) => {
  try {
    const response = await axios.get(`${BASE_URL}/requests/${id}`, getAuthHeaders(token));
    return normalizeRequest(response.data);
  } catch (error) {
    console.error(`Error fetching request with ID ${id}:`, error.response?.data?.error || error.message);
    throw error;
  }
};

/**
 * Create a new document request
 * @param {Object} data - { documentName, uploader, details, requirement_id, record_id }
 * @param {string} token - JWT Bearer token
 */
export const createDocumentRequest = async (data, token) => {
  try {
    const response = await axios.post(
      `${BASE_URL}/requests`,
      {
        document_name: data.documentName || data.document_name,
        uploader: data.uploader,
        assigned_to: data.assigned_to || null,
        details: data.details || data.request_message,
        requirement_id: data.requirement_id || null,
        record_id: data.record_id || null,
      },
      getAuthHeaders(token)
    );
    const created = normalizeRequest(response.data.request || response.data);
    if ((!created.uploader || created.uploader === "Unassigned") && data.uploader) {
      created.uploader = data.uploader;
    }
    return created;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error("Error creating document request:", message);
    throw new Error(message);
  }
};

/**
 * Submit a document in response to a specific request
 * @param {string|number} id - Request ID
 * @param {FormData} formData - Multipart form data containing the file and remarks
 * @param {string} token - JWT Bearer token
 */
export const submitRequestDocument = async (id, formData, token) => {
  try {
    const response = await axios.patch(
      `${BASE_URL}/requests/${id}/status`,
      { status: "Submitted" },
      getAuthHeaders(token)
    );
    return { id, formData, result: response.data };
  } catch (error) {
    console.error(`Error submitting document for request ID ${id}:`, error.response?.data?.error || error.message);
    throw error;
  }
};

export default {
  getMyRequests,
  getRequestById,
  createDocumentRequest,
  submitRequestDocument,
};
