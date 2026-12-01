import { useEffect } from "react";
import UiIcon from "../ui/UiIcon";

const coordinatorNav = [
  { id: "dashboard", label: "Dashboard", icon: "home" },
  { id: "requirements", label: "Requirements", icon: "checklist" },
  { id: "documents", label: "Documents", icon: "file" },
  { id: "representatives", label: "Representative", icon: "users" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const programHeadNav = [
  { id: "dashboard", label: "Dashboard", icon: "home" },
  { id: "requests", label: "Request", icon: "send" },
  { id: "documents", label: "Program Documents", icon: "file" },
  { id: "facultyRecords", label: "Faculty", icon: "users" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const deanNav = [
  { id: "documents", label: "Program Documents", icon: "file" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const facultyNav = [
  { id: "documents", label: "Documents", icon: "file" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const officeRepNav = [
  { id: "documents", label: "Documents", icon: "file" },
  { id: "settings", label: "Settings", icon: "settings" },
];

export function Sidebar({ page, setPage, role, isOpen = false, onToggle, onClose }) {
  const visibleNav =
    role === "COPC Coordinator"
      ? coordinatorNav
      : role === "Program Head"
        ? programHeadNav
        : role === "Dean"
          ? deanNav
          : role === "Faculty"
            ? facultyNav
            : role === "Office Representative"
              ? officeRepNav
              : programHeadNav;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      <button
        type="button"
        className={`sidebar-hamburger-toggle ${isOpen ? "is-open" : ""}`}
        aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <span className="hamburger-lines" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      <div
        className={`sidebar-backdrop ${isOpen ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`sidebar-drawer ${isOpen ? "open" : ""}`}
        aria-hidden={!isOpen}
      >
        <div className="sidebar-drawer-head">
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close navigation menu"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <nav>
          {visibleNav.map((n) => {
            const isActive =
              page === n.id ||
              (n.id === "requirements" &&
                (page === "requirementDetail" || page === "recordDetail")) ||
              (n.id === "documents" && page === "documentDetail") ||
              (n.id === "requests" && page === "requestDetail");

            return (
              <button
                key={n.id}
                type="button"
                className={isActive ? "active" : ""}
                onClick={() => {
                  setPage(n.id);
                  if (window.innerWidth <= 768) onClose?.();
                }}
              >
                <i>
                  <UiIcon name={n.icon} />
                </i>
                {n.label}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

export default Sidebar;
