import Seal from "../ui/Seal";
import UiIcon from "../ui/UiIcon";

export function Header({
  onLogout,
  role,
  user = { name: "Account", initials: "U" },
  notices = [],
  notify = false,
  onNotify,
  markAll,
  openNotice,
  viewAll,
}) {
  const unreadCount = notices.filter((n) => !n.read).length;

  return (
    <header>
      <div className="university-brand">
        <Seal dark />
      </div>

      <div className="header-title">
        <div>
          <b>COPC Record Management System</b>
          <span>{user?.program_name || "Bachelor of Science in Information Technology"}</span>
        </div>
      </div>

      <div className="header-user" style={{ position: "relative" }}>
        {onNotify && (
          <button
            type="button"
            className="logout"
            aria-label="Notifications"
            onClick={onNotify}
            style={{ position: "relative" }}
          >
            <UiIcon name="bell" />
            {unreadCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: "-4px",
                  right: "-4px",
                  minWidth: "18px",
                  height: "18px",
                  padding: "0 4px",
                  borderRadius: "999px",
                  background: "#ef4444",
                  color: "#fff",
                  fontSize: "11px",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {unreadCount}
              </span>
            )}
          </button>
        )}

        {notify && (
          <div
            className="notifications"
            style={{
              position: "absolute",
              top: "52px",
              right: "0",
              width: "340px",
              maxHeight: "400px",
              overflowY: "auto",
              background: "#fff",
              color: "#0f172a",
              borderRadius: "12px",
              boxShadow: "0 12px 32px rgba(15, 23, 42, 0.2)",
              border: "1px solid #e2e8f0",
              zIndex: 1000,
              padding: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "8px",
                paddingBottom: "8px",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <b>Notifications ({unreadCount})</b>
              {markAll && (
                <button
                  type="button"
                  className="link"
                  style={{ fontSize: "12px" }}
                  onClick={markAll}
                >
                  Mark all read
                </button>
              )}
            </div>

            {notices.length > 0 ? (
              notices.slice(0, 6).map((n) => (
                <div
                  key={n.id}
                  onClick={() => openNotice?.(n)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    marginBottom: "6px",
                    cursor: "pointer",
                    background: n.read ? "#f8fafc" : "#eff6ff",
                    borderLeft: n.read ? "3px solid transparent" : "3px solid #2563eb",
                  }}
                >
                  <div style={{ fontSize: "12px", fontWeight: 700, color: "#1e3a8a" }}>
                    {n.title || n.type}
                  </div>
                  <div style={{ fontSize: "13px", color: "#334155", marginTop: "2px" }}>
                    {n.description || n.message}
                  </div>
                  <small style={{ fontSize: "11px", color: "#64748b" }}>{n.date}</small>
                </div>
              ))
            ) : (
              <p style={{ fontSize: "13px", color: "#64748b", textAlign: "center", padding: "12px 0" }}>
                No notifications yet.
              </p>
            )}

            {viewAll && (
              <button
                type="button"
                className="btn secondary"
                style={{ width: "100%", marginTop: "6px" }}
                onClick={viewAll}
              >
                View all notifications
              </button>
            )}
          </div>
        )}

        <div className="profile-trigger">
          <div className="avatar">{user?.initials || "U"}</div>
          <div>
            <b>{role}</b>
            <span>{user?.name || "Account"}</span>
          </div>
        </div>

        <button className="logout" aria-label="Log out" onClick={onLogout}>
          <UiIcon name="logout" />
        </button>
      </div>
    </header>
  );
}

export default Header;
