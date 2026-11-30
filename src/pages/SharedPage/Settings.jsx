import { useEffect, useRef, useState } from "react";
import { getCurrentUserProfile, updateProfilePhoto, updateUserPassword, updateUserProfile } from "../../api/UserAuthentication/auth.api";
import PageHead from "../../components/ui/PageHead";

export function Settings({
  role = "COPC Coordinator",
  user = { name: "Account", initials: "U", email: "" },
  token = "",
  onUpdateUser,
  onSaveToast,
}) {
  const photoInputRef = useRef(null);
  const profile = {
    name: user?.name || "Account",
    initials: user?.initials || "U",
    roleLabel: user?.role || role,
    email: user?.email || "",
    contact: user?.contact_number || "",
  };

  const [fullName, setFullName] = useState(profile.name);
  const [assignedProgram, setAssignedProgram] = useState(
    user?.program_name || "Bachelor of Science in Information Technology"
  );
  const [emails, setEmails] = useState([profile.email]);
  const [contacts, setContacts] = useState([
    user?.contact_number || ""
  ]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    getCurrentUserProfile(token)
      .then((fresh) => {
        if (!active || !fresh) return;
        setFullName(fresh.name || profile.name);
        setAssignedProgram(
          fresh.program_name || "Bachelor of Science in Information Technology"
        );
        setEmails([fresh.email || ""]);
        setContacts([fresh.contact_number || ""]);
        if (onUpdateUser) {
          onUpdateUser(fresh);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [profileError, setProfileError] = useState("");

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileError("");
    const primaryEmail = emails[0]?.trim() || "";
    const primaryContact = contacts[0]?.trim() || "";

    if (token && user?.user_id) {
      try {
        const res = await updateUserProfile(
          user.user_id,
          { email: primaryEmail, contact_number: primaryContact },
          token
        );
        if (onUpdateUser && res.user) {
          onUpdateUser(res.user);
        }
      } catch (err) {
        setProfileError(err.message || "Failed to save profile changes.");
        return;
      }
    }
    if (onSaveToast) {
      onSaveToast("Profile changes saved.");
    }
  }

  async function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (token && user?.user_id) {
      try {
        const res = await updateProfilePhoto(user.user_id, file, token);
        if (onUpdateUser && res.user) {
          onUpdateUser({ profile_photo: res.user.profile_photo });
        }
        if (onSaveToast) onSaveToast("Profile photo updated successfully.");
      } catch (err) {
        setProfileError(err.message || "Failed to update profile photo.");
      }
    } else if (onSaveToast) {
      onSaveToast("Profile photo updated.");
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all password fields.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    if (token && user?.user_id) {
      try {
        await updateUserPassword(
          user.user_id,
          { currentPassword, newPassword },
          token
        );
      } catch (err) {
        setPasswordError(err.message || "Failed to update password.");
        return;
      }
    }
    setPasswordError("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    if (onSaveToast) {
      onSaveToast("Password updated successfully.");
    }
  }

  return (
    <>
      <PageHead title="Account Settings" />

      <div className="account-settings-grid">
        <section className="card form-card account-profile-card">
          <h2>Profile Information</h2>

          <div className="profile-row">
            <div className="avatar large" style={{ overflow: "hidden" }}>
              {user?.profile_photo ? (
                <img
                  src={`${(import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api").replace(/\/api$/, "")}/${user.profile_photo}`}
                  alt={fullName}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                profile.initials
              )}
            </div>
            <div>
              <b>{fullName}</b>
              <span>{profile.roleLabel}</span>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: "none" }}
              onChange={handlePhotoChange}
            />
            <button
              type="button"
              className="btn secondary"
              onClick={() => photoInputRef.current?.click()}
            >
              Change Photo
            </button>
          </div>

          <form onSubmit={handleSaveProfile}>
            <div className="form-grid">
              <label>
                Full name
                <input
                  className="readonly-tinted"
                  value={fullName}
                  readOnly
                />
              </label>

              <label>
                Assigned Program
                <input
                  className="readonly-tinted"
                  value={assignedProgram}
                  readOnly
                />
              </label>

              <div className="multi-field-group">
                <div className="label-with-add">
                  <span>Email Address</span>
                  <button
                    type="button"
                    className="add-field-pill"
                    aria-label="Add email address"
                    onClick={() => setEmails((prev) => [...prev, ""])}
                  >
                    +
                  </button>
                </div>
                {emails.map((val, idx) => (
                  <input
                    key={`email-${idx}`}
                    type="email"
                    value={val}
                    onChange={(e) => {
                      const next = [...emails];
                      next[idx] = e.target.value;
                      setEmails(next);
                    }}
                  />
                ))}
              </div>

              <div className="multi-field-group">
                <div className="label-with-add">
                  <span>Contact number</span>
                  <button
                    type="button"
                    className="add-field-pill"
                    aria-label="Add contact number"
                    onClick={() => setContacts((prev) => [...prev, ""])}
                  >
                    +
                  </button>
                </div>
                {contacts.map((val, idx) => (
                  <input
                    key={`contact-${idx}`}
                    type="text"
                    value={val}
                    onChange={(e) => {
                      const next = [...contacts];
                      next[idx] = e.target.value;
                      setContacts(next);
                    }}
                  />
                ))}
              </div>
            </div>

            {profileError && (
              <p className="login-error" role="alert">
                {profileError}
              </p>
            )}

            <div className="save-changes-row">
              <button type="submit" className="btn primary">
                Save Changes
              </button>
            </div>
          </form>
        </section>

        <section className="card form-card account-password-card">
          <h2>Password</h2>
          <form onSubmit={handleChangePassword}>
            <label>
              Current Password
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                aria-label="Current Password"
              />
            </label>

            <label>
              New Password
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-label="New Password"
              />
            </label>

            <label>
              Confirm New Password
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-label="Confirm New Password"
              />
            </label>

            {passwordError && (
              <p className="login-error" role="alert">
                {passwordError}
              </p>
            )}

            <button type="submit" className="btn primary change-password-btn">
              Change Password
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

export default Settings;