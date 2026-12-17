import { createContext, useContext, useState } from "react";
import { logoutUser } from "../api/UserAuthentication/auth.api";

const AuthContext = createContext(null);

const TOKEN_KEY = "copc-token";
const USER_KEY = "copc-user";

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isTokenValid(rawToken) {
  if (!rawToken) {
    localStorage.removeItem(USER_KEY);
    return false;
  }
  try {
    const parts = rawToken.split(".");
    if (parts.length !== 3) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return false;
    }
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return false;
    }
    return true;
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    return false;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const stored = localStorage.getItem(TOKEN_KEY) || "";
    return isTokenValid(stored) ? stored : "";
  });
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem(TOKEN_KEY) || "";
    if (!isTokenValid(stored)) return { name: "Account", initials: "U", email: "" };
    return readStoredUser() || { name: "Account", initials: "U", email: "" };
  });
  const [currentRole, setCurrentRole] = useState(
    () => readStoredUser()?.role || "COPC Coordinator"
  );
  const [logged, setLogged] = useState(() =>
    isTokenValid(localStorage.getItem(TOKEN_KEY) || "")
  );

  function login(authData, fallbackEmail = "") {
    if (typeof authData === "object" && authData !== null) {
      const nextUser = authData.user || {
        name: authData.name || "Account",
        initials: authData.initials || "U",
        email: authData.email || fallbackEmail,
        role: authData.role,
      };
      const nextRole = nextUser.role || authData.role || "COPC Coordinator";
      const nextToken = authData.token || "";
      if (!nextToken) {
        return;
      }

      setToken(nextToken);
      setCurrentRole(nextRole);
      setUser(nextUser);
      setLogged(true);

      localStorage.setItem(TOKEN_KEY, nextToken);
      localStorage.setItem(USER_KEY, JSON.stringify({ ...nextUser, role: nextRole }));
      return;
    }

    // Fallback for legacy (role, email) signature
    setCurrentRole(authData);
    setUser({ name: "Account", initials: "U", email: fallbackEmail, role: authData });
    setLogged(true);
  }

  function logout() {
    if (token) {
      logoutUser(token);
    }
    setToken("");
    setLogged(false);
    setUser({ name: "Account", initials: "U", email: "" });
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function updateUser(partialUser) {
    setUser((prev) => {
      const next = { ...prev, ...partialUser };
      localStorage.setItem(USER_KEY, JSON.stringify({ ...next, role: next.role || currentRole }));
      return next;
    });
  }

  return (
    <AuthContext.Provider value={{ logged, token, currentRole, user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
