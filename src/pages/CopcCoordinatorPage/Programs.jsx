import { useState } from "react";
import { addProgram } from "../../api/CopcViewAPI/program.api";
import Modal from "../../components/ui/Modal";
import PageHead from "../../components/ui/PageHead";
import UiIcon from "../../components/ui/UiIcon";

export function Programs({
  programs = [],
  requirements = [],
  token = "",
  onAddProgram,
  onSelectProgram,
}) {
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [programName, setProgramName] = useState("");
  const [degreeCode, setDegreeCode] = useState("");
  const [error, setError] = useState("");

  const filtered = programs.filter((p) =>
    `${p.program_name} ${p.degree_code || ""}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  const handleSave = async () => {
    if (!programName.trim()) {
      setError("Program name is required.");
      return;
    }
    try {
      setError("");
      const created = token
        ? await addProgram(
            {
              program_name: programName.trim(),
              degree_code: degreeCode.trim(),
            },
            token
          )
        : {
            program_id: Date.now(),
            program_name: programName.trim(),
            degree_code: degreeCode.trim(),
          };
      onAddProgram?.(created);
      setProgramName("");
      setDegreeCode("");
      setModalOpen(false);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Failed to add program.");
    }
  };

  return (
    <>
      <PageHead
        title="Academic Programs"
        subtitle="Select a program to view its COPC requirements based on SARM/SARP."
      />

      <section className="card table-card program-overview-table">
        <div className="representative-toolbar">
          <div className="search representative-search" style={{ maxWidth: "360px" }}>
            <UiIcon name="search" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search academic programs..."
              aria-label="Search programs"
            />
          </div>

          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setError("");
              setModalOpen(true);
            }}
          >
            ＋ Add Program
          </button>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Program Name</th>
              <th>Degree Code</th>
              <th>Requirements</th>
              <th>Progress</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p, idx) => {
              const progReqs = requirements.filter(
                (r) => !r.programId || String(r.programId) === String(p.program_id)
              );
              const totalRecords = progReqs.reduce((acc, r) => acc + (r.recordCount || 0), 0);
              const approvedRecords = progReqs.reduce((acc, r) => acc + (r.approvedCount || 0), 0);
              const pct = totalRecords > 0 ? Math.round((approvedRecords / totalRecords) * 100) : 0;

              return (
                <tr
                  key={p.program_id}
                  className="clickable-row"
                  onClick={() => onSelectProgram?.(p)}
                >
                  <td>{idx + 1}</td>
                  <td>
                    <b>{p.program_name}</b>
                    <small>Click to view SARM/SARP requirements</small>
                  </td>
                  <td>{p.degree_code || "—"}</td>
                  <td>
                    <b>{progReqs.length}</b>
                  </td>
                  <td>
                    <div className="table-progress">
                      <span>
                        <i style={{ width: `${pct}%` }} />
                      </span>
                      <b>{pct}%</b>
                    </div>
                  </td>
                </tr>
              );
            })}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <div className="requirements-empty">
                    <UiIcon name="academic" />
                    <b>No programs found.</b>
                    <p>Add an academic program to manage its COPC requirements.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {modalOpen && (
        <Modal
          title="Add Academic Program"
          onClose={() => setModalOpen(false)}
          action={handleSave}
          actionLabel="Save Program"
        >
          {error && <div className="ph-modal-error">{error}</div>}
          <div className="form-grid modal-form">
            <label className="full">
              Program Name *
              <input
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                placeholder="e.g. Bachelor of Science in Information Technology"
                autoFocus
              />
            </label>
            <label className="full">
              Degree Code
              <input
                value={degreeCode}
                onChange={(e) => setDegreeCode(e.target.value)}
                placeholder="e.g. BSIT"
              />
            </label>
          </div>
        </Modal>
      )}
    </>
  );
}

export default Programs;
