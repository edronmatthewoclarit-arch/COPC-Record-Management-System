import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const getAuthHeaders = (token) => ({
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
  },
});

export const initialRepresentatives = [];

/**
 * Fetch all office/program representatives
 * @param {string} token - JWT Bearer token
 */
export const getRepresentatives = async (token) => {
  try {
    const response = await axios.get(`${BASE_URL}/representatives`, getAuthHeaders(token));
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    console.error("Error fetching representatives:", error.response?.data?.error || error.message);
    throw error;
  }
};

/**
 * Create a new representative record
 * @param {Object} data - Representative payload (name, office, program, email, contact, status)
 * @param {string} token - JWT Bearer token
 */
export const addRepresentative = async (data, token) => {
  try {
    const response = await axios.post(`${BASE_URL}/representatives`, data, getAuthHeaders(token));
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error("Error adding representative:", message);
    throw new Error(message);
  }
};

/**
 * Update an existing representative record by ID
 * @param {string|number} id - Representative ID
 * @param {Object} data - Updated representative fields
 * @param {string} token - JWT Bearer token
 */
export const updateRepresentative = async (id, data, token) => {
  try {
    const response = await axios.put(`${BASE_URL}/representatives/${id}`, data, getAuthHeaders(token));
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error(`Error updating representative with ID ${id}:`, message);
    throw new Error(message);
  }
};

export default {
  getRepresentatives,
  addRepresentative,
  updateRepresentative,
};
