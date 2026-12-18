import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

export const ROLES = [
  "COPC Coordinator",
  "Program Head",
  "Dean",
  "Faculty",
  "Office Representative",
];

function getInitials(name = "Account") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Authenticate a user and retrieve their session & JWT token
 * @param {Object} credentials - { email, password, role }
 */
export const loginUser = async ({ email, password, role = "" }) => {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error("Enter a valid email address.");
    }
    if (!password || !password.trim()) {
      throw new Error("Enter your password.");
    }

    const payload = {
      email: normalizedEmail,
      password,
      ...(role ? { role } : {}),
    };

    const response = await axios.post(`${BASE_URL}/auth/login`, payload);

    const data = response.data;
    if (!data?.token) {
      throw new Error("Authentication token missing from server response.");
    }
    const userObj = data.user || {
      user_id: data.user_id,
      name: data.name || "Account",
      email: data.email || normalizedEmail,
      role: data.role || role,
      profile_photo: data.profile_photo || null,
    };
    if (!userObj.role) {
      throw new Error("Unable to detect account role from server response.");
    }

    return {
      token: data.token,
      user: {
        ...userObj,
        initials: getInitials(userObj.name),
      },
      email: userObj.email,
      role: userObj.role,
      name: userObj.name,
      initials: getInitials(userObj.name),
    };
  } catch (error) {
    const message =
      error.response?.data?.error ||
      error.message ||
      "Unable to sign in. Please check your connection.";
    console.error("Error logging in user:", message);
    throw new Error(message);
  }
};

/**
 * Log out the currently authenticated user
 * @param {string} token - JWT Bearer token
 */
export const logoutUser = async (token) => {
  try {
    if (!token) return null;
    const response = await axios.post(
      `${BASE_URL}/auth/logout`,
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error("Error logging out user:", error.response?.data?.error || error.message);
    return null;
  }
};

export const updateProfilePhoto = async (userId, file, token) => {
  try {
    const formData = new FormData();
    formData.append("photo", file);
    const response = await axios.patch(`${BASE_URL}/users/${userId}/photo`, formData, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    throw new Error(message);
  }
};

export const updateUserPassword = async (userId, { currentPassword, newPassword }, token) => {
  try {
    const response = await axios.patch(
      `${BASE_URL}/users/${userId}/password`,
      { currentPassword, newPassword },
      {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        },
      }
    );
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    throw new Error(message);
  }
};

export const updateUserProfile = async (userId, { email, contact_number }, token) => {
  try {
    const response = await axios.patch(
      `${BASE_URL}/users/${userId}/profile`,
      { email, contact_number },
      {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        },
      }
    );
    return response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.message;
    throw new Error(message);
  }
};

export const getAllUsers = async (token) => {
  try {
    const response = await axios.get(`${BASE_URL}/users`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "application/json",
      },
    });
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    console.error("Error fetching users:", error.response?.data?.error || error.message);
    throw error;
  }
};

export const getCurrentUserProfile = async (token) => {
  const response = await axios.get(`${BASE_URL}/auth/me`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json",
    },
  });
  return response.data;
};

export default {
  ROLES,
  loginUser,
  logoutUser,
  getAllUsers,
  getCurrentUserProfile,
  updateProfilePhoto,
  updateUserPassword,
  updateUserProfile,
};
