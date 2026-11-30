import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const getAuthHeaders = (token) => ({
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
  },
});

export const initialRequirements = [];

export const recordsByRequirement = {};

export const requirementDescriptions = [
  "Faculty qualifications, assignments, and supporting records.",
  "Faculty teaching assignments and loads per semester.",
  "Course syllabi required for the BS Information Technology program.",
  "Curriculum and program documentation.",
  "Laboratory facilities, equipment, and supporting records.",
  "Library holdings, subscriptions, and learning resources.",
  "Program facilities and supporting infrastructure.",
  "Research and extension outputs and activities.",
  "Student academic and enrollment records.",
  "Additional documentary requirements prescribed for COPC.",
];

export const categoryOptions = [
  "Faculty",
  "Curriculum",
  "Facilities",
  "Library",
  "Research",
  "Student Records",
  "Other",
];

export const roleOptions = [
  "Program Head",
  "Faculty",
  "Office Representative",
  "Dean",
];

function normalizeRequirement(r) {
  return {
    id: r.requirement_id ?? r.id,
    programId: r.program_id ?? r.programId ?? null,
    name: r.requirement_name ?? r.name,
    description: r.description ?? "",
    category: r.category ?? "Other",
    isRequired: r.is_required ?? true,
    isActive: r.is_active ?? true,
    recordCount: r.record_count ?? 0,
    approvedCount: r.approved_count ?? 0,
  };
}

/**
 * Fetch all COPC requirements
 * @param {string} token - JWT Bearer token
 */
export const getAllRequirements = async (token) => {
  try {
    const response = await axios.get(`${BASE_URL}/requirements`, getAuthHeaders(token));
    return Array.isArray(response.data) ? response.data.map(normalizeRequirement) : [];
  } catch (error) {
    console.error("Error fetching all requirements:", error.response?.data?.error || error.message);
    throw error;
  }
};

/**
 * Fetch a single COPC requirement by ID
 * @param {string|number} id - Requirement ID
 * @param {string} token - JWT Bearer token
 */
export const getRequirementById = async (id, token) => {
  try {
    const response = await axios.get(`${BASE_URL}/requirements/${id}`, getAuthHeaders(token));
    return {
      ...normalizeRequirement(response.data),
      records: response.data.records || [],
    };
  } catch (error) {
    console.error(`Error fetching requirement with ID ${id}:`, error.response?.data?.error || error.message);
    throw error;
  }
};

/**
 * Create a new COPC requirement
 * @param {Object} data - Requirement payload (name, category, description, responsible, year)
 * @param {string} token - JWT Bearer token
 */
export const addRequirement = async (data, token) => {
  try {
    const response = await axios.post(
      `${BASE_URL}/requirements`,
      {
        requirement_name: data.name || data.requirement_name,
        category: data.category,
        description: data.description,
        program_id: data.programId ?? data.program_id ?? null,
      },
      getAuthHeaders(token)
    );
    return normalizeRequirement(response.data.requirement || response.data);
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error("Error adding new requirement:", message);
    throw new Error(message);
  }
};

/**
 * Add a required record under a COPC requirement
 * @param {string|number} requirementId - Requirement ID
 * @param {Object} data - Record payload (name, description, target_count)
 * @param {string} token - JWT Bearer token
 */
export const addRequirementRecord = async (requirementId, data, token) => {
  try {
    const response = await axios.post(
      `${BASE_URL}/requirements/${requirementId}/records`,
      {
        record_name: data.name || data.record_name,
        description: data.description,
        target_count: data.target_count || 1,
        requirement_type: data.type || "Required",
        assigned_to_name: data.responsible || "",
        status: data.status || "Pending",
      },
      getAuthHeaders(token)
    );
    return response.data.record || response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error("Error adding required record:", message);
    throw new Error(message);
  }
};

export default {
  getAllRequirements,
  getRequirementById,
  addRequirement,
  addRequirementRecord,
};
