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

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(
    () => readStoredUser() || { name: "Account", initials: "U", email: "" }
  );
  const [currentRole, setCurrentRole] = useState(
    () => readStoredUser()?.role || "COPC Coordinator"
  );
  const [logged, setLogged] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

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

      setToken(nextToken);
      setCurrentRole(nextRole);
      setUser(nextUser);
      setLogged(true);

      if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken);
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

  return (
    <AuthContext.Provider value={{ logged, token, currentRole, user, login, logout }}>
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
