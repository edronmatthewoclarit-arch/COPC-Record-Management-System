import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const getAuthHeaders = (token) => ({
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
  },
});

export const initialFacultyRecords = [];

export const getFacultyRecords = async (token) => {
  try {
    const response = await axios.get(`${BASE_URL}/faculty`, getAuthHeaders(token));
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    console.error("Error fetching faculty records:", error.response?.data?.error || error.message);
    throw error;
  }
};

export const addFacultyRecord = async (data, token) => {
  try {
    const response = await axios.post(`${BASE_URL}/faculty`, data, getAuthHeaders(token));
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error("Error adding faculty record:", message);
    throw new Error(message);
  }
};

export const updateFacultyRecord = async (id, data, token) => {
  try {
    const response = await axios.put(`${BASE_URL}/faculty/${id}`, data, getAuthHeaders(token));
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error(`Error updating faculty record with ID ${id}:`, message);
    throw new Error(message);
  }
};

export const deleteFacultyRecord = async (id, token) => {
  try {
    const response = await axios.delete(`${BASE_URL}/faculty/${id}`, getAuthHeaders(token));
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    console.error(`Error deleting faculty record with ID ${id}:`, message);
    throw new Error(message);
  }
};

export default {
  initialFacultyRecords,
  getFacultyRecords,
  addFacultyRecord,
  updateFacultyRecord,
  deleteFacultyRecord,
};
