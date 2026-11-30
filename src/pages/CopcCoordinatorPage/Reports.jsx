import PageHead from "../../components/ui/PageHead";
import Stat from "../../components/ui/Stat";
import UiIcon from "../../components/ui/UiIcon";

export function Reports({ requirements = [], documents = [] }) {
  const totalRequirements = requirements.length;
  const approvedCount = documents.filter((d) => d.status === "Approved").length;
  const submittedCount = documents.filter((d) => d.status === "For Review").length;
  const revisionCount = documents.filter((d) =>
    (d.status || "").toLowerCase().includes("revision")
  ).length;

  const barChartItems = requirements.map((r) => {
    const pct =
      r.recordCount > 0 ? Math.round(((r.approvedCount || 0) / r.recordCount) * 100) : 0;
    return [r.name, pct];
  });

  const handleExportCsv = () => {
    const rows = [
      ["Document", "Requirement", "Program", "Uploader", "Version", "Status", "Date"],
      ...documents.map((d) => [
        d.name || "",
        d.requirement || "",
        d.program || "",
        d.uploader || "",
        d.version || "v1",
        d.status || "",
        d.date || "",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "copc_compliance_report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHead
        title="Reports"
        subtitle="Document and requirement progress · Bachelor of Science in Information Technology"
        action={
          <div>
            <button type="button" className="btn secondary icon-button" onClick={handleExportCsv}>
              <UiIcon name="download" />
              Export report
            </button>{" "}
            <button type="button" className="btn primary" onClick={handleExportCsv}>
              Generate report
            </button>
          </div>
        }
      />

      <div className="stats">
        <Stat n={String(totalRequirements)} label="Total requirements" tone="navy" />
        <Stat n={String(approvedCount)} label="Approved" tone="green" />
        <Stat n={String(submittedCount)} label="Submitted" tone="blue" />
        <Stat n={String(revisionCount)} label="For revision" tone="red" />
      </div>

      <div className="reports-grid">
        <section className="card">
          <div className="section-head">
            <h2>COPC requirement progress</h2>
            <select>
              <option>Academic Year 2026–2027</option>
            </select>
          </div>

          <div className="bar-chart">
            {barChartItems.map((x) => (
              <div key={x[0]}>
                <span>{x[0]}</span>
                <div>
                  <i style={{ width: `${x[1]}%` }} />
                </div>
                <b>{x[1]}%</b>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>Status distribution</h2>
          <div className="donut">
            <div>
              <strong>0</strong>
              <span>Total</span>
            </div>
          </div>

          <div className="mini-legend">
            <span>
              <i className="green" /> Approved 0
            </span>
            <span>
              <i className="amber" /> Pending 0
            </span>
            <span>
              <i className="red" /> For Revision 0
            </span>
          </div>
        </section>
      </div>
    </>
  );
}

export default Reports;
