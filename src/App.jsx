import "./App.css";
import { useEffect, useState } from "react";
import { getAllDocuments, initialDocuments, initialNotices, updateDocumentStatus, uploadDocument, validateDocumentFile } from "./api/CopcViewAPI/document.api";
import { addRequirement, addRequirementRecord, categoryOptions, getAllRequirements, initialRequirements } from "./api/CopcViewAPI/requirement.api";
import { addRepresentative, getRepresentatives } from "./api/CopcViewAPI/representative.api";
import { getCoordinatorDashboard, initialCoordinatorDashboard } from "./api/CopcViewAPI/dashboard.api";
import { getProgramHeadDashboard, initialProgramHeadDashboard } from "./api/ProgramHeadViewAPI/dashboard.api";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "./api/CopcViewAPI/notification.api";
import { getAllUsers } from "./api/UserAuthentication/auth.api";
import { getAllPrograms } from "./api/CopcViewAPI/program.api";
import Header from "./components/layout/Header";
import Sidebar from "./components/layout/Sidebar";
import Modal from "./components/ui/Modal";
import UiIcon from "./components/ui/UiIcon";
import { useAuth } from "./context/AuthContext";
import CoordinatorDashboard from "./pages/CopcCoordinatorPage/CoordinatorDashboard";
import DocumentDetails from "./pages/SharedPage/DocumentDetails";
import Documents from "./pages/SharedPage/Documents";
import FacultyRecords from "./pages/CopcCoordinatorPage/FacultyRecords";
import SendFileModal from "./pages/SharedPage/SendFileModal";
import Login from "./pages/AuthPage/Login";
import LogoutModal from "./pages/AuthPage/LogoutModal";
import NotificationsPage from "./pages/SharedPage/NotificationsPage";
import Reports from "./pages/CopcCoordinatorPage/Reports";
import Representatives from "./pages/CopcCoordinatorPage/Representatives";
import Requests, { RequestDetail } from "./pages/ProgramHeadPage/Requests";
import NewRequestModal from "./pages/ProgramHeadPage/NewRequestModal";
import { createDocumentRequest, getMyRequests, initialProgramHeadRequests, submitRequestDocument } from "./api/ProgramHeadViewAPI/request.api";
import { addFacultyRecord, getFacultyRecords, initialFacultyRecords } from "./api/ProgramHeadViewAPI/faculty.api";
import RequirementDetails, { RecordDetails } from "./pages/CopcCoordinatorPage/RequirementDetails";
import Requirements from "./pages/CopcCoordinatorPage/Requirements";
import Programs from "./pages/CopcCoordinatorPage/Programs";
import Review from "./pages/CopcCoordinatorPage/Review";
import Settings from "./pages/SharedPage/Settings";
import UserDashboard from "./pages/ProgramHeadPage/UserDashboard";

function mergeServerRequests(serverList, prevList = [], role = "") {
  if (role !== "Program Head") return serverList;
  const serverIds = new Set(
    serverList.map((item) => String(item.id || item.request_id || ""))
  );
  const outgoingPreserved = prevList.filter(
    (item) =>
      item &&
      !Array.isArray(item) &&
      item.requestedByRole === "Program Head" &&
      !serverIds.has(String(item.id || item.request_id || ""))
  );
  return [...outgoingPreserved, ...serverList];
}

export function App() {
  const { logged, token, currentRole, user, login, logout, updateUser } = useAuth();

  const [theme, setTheme] = useState(
    () => localStorage.getItem("copc-theme") || "light"
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("copc-theme", theme);
  }, [theme]);

  const [page, setPage] = useState(() => {
    if (
      currentRole === "Dean" ||
      currentRole === "Faculty" ||
      currentRole === "Office Representative"
    ) {
      return "documents";
    }
    return "dashboard";
  });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notify, setNotify] = useState(false);
  const [notices, setNotices] = useState(initialNotices);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");
  const [successModal, setSuccessModal] = useState(null);
  const [repCredentialsModal, setRepCredentialsModal] = useState(null);

  const [selectedRequirement, setSelectedRequirement] = useState(0);
  const [selectedDocument, setSelectedDocument] = useState(0);
  const [selectedDocObj, setSelectedDocObj] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);

  const [requirements, setRequirements] = useState(initialRequirements);
  const [addedRequirements, setAddedRequirements] = useState([]);
  const [addedRecords, setAddedRecords] = useState([]);
  const [addedRepresentatives, setAddedRepresentatives] = useState([]);
  const [requests, setRequests] = useState(initialProgramHeadRequests);
  const [facultyRecords, setFacultyRecords] = useState(initialFacultyRecords);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [documents, setDocuments] = useState(initialDocuments);
  const [coordinatorDashboard, setCoordinatorDashboard] = useState(initialCoordinatorDashboard);
  const [programHeadDashboard, setProgramHeadDashboard] = useState(initialProgramHeadDashboard);
  const [users, setUsers] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [selectedProgram, setSelectedProgram] = useState("All");

  useEffect(() => {
    if (!logged || !token) return;
    let active = true;

    Promise.allSettled([
      getAllRequirements(token),
      getAllDocuments(token),
      getRepresentatives(token),
      getFacultyRecords(token),
      getMyRequests(token),
      getCoordinatorDashboard(token),
      getNotifications(token),
      getAllUsers(token),
      getAllPrograms(token),
    ]).then(([reqRes, docRes, repRes, facRes, reqstRes, dashRes, notifRes, usersRes, progRes]) => {
      if (!active) return;
      if (reqRes.status === "fulfilled") setRequirements(reqRes.value);
      if (docRes.status === "fulfilled") setDocuments(docRes.value);
      if (repRes.status === "fulfilled") setAddedRepresentatives(repRes.value);
      if (facRes.status === "fulfilled") setFacultyRecords(facRes.value);
      if (reqstRes.status === "fulfilled") setRequests(reqstRes.value);
      if (dashRes.status === "fulfilled") setCoordinatorDashboard(dashRes.value);
      if (notifRes.status === "fulfilled") setNotices(notifRes.value);
      if (usersRes.status === "fulfilled") setUsers(usersRes.value);
      if (progRes.status === "fulfilled") setPrograms(progRes.value);
    });

    return () => {
      active = false;
    };
  }, [logged, token]);

  useEffect(() => {
    if (!logged || !token) return;
    getNotifications(token)
      .then((list) => setNotices(list))
      .catch(() => {});

    if (page === "dashboard") {
      if (currentRole === "COPC Coordinator") {
        getCoordinatorDashboard(token)
          .then((dash) => setCoordinatorDashboard(dash))
          .catch(() => {});
      } else {
        getProgramHeadDashboard(token)
          .then((dash) => setProgramHeadDashboard(dash))
          .catch(() => {});
      }
    } else if (page === "requests") {
      getMyRequests(token)
        .then((list) => setRequests((prev) => mergeServerRequests(list, prev, currentRole)))
        .catch(() => {});
      getAllDocuments(token)
        .then((list) => setDocuments(list))
        .catch(() => {});
    } else if (page === "documents") {
      getAllDocuments(token)
        .then((list) => setDocuments(list))
        .catch(() => {});
      getMyRequests(token)
        .then((list) => setRequests((prev) => mergeServerRequests(list, prev, currentRole)))
        .catch(() => {});
    } else if (page === "requirements" || page === "requirementDetail") {
      getAllRequirements(token)
        .then((list) => setRequirements(list))
        .catch(() => {});
      getAllDocuments(token)
        .then((list) => setDocuments(list))
        .catch(() => {});
    }
  }, [logged, token, page]);
  const [sendFileRole, setSendFileRole] = useState("Faculty");
  const [revisionRemarks, setRevisionRemarks] = useState("");
  const [approvalRemarks, setApprovalRemarks] = useState("");

  const [newRep, setNewRep] = useState({
    name: "",
    firstName: "",
    middleName: "",
    lastName: "",
    office: "",
    program: "Information Technology",
    email: "",
    contact: "",
    status: "Active",
  });

  const [newReq, setNewReq] = useState({
    name: "",
    category: "Faculty",
    customCategory: "",
    description: "",
    responsible: "Program Head",
    year: "2026–2027",
  });

  const [newRecord, setNewRecord] = useState({
    name: "",
    description: "",
    responsible: "",
    type: "Required",
    status: "Pending",
  });
  const [requestTargetRecord, setRequestTargetRecord] = useState(null);
  const [recordOverrides, setRecordOverrides] = useState({});

  const [requestRequirement, setRequestRequirement] = useState("");
  const [requestRecipient, setRequestRecipient] = useState("");
  const [requestRemarks, setRequestRemarks] = useState("");
  const [requestFile, setRequestFile] = useState(null);
  const [requestFileError, setRequestFileError] = useState("");
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [addReqError, setAddReqError] = useState("");
  const [addReqSubmitting, setAddReqSubmitting] = useState(false);

  const refreshProgressData = () => {
    if (!token) return;
    getAllRequirements(token)
      .then((list) => setRequirements(list))
      .catch(() => {});
    if (currentRole === "COPC Coordinator") {
      getCoordinatorDashboard(token)
        .then((dash) => setCoordinatorDashboard(dash))
        .catch(() => {});
    } else {
      getProgramHeadDashboard(token)
        .then((dash) => setProgramHeadDashboard(dash))
        .catch(() => {});
    }
  };

  const done = (message, next) => {
    setModal(null);
    setSuccessModal({ title: "Saved Successfully", message });
    if (next) {
      setPage(next);
    }
    setTimeout(() => setSuccessModal(null), 1500);
  };

  const markAll = async () => {
    setNotices((items) => items.map((n) => ({ ...n, read: true })));
    if (token) {
      markAllNotificationsRead(token).catch(() => {});
    }
  };

  const openNotice = async (notice) => {
    setNotices((items) =>
      items.map((n) => (n.id === notice.id ? { ...n, read: true } : n))
    );
    if (token && notice.id) {
      markNotificationRead(notice.id, token).catch(() => {});
    }
    setNotify(false);
    if (notice.target) setPage(notice.target);
  };

  if (!logged) {
    return (
      <Login
        onLogin={(authData) => {
          login(authData);
          const role = typeof authData === "object" ? authData.role : authData;
          if (
            role === "Dean" ||
            role === "Faculty" ||
            role === "Office Representative"
          ) {
            setPage("documents");
          } else {
            setPage("dashboard");
          }
        }}
      />
    );
  }

  const allRequirements = [...requirements, ...addedRequirements];
  const currentRequirementName = allRequirements[selectedRequirement]?.name || "";

  return (
    <div className={`app hamburger-layout ${sidebarOpen ? "sidebar-is-open" : ""}`}>
      <Header
        role={currentRole}
        user={user}
        onLogout={() => {
          setSidebarOpen(false);
          logout();
          setPage("dashboard");
        }}
      />

      <Sidebar
        role={currentRole}
        page={page}
        setPage={setPage}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="content">
        <div className="page-view" key={page}>
          {page === "dashboard" &&
            (currentRole === "COPC Coordinator" ? (
              <CoordinatorDashboard setPage={setPage} data={coordinatorDashboard} />
            ) : (
              <UserDashboard
                role={currentRole}
                setPage={setPage}
                openNewRequest={() => setModal("programHeadNewRequest")}
                documents={documents}
                activities={programHeadDashboard.recentActivities || []}
                documentUpdates={programHeadDashboard.documentUpdates || []}
              />
            ))}

          {page === "programs" && (
            <Programs
              programs={programs}
              requirements={requirements}
              token={token}
              onAddProgram={(created) => {
                setPrograms((prev) => [...prev, created]);
                done(`Program "${created.program_name}" added successfully.`);
              }}
              onSelectProgram={(program) => {
                setSelectedProgram(String(program.program_id));
                setPage("requirements");
              }}
            />
          )}

          {page === "requirements" && (
            <Requirements
              requirements={requirements}
              programs={programs}
              selectedProgram={selectedProgram}
              onSelectProgram={setSelectedProgram}
              addedRequirements={addedRequirements}
              openAdd={() => setModal("addRequirement")}
              openRequirement={(index) => {
                setSelectedRequirement(index);
                setPage("requirementDetail");
              }}
            />
          )}

          {page === "requirementDetail" && (
            <RequirementDetails
              index={selectedRequirement}
              setPage={setPage}
              openRequest={(targetRecord) => {
                setRequestTargetRecord(targetRecord || null);
                setRequestRequirement(currentRequirementName);
                if (targetRecord?.assigned && targetRecord.assigned !== "—") {
                  const cleanName = targetRecord.assigned.split(/\s+[—–-]\s+/)[0].trim();
                  const matchedUser = users.find(
                    (u) => u.name.toLowerCase() === cleanName.toLowerCase()
                  );
                  if (matchedUser) {
                    setRequestRecipient(
                      currentRole === "COPC Coordinator" && matchedUser.role === "Dean"
                        ? ""
                        : `${matchedUser.name} — ${matchedUser.role}`
                    );
                  } else if (
                    currentRole === "COPC Coordinator" &&
                    targetRecord.role === "Dean"
                  ) {
                    setRequestRecipient("");
                  } else {
                    const roleSuffix = targetRecord.role ? ` — ${targetRecord.role}` : "";
                    setRequestRecipient(`${cleanName}${roleSuffix}`);
                  }
                }
                setModal("request");
              }}
              openAddRecord={() => setModal("addRecord")}
              openRecord={(record) => {
                setSelectedRecord(record);
                setPage("recordDetail");
              }}
              requirements={requirements}
              documents={documents}
              addedRecords={addedRecords}
              addedRequirements={addedRequirements}
              recordOverrides={recordOverrides}
              token={token}
            />
          )}

          {page === "recordDetail" && (
            <RecordDetails
              setPage={setPage}
              record={selectedRecord}
              documents={documents}
              parentRequirement={currentRequirementName}
              token={token}
              onUpdateRecord={async (updated) => {
                const docId = updated.id || selectedRecord?.documentId;
                if (token && docId && updated.status) {
                  try {
                    await updateDocumentStatus(
                      docId,
                      {
                        decision: updated.status,
                        comments: updated.remark || updated.remarks || "",
                      },
                      token
                    );
                    getAllDocuments(token)
                      .then((fresh) => setDocuments(fresh))
                      .catch(() => {});
                    refreshProgressData();
                  } catch (err) {
                    const msg = err.message || "Failed to update record status.";
                    setToast(msg);
                    setTimeout(() => setToast(""), 3500);
                    return { ok: false, error: msg };
                  }
                }
                if (selectedRecord) {
                  setSelectedRecord((prev) => ({ ...prev, ...updated }));
                }
                setRecordOverrides((prev) => ({
                  ...prev,
                  [selectedRecord?.id || selectedRecord?.name]: updated.status,
                }));
                return { ok: true };
              }}
            />
          )}

          {page === "requests" && (
            <Requests
              setPage={setPage}
              requests={requests}
              facultyRecords={facultyRecords}
              onSelectRequest={(r) => setSelectedRequest(r)}
              openNewRequest={() => setModal("programHeadNewRequest")}
              onAddFaculty={(newFac) => {
                setFacultyRecords((prev) => [...prev, newFac]);
                setToast(`Added ${newFac.name} to faculty records.`);
                setTimeout(() => setToast(""), 3000);
              }}
              onUpdateRequest={async (updatedReq) => {
                if (token && updatedReq.attachment) {
                  try {
                    const formData = new FormData();
                    formData.append("file", updatedReq.attachment);
                    if (updatedReq.recordId) {
                      formData.append("record_id", updatedReq.recordId);
                    }
                    formData.append(
                      "document_name",
                      updatedReq.documentName || updatedReq.name || updatedReq.attachment.name
                    );
                    formData.append(
                      "requirement",
                      updatedReq.requirement || "Other Requirements"
                    );
                    formData.append(
                      "program",
                      updatedReq.program || user?.program || "Bachelor of Science in Information Technology"
                    );
                    formData.append("notes", updatedReq.instructions || "");
                    const uploaded = await uploadDocument(formData, token);
                    setDocuments((prev) => [
                      uploaded,
                      ...prev.filter(
                        (d) =>
                          d.id !== uploaded.id &&
                          (!uploaded.recordId || d.recordId !== uploaded.recordId)
                      ),
                    ]);
                    getAllDocuments(token)
                      .then((fresh) => setDocuments(fresh))
                      .catch(() => {});
                    refreshProgressData();
                  } catch (err) {
                    const msg = err.message || "Failed to upload requested document.";
                    setToast(msg);
                    setTimeout(() => setToast(""), 3500);
                    return { ok: false, error: msg };
                  }
                }
                if (token && updatedReq.id) {
                  try {
                    await submitRequestDocument(updatedReq.id, null, token);
                  } catch (err) {
                    const msg = err.response?.data?.error || err.message || "Failed to submit document request.";
                    if (!updatedReq.attachment) {
                      setToast(msg);
                      setTimeout(() => setToast(""), 3500);
                      return { ok: false, error: msg };
                    }
                    console.warn("Could not update request status:", msg);
                  }
                }

                const uId = Array.isArray(updatedReq)
                  ? updatedReq[0]
                  : updatedReq.id || updatedReq.documentName || updatedReq.name;
                setRequests((prev) =>
                  prev.map((r) => {
                    const rId = Array.isArray(r) ? r[0] : r.id || r.documentName || r.name;
                    if (rId === uId) {
                      if (Array.isArray(r)) {
                        const next = [...r];
                        next[4] = "Submitted";
                        return next;
                      }
                      return { ...r, status: "Submitted" };
                    }
                    return r;
                  })
                );
                return { ok: true };
              }}
              setToast={setToast}
              onAddRequest={(newReqData) => {
                const uploaderFac = facultyRecords.find(
                  (f) =>
                    f.name.toLowerCase() === newReqData.uploader.toLowerCase()
                );
                const role = uploaderFac?.position || "Faculty";
                const newEntry = [
                  newReqData.documentName,
                  newReqData.uploader,
                  role,
                  new Date().toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }),
                  "Requested",
                  "Just now",
                  newReqData.details,
                ];
                newEntry.documentName = newReqData.documentName;
                newEntry.uploader = newReqData.uploader;
                newEntry.details = newReqData.details;

                setRequests((prev) => [newEntry, ...prev]);
                done(
                  `Document request for "${newReqData.documentName}" sent to ${newReqData.uploader}.`,
                  "requests"
                );
              }}
            />
          )}
          {page === "requestDetail" && (
            <RequestDetail setPage={setPage} request={selectedRequest} />
          )}

          {page === "documents" && (
            <Documents
              documents={documents}
              requests={requests}
              notices={notices}
              currentUser={user}
              users={users}
              facultyRecords={facultyRecords}
              userRole={currentRole}
              userProgram={user?.program || "Information Technology"}
              openSendFile={() => {
                setSendFileRole(currentRole);
                setModal("sendFile");
              }}
              openDocument={(index, docObj) => {
                setSelectedDocument(index);
                setSelectedDocObj(docObj);
                setPage("documentDetail");
              }}
              onRequest={currentRole === "Program Head" || currentRole === "Dean" ? async (newReqData) => {
                const docName = newReqData.documentName.replace(/\.pdf$/i, "").trim();
                const reqProgram = user?.program || "Bachelor of Science in Information Technology";
                if (token) {
                  try {
                    const createdReq = await createDocumentRequest(
                      {
                        documentName: docName,
                        uploader: newReqData.uploader,
                        assigned_to: newReqData.assigned_to || null,
                        details:
                          newReqData.details ||
                          newReqData.instructions ||
                          `Requested for ${newReqData.date || "upcoming submission"}`,
                        requirement_id: newReqData.requirement_id || null,
                        record_id: newReqData.record_id || null,
                      },
                      token
                    );
                    setRequests((prev) => [
                      {
                        ...createdReq,
                        requestedBy: user?.name || currentRole,
                        requestedByRole: currentRole,
                        program: reqProgram,
                      },
                      ...prev,
                    ]);
                    done(`Document request for "${docName}" created.`);
                    return { ok: true };
                  } catch (err) {
                    const msg = err.message || "Failed to create document request.";
                    setToast(msg);
                    setTimeout(() => setToast(""), 3500);
                    return { ok: false, error: msg };
                  }
                }
                const newDoc = {
                  id: Date.now(),
                  name: docName,
                  uploader: newReqData.uploader,
                  role: "Faculty",
                  requestedBy: user?.name || "Program Head",
                  requestedByRole: "Program Head",
                  date: newReqData.date || "November 13, 2026",
                  status: "Requested",
                  program: reqProgram,
                };

                setDocuments((prev) => [newDoc, ...prev]);
                done(`Document request for "${docName}" created.`);
                return { ok: true };
              } : undefined}
              onUpdateDocument={async (updatedDoc) => {
                let uploadedDoc = null;
                if (token && updatedDoc.file) {
                  try {
                    const formData = new FormData();
                    formData.append("file", updatedDoc.file);
                    if (updatedDoc.recordId) {
                      formData.append("record_id", updatedDoc.recordId);
                    }
                    formData.append(
                      "document_name",
                      (updatedDoc.record || updatedDoc.documentName || updatedDoc.name || updatedDoc.file.name).replace(/\.pdf$/i, "")
                    );
                    formData.append(
                      "requirement",
                      updatedDoc.requirement || "Other Requirements"
                    );
                    formData.append(
                      "program",
                      updatedDoc.program || user?.program || "Bachelor of Science in Information Technology"
                    );
                    formData.append("notes", updatedDoc.remarks || "");
                    uploadedDoc = await uploadDocument(formData, token);
                    if (updatedDoc.requestId) {
                      await submitRequestDocument(updatedDoc.requestId, null, token).catch(() => {});
                    }
                    getAllDocuments(token)
                      .then((fresh) => setDocuments(fresh))
                      .catch(() => {});
                    getMyRequests(token)
                      .then((fresh) => setRequests(fresh))
                      .catch(() => {});
                    refreshProgressData();
                  } catch (err) {
                    const msg = err.message || "Failed to upload document.";
                    setToast(msg);
                    setTimeout(() => setToast(""), 3500);
                    return { ok: false, error: msg };
                  }
                } else if (token && updatedDoc.requestId) {
                  try {
                    await submitRequestDocument(updatedDoc.requestId, null, token);
                    getMyRequests(token)
                      .then((fresh) => setRequests(fresh))
                      .catch(() => {});
                    refreshProgressData();
                  } catch (err) {
                    const msg = err.response?.data?.error || err.message || "Failed to submit document request.";
                    setToast(msg);
                    setTimeout(() => setToast(""), 3500);
                    return { ok: false, error: msg };
                  }
                }
                const stableRecordTitle = updatedDoc.record || updatedDoc.documentName || updatedDoc.name;
                const mergedDoc = uploadedDoc
                  ? {
                      ...updatedDoc,
                      ...uploadedDoc,
                      record: stableRecordTitle || uploadedDoc.record,
                      documentName: stableRecordTitle || uploadedDoc.documentName,
                      requestId: updatedDoc.requestId,
                    }
                  : updatedDoc;
                setDocuments((prev) => {
                  const exists = prev.some(
                    (d) =>
                      (mergedDoc.id && d.id === mergedDoc.id) ||
                      (updatedDoc.id && d.id === updatedDoc.id) ||
                      (mergedDoc.recordId && d.recordId === mergedDoc.recordId) ||
                      d.name === mergedDoc.name
                  );
                  if (exists) {
                    return prev.map((d) =>
                      (mergedDoc.id && d.id === mergedDoc.id) ||
                      (updatedDoc.id && d.id === updatedDoc.id) ||
                      (mergedDoc.recordId && d.recordId === mergedDoc.recordId) ||
                      d.name === mergedDoc.name
                        ? { ...d, ...mergedDoc }
                        : d
                    );
                  }
                  return [mergedDoc, ...prev];
                });
                setRequests((prev) =>
                  prev.map((r) =>
                    (updatedDoc.requestId && (r.id === updatedDoc.requestId || r.request_id === updatedDoc.requestId)) ||
                    (r.documentName || r.name) === updatedDoc.name
                      ? { ...r, status: "Submitted" }
                      : r
                  )
                );
                done(`Document "${(stableRecordTitle || "file").replace(/\.pdf$/i, "")}" submitted successfully.`);
                return { ok: true };
              }}
            />
          )}

          {page === "facultyRecords" && (
            <FacultyRecords
              facultyRecords={facultyRecords}
              token={token}
              onAddFaculty={(newFac) => {
                setFacultyRecords((prev) => [newFac, ...prev]);
                if (token) {
                  getAllUsers(token).then((list) => setUsers(list)).catch(() => {});
                }
              }}
              onUpdateFaculty={(updatedFac) =>
                setFacultyRecords((prev) =>
                  prev.map((f) => (f.id === updatedFac.id ? updatedFac : f))
                )
              }
              onDeleteFaculty={(deletedId) => {
                setFacultyRecords((prev) =>
                  prev.filter((f) => (f.id || f.user_id) !== deletedId)
                );
                if (token) {
                  getAllUsers(token).then((list) => setUsers(list)).catch(() => {});
                }
              }}
              onShowCredentials={(creds) => setRepCredentialsModal(creds)}
              onNotify={(msg) => {
                setToast(msg);
                setTimeout(() => setToast(""), 3000);
              }}
            />
          )}

          {page === "representatives" && (
            <Representatives
              addedRepresentatives={addedRepresentatives}
              openAddRepresentative={() => setModal("addRepresentative")}
            />
          )}

          {page === "documentDetail" && (
            <DocumentDetails
              index={selectedDocument}
              document={selectedDocObj}
              documents={documents}
              userRole={currentRole}
              token={token}
              setPage={setPage}
              source={
                currentRole === "Program Head" || currentRole === "Dean"
                  ? "programDocuments"
                  : "documents"
              }
              onUpdateDocumentStatus={async (updatedDoc) => {
                const targetDoc =
                  selectedDocObj ||
                  documents.find(
                    (d) => d.id === updatedDoc.id || d.name === updatedDoc.name
                  );
                const docId = updatedDoc.id || targetDoc?.id;
                if (token && docId && updatedDoc.status) {
                  try {
                    await updateDocumentStatus(
                      docId,
                      {
                        decision: updatedDoc.status,
                        comments: updatedDoc.remark || updatedDoc.remarks || "",
                      },
                      token
                    );
                    refreshProgressData();
                  } catch (err) {
                    const msg = err.message || "Failed to update document status.";
                    setToast(msg);
                    setTimeout(() => setToast(""), 3500);
                    return { ok: false, error: msg };
                  }
                }
                setDocuments((prevDocs) =>
                  prevDocs.map((d) =>
                    d.name === updatedDoc.name || (docId && d.id === docId)
                      ? { ...d, ...updatedDoc }
                      : d
                  )
                );
                if (selectedDocObj) {
                  setSelectedDocObj((prev) => ({ ...prev, ...updatedDoc }));
                }
                return { ok: true };
              }}
              onResubmitFile={async (docObj, file) => {
                if (!token) return { ok: false, error: "You must be signed in to upload." };
                try {
                  const formData = new FormData();
                  formData.append("file", file);
                  if (docObj.recordId) formData.append("record_id", docObj.recordId);
                  formData.append("document_name", docObj.record || docObj.name);
                  formData.append("requirement", docObj.requirement || "Other Requirements");
                  formData.append(
                    "program",
                    docObj.program || user?.program || "Bachelor of Science in Information Technology"
                  );
                  const uploaded = await uploadDocument(formData, token);
                  const stableTitle = docObj.record || docObj.documentName || docObj.name;
                  const freshDocs = await getAllDocuments(token).catch(() => null);
                  if (freshDocs) {
                    setDocuments(freshDocs);
                  } else {
                    setDocuments((prev) => [
                      {
                        ...uploaded,
                        record: uploaded.record && uploaded.record !== uploaded.fileName ? uploaded.record : stableTitle,
                        documentName: stableTitle || uploaded.documentName,
                      },
                      ...prev.filter(
                        (d) =>
                          d.id !== uploaded.id &&
                          (!uploaded.recordId || d.recordId !== uploaded.recordId)
                      ),
                    ]);
                  }
                  setRequests((prev) =>
                    prev.map((r) =>
                      (docObj.requestId && (r.id === docObj.requestId || r.request_id === docObj.requestId)) ||
                      (docObj.recordId && r.recordId === docObj.recordId) ||
                      (r.documentName || r.name) === stableTitle
                        ? { ...r, status: "Submitted" }
                        : r
                    )
                  );
                  setSelectedDocObj((prev) => ({
                    ...prev,
                    ...uploaded,
                    record: uploaded.record && uploaded.record !== uploaded.fileName ? uploaded.record : stableTitle,
                    documentName: stableTitle || uploaded.documentName,
                    status: "For Review",
                  }));
                  refreshProgressData();
                  done(`Revised file "${file.name}" submitted successfully.`);
                  return { ok: true };
                } catch (err) {
                  const msg = err.message || "Failed to upload revised file.";
                  setToast(msg);
                  setTimeout(() => setToast(""), 3500);
                  return { ok: false, error: msg };
                }
              }}
            />
          )}

          {page === "review" && (
            <Review
              setPage={setPage}
              openRevision={() => setModal("revision")}
              openApprove={() => setModal("approve")}
            />
          )}

          {page === "reports" && (
            <Reports requirements={requirements} documents={documents} />
          )}
          {page === "settings" && (
            <Settings
              role={currentRole}
              user={user}
              token={token}
              onUpdateUser={updateUser}
              onSaveToast={done}
            />
          )}

          {page === "notifications" && (
            <NotificationsPage
              notices={notices}
              markAll={markAll}
              openNotice={openNotice}
            />
          )}
        </div>
      </main>

      {toast && (() => {
        const isErrorToast =
          /(failed|error|unable|invalid|unsupported|too large|please\s|missing|cannot|denied|select\s)/i.test(
            toast
          );
        return (
          <div className={`toast${isErrorToast ? " toast-error" : ""}`}>
            <i>{isErrorToast ? "!" : "✓"}</i>
            <div>
              <b>{isErrorToast ? "Error" : "Notice"}</b>
              <span>{toast}</span>
            </div>
          </div>
        );
      })()}

      {successModal && (
        <Modal
          title={successModal.title || "Saved Successfully"}
          onClose={() => setSuccessModal(null)}
          showClose={false}
          footer={null}
        >
          <div style={{ textAlign: "center", padding: "12px 8px 20px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "50%",
                background: "#dcfce7",
                color: "#15803d",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 700,
                marginBottom: "12px",
              }}
            >
              ✓
            </div>
            <p style={{ margin: 0, fontSize: "15px", color: "#334155" }}>
              {successModal.message}
            </p>
          </div>
        </Modal>
      )}

      {repCredentialsModal && (
        <Modal
          title={`${repCredentialsModal.role || "User"} Account Created`}
          subtitle="The account has been saved to the database."
          onClose={() => setRepCredentialsModal(null)}
          action={() => setRepCredentialsModal(null)}
          actionLabel="Done"
        >
          <div className="approve-summary" style={{ marginBottom: "12px" }}>
            <div>
              <span>Name</span>
              <b>{repCredentialsModal.name}</b>
            </div>
            <div>
              <span>Role</span>
              <b>{repCredentialsModal.role}</b>
            </div>
            <div>
              <span>Email / Username</span>
              <b>{repCredentialsModal.email}</b>
            </div>
            <div>
              <span>Default Password</span>
              <b>{repCredentialsModal.password}</b>
            </div>
          </div>
          <p className="confirmation-note">
            Share these login credentials with the representative. They can sign in under the{" "}
            <b>{repCredentialsModal.role}</b> role and change their password in Account Settings.
          </p>
        </Modal>
      )}

      {modal === "request" && (
        <Modal
          title="Send Document Request"
          onClose={() => {
            setRequestFile(null);
            setRequestFileError("");
            setModal(null);
          }}
          actionDisabled={Boolean(requestFileError) || requestSubmitting}
          action={async () => {
            if (requestSubmitting || requestFileError) return;
            if (requestFile) {
              const validation = validateDocumentFile(requestFile);
              if (!validation.valid) {
                setRequestFileError(validation.error);
                setToast(validation.error);
                setTimeout(() => setToast(""), 3500);
                return;
              }
            }
            const recipientName = (requestRecipient || "").split(/\s+[—–-]\s+/)[0].trim();
            if (!recipientName) {
              const msg = "Please select a recipient personnel.";
              setRequestFileError(msg);
              setToast(msg);
              setTimeout(() => setToast(""), 3000);
              return;
            }
            const matchedRecipientUser = users.find(
              (u) => `${u.name} — ${u.role}` === requestRecipient || (u.name && u.name.toLowerCase() === recipientName.toLowerCase())
            );
            const parentReq = allRequirements[selectedRequirement];
            setRequestFileError("");
            setRequestSubmitting(true);
            try {
              if (token) {
                const createdReq = await createDocumentRequest(
                  {
                    documentName: requestTargetRecord?.name || requestRequirement,
                    uploader: recipientName,
                    assigned_to: matchedRecipientUser?.user_id || null,
                    details:
                      requestRemarks.trim() ||
                      `Please upload ${requestTargetRecord?.name || requestRequirement}.`,
                    requirement_id: parentReq?.id || null,
                    record_id: requestTargetRecord?.id || null,
                  },
                  token
                );
                setRequests((prev) => [createdReq, ...prev]);
              }
            } catch (err) {
              const msg = err.message || "Failed to send document request.";
              setRequestFileError(msg);
              setToast(msg);
              setTimeout(() => setToast(""), 3500);
              setRequestSubmitting(false);
              return;
            } finally {
              setRequestSubmitting(false);
            }
            if (requestTargetRecord) {
              setRecordOverrides((prev) => ({
                ...prev,
                [requestTargetRecord.name]: {
                  status: "Requested",
                  updated: "Just now",
                },
              }));
              setAddedRecords((prev) =>
                prev.map((rec) =>
                  rec.name === requestTargetRecord.name
                    ? { ...rec, status: "Requested", updated: "Just now" }
                    : rec
                )
              );
            }
            const isOfficeRepRecipient =
              (requestRecipient || "").toLowerCase().includes("office representative") ||
              requestTargetRecord?.role?.toLowerCase().includes("office representative") ||
              matchedRecipientUser?.role === "Office Representative";
            const newDoc = {
              id: Date.now(),
              name: requestTargetRecord?.name || requestRequirement,
              uploader: recipientName,
              role: isOfficeRepRecipient ? "Office Representative" : "Program Head",
              requestedBy: user?.name || "COPC Coordinator",
              requestedByRole: "COPC Coordinator",
              date: new Date().toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
              status: "Requested",
              program: user?.program || "Information Technology",
              requirement: currentRequirementName,
            };
            setDocuments((prev) => [newDoc, ...prev]);
            setRequestRemarks("");
            setRequestFile(null);
            setRequestFileError("");
            done(
              `Document request sent successfully — ${requestTargetRecord?.name || requestRequirement} was requested from ${recipientName || "personnel"}.`
            );
          }}
          actionLabel={requestSubmitting ? "Sending..." : "Send Request"}
        >
          <div className="modal-summary request-form">
            {requestFileError && (
              <div className="ph-modal-error" style={{ marginBottom: "8px" }}>
                {requestFileError}
              </div>
            )}
            <label>
              Requirement
              <div className="request-input readonly">
                <UiIcon name="checklist" />
                <input
                  type="text"
                  readOnly
                  value={requestRequirement || currentRequirementName || "Requirement"}
                  className="readonly-tinted"
                />
              </div>
            </label>

            <label>
              Required Record
              <div className="request-input readonly">
                <UiIcon name="file" />
                <input
                  type="text"
                  readOnly
                  value={requestTargetRecord?.name || ""}
                  placeholder="Required Record"
                  className="readonly-tinted"
                />
              </div>
            </label>

            <label>
              Request From
              <div className="request-person-input">
                <i>
                  {requestRecipient.split(" ")[0]?.[0]}
                  {requestRecipient.split(" ")[1]?.[0]}
                </i>
                <select
                  value={requestRecipient}
                  onChange={(e) => setRequestRecipient(e.target.value)}
                >
                  <option value="">Select personnel...</option>
                  {requestRecipient &&
                    !users
                      .filter(
                        (u) =>
                          u.account_status !== "Inactive" &&
                          (currentRole !== "COPC Coordinator" ||
                            u.role === "Program Head" ||
                            u.role === "Office Representative")
                      )
                      .some(
                        (u) => `${u.name} — ${u.role}` === requestRecipient
                      ) &&
                    !(currentRole === "COPC Coordinator" && requestRecipient.includes("Dean")) && (
                      <option value={requestRecipient}>
                        {requestRecipient}
                      </option>
                    )}
                  {users
                    .filter(
                      (u) =>
                        u.account_status !== "Inactive" &&
                        (currentRole !== "COPC Coordinator" ||
                          u.role === "Program Head" ||
                          u.role === "Office Representative")
                    )
                    .map((u) => {
                      const label = `${u.name} — ${u.role}`;
                      return (
                        <option key={u.user_id || u.email} value={label}>
                          {label}
                        </option>
                      );
                    })}
                </select>
              </div>
            </label>

            <label>
              Remarks / Instructions
              <div className="remarks-field">
                <textarea
                  maxLength={500}
                  value={requestRemarks}
                  onChange={(e) => setRequestRemarks(e.target.value)}
                />
                <span>{requestRemarks.length} / 500</span>
              </div>
            </label>

            <label>
              Attachments (Optional)
              {requestFile ? (
                <span className="uploaded-file">
                  <i>
                    <UiIcon name="file" />
                  </i>
                  <span>
                    <b>{requestFile.name}</b>
                    <small>
                      {(requestFile.size / 1024 / 1024).toFixed(1)} MB
                    </small>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestFile(null);
                      setRequestFileError("");
                    }}
                  >
                    Remove ×
                  </button>
                </span>
              ) : (
                <span className="upload-drop">
                  <UiIcon name="upload" />
                  <span>
                    <b>Click to upload</b> or drag and drop
                    <small>PDF, DOC, DOCX, JPG, PNG • Max 15MB</small>
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const validation = validateDocumentFile(file);
                      if (!validation.valid) {
                        setRequestFile(null);
                        setRequestFileError(validation.error);
                        e.target.value = "";
                        setToast(validation.error);
                        setTimeout(() => setToast(""), 3500);
                        return;
                      }
                      setRequestFileError("");
                      setRequestFile(file);
                    }}
                  />
                </span>
              )}
            </label>
          </div>
        </Modal>
      )}

      {modal === "addRequirement" && (
        <Modal
          title="COPC Requirement"
          className="add-requirement-modal"
          onClose={() => {
            setAddReqError("");
            setModal(null);
          }}
          actionDisabled={addReqSubmitting}
          action={async () => {
            if (addReqSubmitting) return;
            if (newReq.name.trim()) {
              const isOther =
                newReq.category === "Other" || newReq.category === "Others";
              const finalCategory = isOther
                ? (newReq.customCategory || "").trim()
                : newReq.category;

              if (isOther && !finalCategory) {
                const msg = "Please specify a custom category.";
                setAddReqError(msg);
                setToast(msg);
                setTimeout(() => setToast(""), 3000);
                return;
              }

              const reqPayload = {
                ...newReq,
                category: finalCategory,
                programId:
                  selectedProgram !== "All"
                    ? Number(selectedProgram)
                    : programs[0]?.program_id || null,
              };
              setAddReqError("");
              setAddReqSubmitting(true);
              try {
                const created = token
                  ? await addRequirement(reqPayload, token)
                  : reqPayload;
                if (token) {
                  setRequirements((x) => [...x, created]);
                  getAllRequirements(token)
                    .then((fresh) => setRequirements(fresh))
                    .catch(() => {});
                  getCoordinatorDashboard(token)
                    .then((dash) => setCoordinatorDashboard(dash))
                    .catch(() => {});
                } else {
                  setAddedRequirements((x) => [...x, created]);
                }
                setCoordinatorDashboard((prev) => ({
                  ...prev,
                  progress: {
                    ...prev.progress,
                    totalRequirements: (prev.progress?.totalRequirements || 0) + 1,
                  },
                  recentActivities: [
                    {
                      name: user?.name && user.name !== "Account" ? user.name : currentRole,
                      action: "added a COPC requirement",
                      meta: `${finalCategory} • ${newReq.name.trim()}`,
                      time: new Date().toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      }),
                      tone: "request",
                    },
                    ...(prev.recentActivities || []),
                  ].slice(0, 8),
                }));
                done(`${newReq.name} was created successfully.`, "requirements");
                setNewReq({
                  name: "",
                  category: "Faculty",
                  customCategory: "",
                  description: "",
                  responsible: "Program Head",
                  year: "2026–2027",
                });
              } catch (err) {
                const msg = err.message || "Failed to create requirement.";
                setAddReqError(msg);
                setToast(msg);
                setTimeout(() => setToast(""), 3500);
              } finally {
                setAddReqSubmitting(false);
              }
            } else {
              setAddReqError("Requirement name is required.");
            }
          }}
          actionLabel={addReqSubmitting ? "Saving..." : "Save"}
          showClose={false}
        >
          <div className="form-grid modal-form">
            {addReqError && (
              <div className="ph-modal-error full" style={{ marginBottom: "8px" }}>
                {addReqError}
              </div>
            )}
            <label>
              Requirement Name *
              <input
                value={newReq.name}
                onChange={(e) => setNewReq({ ...newReq, name: e.target.value })}
              />
            </label>
            <label>
              Category *
              <select
                value={newReq.category}
                onChange={(e) =>
                  setNewReq({
                    ...newReq,
                    category: e.target.value,
                    customCategory:
                      e.target.value === "Other" || e.target.value === "Others"
                        ? newReq.customCategory
                        : "",
                  })
                }
              >
                {categoryOptions.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {(newReq.category === "Other" || newReq.category === "Others") && (
              <label className="full">
                Specify Category *
                <input
                  value={newReq.customCategory}
                  placeholder="Enter custom category"
                  onChange={(e) =>
                    setNewReq({ ...newReq, customCategory: e.target.value })
                  }
                />
              </label>
            )}
            <label className="full">
              Description *
              <textarea
                value={newReq.description}
                onChange={(e) =>
                  setNewReq({ ...newReq, description: e.target.value })
                }
              />
            </label>
          </div>
        </Modal>
      )}

      {modal === "addRecord" && (
        <Modal
          title="Required Record"
          className="required-record-modal"
          onClose={() => setModal(null)}
          showClose={false}
          action={async () => {
            if (newRecord.name.trim()) {
              const parentReq = allRequirements[selectedRequirement];
              const fallbackUser = users.find(
                (u) =>
                  u.account_status !== "Inactive" &&
                  (currentRole !== "COPC Coordinator" ||
                    u.role === "Program Head" ||
                    u.role === "Office Representative")
              );
              const recordPayload = {
                ...newRecord,
                requirementId: parentReq?.id || null,
                name: newRecord.name.trim(),
                responsible:
                  newRecord.responsible ||
                  (fallbackUser
                    ? `${fallbackUser.name} - ${fallbackUser.role}`
                    : "Unassigned"),
                status: "Pending",
                type: "Required",
              };
              if (token && parentReq?.id) {
                try {
                  const savedRecord = await addRequirementRecord(parentReq.id, recordPayload, token);
                  recordPayload.id = savedRecord?.record_id;
                  setRequirements((prev) =>
                    prev.map((reqItem) =>
                      reqItem.id === parentReq.id
                        ? { ...reqItem, recordCount: (reqItem.recordCount || 0) + 1 }
                        : reqItem
                    )
                  );
                } catch (err) {
                  setToast(err.message || "Failed to add required record.");
                  setTimeout(() => setToast(""), 3000);
                  return;
                }
              }
              setAddedRecords((x) => [...x, recordPayload]);
              done(
                `${newRecord.name.trim()} was added successfully.`,
                "requirementDetail"
              );
              setNewRecord({
                name: "",
                description: "",
                responsible: "",
                type: "Required",
                status: "Pending",
              });
            } else {
              setModal(null);
            }
          }}
          actionLabel="Save"
        >
          <div className="required-record-form">
            <div className="record-form-group">
              <label>Requirement</label>
              <input
                className="record-form-input readonly-tinted"
                value={currentRequirementName || "Requirement"}
                readOnly
              />
            </div>
            <div className="record-form-group">
              <label>Required Record Name</label>
              <input
                className="record-form-input"
                value={newRecord.name}
                onChange={(e) =>
                  setNewRecord({ ...newRecord, name: e.target.value })
                }
                autoFocus
              />
            </div>
            <div className="record-form-group">
              <label>Responsible Personnel</label>
              <div className="record-select-wrapper">
                <select
                  className="record-form-select"
                  value={newRecord.responsible}
                  onChange={(e) =>
                    setNewRecord({ ...newRecord, responsible: e.target.value })
                  }
                >
                  <option value="">Select personnel</option>
                  {users
                    .filter(
                      (u) =>
                        u.account_status !== "Inactive" &&
                        (currentRole !== "COPC Coordinator" ||
                          u.role === "Program Head" ||
                          u.role === "Office Representative")
                    )
                    .map((u) => {
                      const label = `${u.name} - ${u.role}`;
                      return (
                        <option key={u.user_id || u.email} value={label}>
                          {label}
                        </option>
                      );
                    })}
                </select>
                <span className="record-select-arrow" aria-hidden="true">
                  <UiIcon name="chevron-down" />
                </span>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {modal === "revision" && (
        <Modal
          title="Send revision request?"
          onClose={() => setModal(null)}
          action={async () => {
            const targetDoc = selectedDocObj || documents[selectedDocument];
            const remarkText = revisionRemarks || "Please revise and resubmit.";
            if (targetDoc) {
              if (token && targetDoc.id) {
                try {
                  await updateDocumentStatus(
                    targetDoc.id,
                    { decision: "For Revision", comments: remarkText },
                    token
                  );
                  refreshProgressData();
                } catch (err) {
                  setToast(err.message || "Failed to update document status.");
                  setTimeout(() => setToast(""), 3000);
                  return;
                }
              }
              setDocuments((prevDocs) =>
                prevDocs.map((d) =>
                  d.name === targetDoc.name || d.id === targetDoc.id
                    ? {
                        ...d,
                        status: "For Revision",
                        remark: remarkText,
                      }
                    : d
                )
              );
              if (selectedDocObj) {
                setSelectedDocObj((prev) => ({
                  ...prev,
                  status: "For Revision",
                  remark: remarkText,
                }));
              }
            }
            setRevisionRemarks("");
            done(
              `Revision request for "${targetDoc?.name || "document"}" submitted.`,
              "documents"
            );
          }}
          actionLabel="Send revision request"
        >
          <div className="modal-doc">
            <b>Selected requirement</b>
            <span>
              {(selectedDocObj || documents[selectedDocument])?.name || "Document.pdf"} · Submitted by{" "}
              {(selectedDocObj || documents[selectedDocument])?.uploader || "Faculty"}
            </span>
          </div>
          <label>
            Revision remarks *
            <textarea
              value={revisionRemarks}
              onChange={(e) => setRevisionRemarks(e.target.value)}
            />
          </label>
          <div className="warning">
            This records {currentRole} as the revision requester. The person
            who uploads the corrected file will be recorded as “Revised By.”
          </div>
        </Modal>
      )}

      {modal === "approve" && (
        <Modal
          title="Approve document?"
          onClose={() => setModal(null)}
          action={async () => {
            const targetDoc = selectedDocObj || documents[selectedDocument];
            if (targetDoc) {
              if (token && targetDoc.id) {
                try {
                  await updateDocumentStatus(
                    targetDoc.id,
                    { decision: "Approved", comments: approvalRemarks },
                    token
                  );
                  refreshProgressData();
                } catch (err) {
                  setToast(err.message || "Failed to approve document.");
                  setTimeout(() => setToast(""), 3000);
                  return;
                }
              }
              setDocuments((prevDocs) =>
                prevDocs.map((d) =>
                  d.name === targetDoc.name || d.id === targetDoc.id
                    ? { ...d, status: "Approved" }
                    : d
                )
              );
              if (selectedDocObj) {
                setSelectedDocObj((prev) => ({ ...prev, status: "Approved" }));
              }
            }
            setApprovalRemarks("");
            done(
              `Document "${targetDoc?.name || "document"}" approved as an internal COPC requirement.`,
              "documents"
            );
          }}
          actionLabel="Confirm approval"
        >
          <p>
            You are about to approve this document as a completed COPC
            requirement for Bachelor of Science in Information Technology.
          </p>
          <div className="approve-summary">
            {[
              [
                "Requirement",
                (selectedDocObj || documents[selectedDocument])?.requirement ||
                  "Faculty Information",
              ],
              [
                "Document",
                (selectedDocObj || documents[selectedDocument])?.name ||
                  "Document.pdf",
              ],
              [
                "Submitted by",
                (selectedDocObj || documents[selectedDocument])?.uploader ||
                  "Uploader",
              ],
              [
                "Current version",
                (selectedDocObj || documents[selectedDocument])?.version ||
                  "v1",
              ],
            ].map((x) => (
              <div key={x[0]}>
                <span>{x[0]}</span>
                <b>{x[1]}</b>
              </div>
            ))}
          </div>
          <label>
            Approval remarks (optional)
            <textarea
              value={approvalRemarks}
              onChange={(e) => setApprovalRemarks(e.target.value)}
              aria-label="Add an internal approval note"
            />
          </label>
          <div className="warning">
            This is an internal document workflow decision. It indicates that the document has been approved internally.
          </div>
        </Modal>
      )}

      {modal === "sendFile" && (
        <SendFileModal
          defaultRole={sendFileRole}
          defaultUploader={user?.name && user.name !== "Account" ? user.name : ""}
          programs={programs}
          onClose={() => setModal(null)}
          onSendFile={async (newFileData) => {
            if (token && newFileData.file) {
              try {
                const formData = new FormData();
                formData.append("file", newFileData.file);
                formData.append("document_name", newFileData.documentName || newFileData.name);
                formData.append("requirement", newFileData.requirement || "Other Requirements");
                formData.append("program", newFileData.program || "");
                formData.append("notes", newFileData.notes || "");
                const uploaded = await uploadDocument(formData, token);
                const freshDocs = await getAllDocuments(token).catch(() => null);
                if (freshDocs) {
                  setDocuments(freshDocs);
                } else {
                  setDocuments((prev) => [uploaded, ...prev]);
                }
                done(
                  `File "${uploaded.name || newFileData.name}" sent successfully.`,
                  "documents"
                );
                refreshProgressData();
                return { ok: true };
              } catch (err) {
                const msg = err.message || "Failed to upload document.";
                setToast(msg);
                setTimeout(() => setToast(""), 3000);
                return { ok: false, error: msg };
              }
            }

            const newDoc = {
              id: Date.now(),
              name: newFileData.name,
              requirement: newFileData.requirement,
              record: newFileData.record,
              uploader: newFileData.uploader,
              role: newFileData.role,
              date: new Date().toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
              time: new Date().toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
              }),
              version: "v1",
              size: newFileData.size || "1.8 MB",
              program: user?.program || "Information Technology",
              status: "Revision", // Status strictly only approved and revision
              details:
                newFileData.notes ||
                "Sent document for COPC Coordinator review.",
            };

            setDocuments((prev) => [newDoc, ...prev]);
            done(
              `File "${newDoc.name}" sent successfully to the COPC Coordinator.`,
              "documents"
            );
            return { ok: true };
          }}
        />
      )}

      {modal === "addRepresentative" && (
        <Modal
          title="Add Representative"
          showClose={false}
          onClose={() => setModal(null)}
          action={async () => {
            const f = newRep.firstName?.trim() || "";
            const m = newRep.middleName?.trim() || "";
            const l = newRep.lastName?.trim() || "";
            let finalName = "";
            if (f && l) {
              if (m) {
                const initial = m.replace(/\.+$/, "")[0]?.toUpperCase();
                finalName = `${f} ${initial ? `${initial}. ` : ""}${l}`;
              } else {
                finalName = `${f} ${l}`;
              }
            } else {
              finalName = newRep.name?.trim() || [f, m, l].filter(Boolean).join(" ");
            }

            if (finalName) {
              const cleanSlug = (val) =>
                String(val || "")
                  .trim()
                  .toLowerCase()
                  .replace(/[^a-z0-9]/g, "");
              const defaultPassword =
                cleanSlug(f) && cleanSlug(l)
                  ? `${cleanSlug(f)}.${cleanSlug(l)}`
                  : `${cleanSlug(finalName) || "rep"}.user`;

              const repPayload = {
                ...newRep,
                name: finalName,
                firstName: f,
                middleName: m,
                lastName: l,
                email: (newRep.email || `${defaultPassword}@msunaawan.edu.ph`).trim().toLowerCase(),
                password: defaultPassword,
              };
              try {
                const created = token
                  ? await addRepresentative(repPayload, token)
                  : {
                      ...repPayload,
                      role: "Office Representative",
                      credentials: {
                        email: repPayload.email,
                        password: defaultPassword,
                        role: "Office Representative",
                      },
                    };
                setAddedRepresentatives((x) => [created, ...x]);
                if (token) {
                  getAllUsers(token).then((list) => setUsers(list)).catch(() => {});
                }
                setNewRep({
                  name: "",
                  firstName: "",
                  middleName: "",
                  lastName: "",
                  office: "",
                  program: "Information Technology",
                  email: "",
                  contact: "",
                  status: "Active",
                });
                setModal(null);
                setPage("representatives");
                setRepCredentialsModal({
                  name: created.name || finalName,
                  role: created.credentials?.role || "Office Representative",
                  email: created.credentials?.email || created.email || repPayload.email,
                  password: created.credentials?.password || defaultPassword,
                });
              } catch (err) {
                setToast(err.message || "Failed to add representative.");
                setTimeout(() => setToast(""), 3500);
              }
            }
          }}
          actionLabel="Add Representative"
        >
          <div className="form-grid modal-form">
            <div className="rep-name-row full">
              <label>
                First Name *
                <input
                  value={newRep.firstName}
                  onChange={(e) =>
                    setNewRep({ ...newRep, firstName: e.target.value })
                  }
                  placeholder="e.g. Juan"
                />
              </label>
              <label>
                Middle Name
                <input
                  value={newRep.middleName}
                  onChange={(e) =>
                    setNewRep({ ...newRep, middleName: e.target.value })
                  }
                  placeholder="e.g. Cruz"
                />
              </label>
              <label>
                Last Name *
                <input
                  value={newRep.lastName}
                  onChange={(e) =>
                    setNewRep({ ...newRep, lastName: e.target.value })
                  }
                  placeholder="e.g. Dela Cruz"
                />
              </label>
            </div>
            <label>
              Office Name *
              <input
                value={newRep.office}
                onChange={(e) =>
                  setNewRep({ ...newRep, office: e.target.value })
                }
              />
            </label>
            <label>
              Program
              <input
                value={newRep.program}
                onChange={(e) =>
                  setNewRep({ ...newRep, program: e.target.value })
                }
              />
            </label>
            <label>
              Email *
              <input
                type="email"
                value={newRep.email}
                onChange={(e) =>
                  setNewRep({ ...newRep, email: e.target.value })
                }
              />
            </label>
            <label>
              Contact Number
              <input
                value={newRep.contact}
                onChange={(e) =>
                  setNewRep({ ...newRep, contact: e.target.value })
                }
              />
            </label>
          </div>
        </Modal>
      )}

      {modal === "programHeadNewRequest" && (
        <NewRequestModal
          onClose={() => setModal(null)}
          facultyRecords={facultyRecords}
          users={users}
          onAddFaculty={async (newFac) => {
            try {
              const created = token
                ? await addFacultyRecord(newFac, token)
                : newFac;
              setFacultyRecords((prev) => [created, ...prev]);
              setToast(`Added ${created.name} to faculty records.`);
              setTimeout(() => setToast(""), 3000);
            } catch (err) {
              setToast(err.message || "Failed to add faculty record.");
              setTimeout(() => setToast(""), 3000);
            }
          }}
          onSubmit={async (newReqData) => {
            try {
              if (token) {
                const created = await createDocumentRequest(newReqData, token);
                setRequests((prev) => [created, ...prev]);
              } else {
                const uploaderFac = facultyRecords.find(
                  (f) =>
                    f.name.toLowerCase() === newReqData.uploader.toLowerCase()
                );
                const role = uploaderFac?.position || "Faculty";
                const newEntry = [
                  newReqData.documentName,
                  newReqData.uploader,
                  role,
                  new Date().toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }),
                  "Requested",
                  "Just now",
                  newReqData.details,
                ];
                newEntry.documentName = newReqData.documentName;
                newEntry.uploader = newReqData.uploader;
                newEntry.details = newReqData.details;
                setRequests((prev) => [newEntry, ...prev]);
              }
              const uploaderFac = facultyRecords.find(
                (f) =>
                  f.name.toLowerCase() === newReqData.uploader.toLowerCase()
              );
              const role = uploaderFac?.position || "Faculty";
              const newDoc = {
                id: Date.now(),
                name: newReqData.documentName,
                uploader: newReqData.uploader,
                role: role,
                requestedBy: user?.name || "Program Head",
                requestedByRole: "Program Head",
                date: new Date().toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                }),
                status: "Requested",
                program: user?.program || "Information Technology",
              };
              setDocuments((prev) => [newDoc, ...prev]);
              done(
                `Document request for "${newReqData.documentName}" sent to ${newReqData.uploader}.`,
                "requests"
              );
            } catch (err) {
              setToast(err.message || "Failed to send document request.");
              setTimeout(() => setToast(""), 3000);
            }
          }}
        />
      )}
    </div>
  );
}

export default App;
