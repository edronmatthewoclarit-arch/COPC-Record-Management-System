import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const getAuthHeaders = (token) => ({
  headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
  },
});

export const getNotifications = async (token) => {
  const response = await axios.get(`${BASE_URL}/notifications`, getAuthHeaders(token));
  return Array.isArray(response.data) ? response.data : [];
};

export const markAllNotificationsRead = async (token) => {
  const response = await axios.patch(`${BASE_URL}/notifications/read-all`, {}, getAuthHeaders(token));
  return response.data;
};

export const markNotificationRead = async (id, token) => {
  const response = await axios.patch(`${BASE_URL}/notifications/${id}/read`, {}, getAuthHeaders(token));
  return response.data;
};
