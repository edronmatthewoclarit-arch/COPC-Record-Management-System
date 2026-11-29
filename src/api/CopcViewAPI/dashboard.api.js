import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const getAuthHeaders = (token) => ({
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
  },
});

export const initialCoordinatorDashboard = {
  progress: {
    completionPercentage: 0,
    totalRequirements: 0,
    approved: 0,
    pending: 0,
    forRevision: 0,
  },
  recentActivities: [],
  documentUpdates: [],
};

/**
 * Fetch COPC Coordinator dashboard progress, recent activities, and document updates
 * @param {string} token - JWT Bearer token
 */
export const getCoordinatorDashboard = async (token) => {
  try {
    const response = await axios.get(`${BASE_URL}/copc/dashboard`, getAuthHeaders(token));
    return response.data;
  } catch (error) {
    console.error("Error fetching COPC Coordinator dashboard:", error.response?.data?.error || error.message);
    throw error;
  }
};

export default {
  getCoordinatorDashboard,
};
