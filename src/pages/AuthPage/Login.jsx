import { useState } from "react";
import { loginUser } from "../../api/UserAuthentication/auth.api";

export function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    try {
      setError("");
      setSubmitting(true);
      const authData = await loginUser({ email, password });
      onLogin(authData);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page-shell">
      <div className="login-brand">
        <span className="login-brand-eyebrow">MSU NAAWAN • COPC</span>
        <img
          src="/assets/branding/msu-naawan-seal.png"
          alt="Mindanao State University at Naawan Seal"
          className="login-seal-img"
        />
        <div className="login-brand-bottom">
          <h2 className="login-brand-title">COPC Record Management System</h2>
          <p className="login-brand-desc">
            Workspace for COPC requirements, faculty information, and program progress.
          </p>
        </div>
      </div>

      <section className="login-form-panel" aria-label="COPC Records Portal">
        <div className="login-form-head">
          <h2>Welcome back</h2>
          <p>Sign in with your university account to continue.</p>
        </div>

        <form onSubmit={submit}>

          <label htmlFor="login-email">
            Username <span className="req">*</span>
          </label>
          <div className="login-field">
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              placeholder="Enter your username"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError("");
              }}
            />
          </div>

          <label htmlFor="login-password">
            Password <span className="req">*</span>
          </label>
          <div className="login-field">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError("");
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="login-toggle"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button className="login-submit" type="submit" disabled={submitting}>
            {submitting ? "Signing in..." : (
              <>
                Sign in <span aria-hidden="true">→</span>
              </>
            )}
          </button>
        </form>

        <div className="login-divider" />
        <p className="demo-disclaimer" style={{ marginTop: "4px", fontSize: "12px" }}>
          Student Project • Not an official MSU Naawan portal
        </p>
      </section>
    </div>
  );
}

export default Login;
