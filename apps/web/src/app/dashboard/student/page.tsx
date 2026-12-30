"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AttendanceRecordDTO,
  CLASS_LEVELS,
  ComplaintDTO,
  ConsentRecordDTO,
  EnrollmentRequestDTO,
  PaymentSummary,
  PublicTeacherSummary,
  RecordingDTO,
  SUBJECTS_CLASSES_11_TO_12,
  SUBJECTS_CLASSES_1_TO_10,
  StudentSelfPortalDTO,
} from "@vidya-sarthi/shared";
import {
  VsAlert,
  VsBadge,
  VsButton,
  VsCard,
  VsDialog,
  VsEmptyState,
  VsInput,
  VsLoadingState,
  VsTable,
} from "@vidya-sarthi/ui/web";
import { RoleGuard } from "@/components/RoleGuard";
import { ScheduleSlotPicker } from "@/components/ScheduleSlotPicker";
import { CloudinaryImageUpload } from "@/components/CloudinaryImageUpload";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type StudentTab = "home" | "discover" | "schedule" | "attendance" | "profile";

const ALL_SUBJECTS = Array.from(
  new Set([...SUBJECTS_CLASSES_1_TO_10, ...SUBJECTS_CLASSES_11_TO_12])
);

const QUICK_CHIPS: Array<{
  id: string;
  label: string;
  classGroup?: "1-10" | "11-12";
  subject?: string;
}> = [
  { id: "all", label: "All Educators" },
  { id: "cg-11-12", label: "Class 11–12", classGroup: "11-12" },
  { id: "cg-1-10", label: "Class 1–10", classGroup: "1-10" },
  { id: "subj-physics", label: "Physics", subject: "Physics" },
  { id: "subj-chemistry", label: "Chemistry", subject: "Chemistry" },
  { id: "subj-maths", label: "Mathematics", subject: "Mathematics" },
  { id: "subj-biology", label: "Biology", subject: "Biology" },
  { id: "subj-english", label: "English", subject: "English" },
  { id: "subj-bengali", label: "Bengali", subject: "Bengali" },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return "VS";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1];
  return `${first[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

function getFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

export default function StudentDashboardPage() {
  const router = useRouter();
  const { user, getIdToken, logout } = useAuth();

  const [tab, setTab] = useState<StudentTab>("home");
  const [portal, setPortal] = useState<StudentSelfPortalDTO | null>(null);
  const [requests, setRequests] = useState<EnrollmentRequestDTO[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecordDTO[]>([]);
  const [consents, setConsents] = useState<ConsentRecordDTO[]>([]);
  const [recordings, setRecordings] = useState<RecordingDTO[]>([]);
  const [payments, setPayments] = useState<PaymentSummary[]>([]);
  const [complaints, setComplaints] = useState<ComplaintDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Discovery feed state
  const [teachers, setTeachers] = useState<PublicTeacherSummary[]>([]);
  const [totalTeachers, setTotalTeachers] = useState(0);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [activeChipId, setActiveChipId] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [filterClassLevel, setFilterClassLevel] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterArea, setFilterArea] = useState("");
  const [filterMaxFee, setFilterMaxFee] = useState("");
  const [sortBy, setSortBy] = useState<"distance" | "fee_asc" | "fee_desc" | "experience_desc">(
    "distance"
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [discoverPage, setDiscoverPage] = useState(1);

  // Request & Profile modal
  const [selectedTeacher, setSelectedTeacher] = useState<PublicTeacherSummary | null>(null);
  const [reqClass, setReqClass] = useState("9");
  const [reqSubjects, setReqSubjects] = useState<string[]>(["Mathematics"]);
  const [reqTiming, setReqTiming] = useState("Mon/Wed/Fri 5:30 PM");
  const [reqNotes, setReqNotes] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  // Receipt, consent & support state
  const [activeReceipt, setActiveReceipt] = useState<{
    receiptNumber: string;
    studentName: string;
    billingMonth: string;
    amount: number;
    paidAt?: string;
  } | null>(null);
  const [compSubject, setCompSubject] = useState("");
  const [compDesc, setCompDesc] = useState("");
  const [submittingComp, setSubmittingComp] = useState(false);
  const [consentSubmitting, setConsentSubmitting] = useState(false);
  const [allowPlayback, setAllowPlayback] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();

  const loadPortal = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoading(true);
    try {
      const [portalData, reqData, attData, consData, recData, payData, compData, notifData] =
        await Promise.all([
          apiRequest<StudentSelfPortalDTO>("/student/portal", { token }),
          apiRequest<{ items: EnrollmentRequestDTO[] }>("/discovery/tuition-requests/mine", {
            token,
          }),
          apiRequest<{ items: AttendanceRecordDTO[] }>("/student/attendance", { token }),
          apiRequest<{ items: ConsentRecordDTO[] }>("/consents", { token }),
          apiRequest<{ items: RecordingDTO[] }>("/recordings", { token }),
          apiRequest<{ items: PaymentSummary[] }>("/student/payments", { token }),
          apiRequest<{ items: ComplaintDTO[] }>("/complaints/mine", { token }),
          apiRequest<{ unreadCount: number }>("/notifications?unreadOnly=true", { token }),
        ]);
      setPortal(portalData);
      setRequests(reqData.items);
      setAttendance(attData.items);
      setConsents(consData.items);
      setRecordings(recData.items);
      setPayments(payData.items);
      setComplaints(compData.items);
      setUnreadCount(notifData.unreadCount);
      setReqClass(String(portalData.student.classLevel));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load student portal.");
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  const loadTeachers = useCallback(async () => {
    setLoadingTeachers(true);
    try {
      const chip = QUICK_CHIPS.find((c) => c.id === activeChipId);
      const effectiveSubject = filterSubject || chip?.subject || "";
      const qs = new URLSearchParams({
        page: String(discoverPage),
        limit: "8",
        sortBy,
        ...(searchText.trim() ? { search: searchText.trim() } : {}),
        ...(filterClassLevel ? { classLevel: filterClassLevel } : {}),
        ...(!filterClassLevel && chip?.classGroup ? { classGroup: chip.classGroup } : {}),
        ...(effectiveSubject ? { subject: effectiveSubject } : {}),
        ...(filterArea.trim() ? { area: filterArea.trim() } : {}),
        ...(filterMaxFee.trim() ? { maxMonthlyFee: filterMaxFee.trim() } : {}),
        ...(coords ? { lat: String(coords.lat), lng: String(coords.lng), maxDistanceKm: "25" } : {}),
      });

      const res = await apiRequest<{ items: PublicTeacherSummary[]; total: number }>(
        `/discovery/teachers?${qs.toString()}`
      );
      setTeachers(res.items);
      setTotalTeachers(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load nearby educators.");
    } finally {
      setLoadingTeachers(false);
    }
  }, [
    activeChipId,
    coords,
    discoverPage,
    filterArea,
    filterClassLevel,
    filterMaxFee,
    filterSubject,
    searchText,
    sortBy,
  ]);

  useEffect(() => {
    if (user && (user.role === "STUDENT" || user.role === "PARENT")) {
      loadPortal();
    }
  }, [user, loadPortal]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  function handleUseLocation() {
    setError(undefined);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy("distance");
        setDiscoverPage(1);
        setNotice("Sorting verified teachers by distance from your location.");
      },
      (geoErr) => {
        setError(`Location access error: ${geoErr.message}`);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  function openTeacherRequest(teacher: PublicTeacherSummary) {
    setSelectedTeacher(teacher);
    const defaultClass = portal?.student.classLevel;
    if (defaultClass && teacher.classesTaught.includes(defaultClass)) {
      setReqClass(String(defaultClass));
    } else {
      setReqClass(String(teacher.classesTaught[0] ?? 9));
    }
    setReqSubjects(teacher.subjects.slice(0, 1));
    setReqTiming(portal?.student.preferredTiming || "Mon/Wed/Fri 5:30 PM");
    setReqNotes("");
  }

  async function handleSubmitTuitionRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeacher) return;
    setSubmittingReq(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Sign in required to send a tuition request.");

      await apiRequest("/discovery/tuition-requests", {
        method: "POST",
        token,
        body: JSON.stringify({
          teacherId: selectedTeacher.teacherId,
          classLevel: Number(reqClass),
          subjects: reqSubjects,
          preferredTuitionTiming: reqTiming,
          notes: reqNotes || undefined,
        }),
      });
      setNotice(
        `Tuition request sent for ${selectedTeacher.fullName} (${selectedTeacher.teacherId}). Super Admin will review shortly.`
      );
      setSelectedTeacher(null);
      await loadPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit tuition request.");
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleGrantConsent() {
    if (!portal?.assignedTeacher) return;
    setConsentSubmitting(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest("/consents", {
        method: "POST",
        token,
        body: JSON.stringify({
          teacherId: portal.assignedTeacher.teacherId,
          studentId: portal.student.studentId,
          teacherConsented: false,
          parentGuardianConsented: true,
          studentAssented: true,
          allowParentPlayback: allowPlayback,
        }),
      });
      setNotice("Guardian & student audio recording consent recorded.");
      await loadPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update consent.");
    } finally {
      setConsentSubmitting(false);
    }
  }

  async function handleRevokeConsent(consentId: string) {
    setConsentSubmitting(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/consents/${consentId}/revoke`, { method: "POST", token });
      setNotice("Recording consent revoked.");
      await loadPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke consent.");
    } finally {
      setConsentSubmitting(false);
    }
  }

  async function handleSaveStudentPhoto(profilePhotoUrl: string) {
    setError(undefined);
    setNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      const updated = await apiRequest<StudentSelfPortalDTO>("/student/profile", {
        method: "PATCH",
        token,
        body: JSON.stringify({ profilePhotoUrl }),
      });
      setPortal(updated);
      setNotice("Student profile photo updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save student photo.");
    }
  }

  async function handleViewReceipt(paymentId: string) {
    const token = await getIdToken();
    if (!token) return;
    const receipt = await apiRequest<{
      receiptNumber: string;
      studentName: string;
      billingMonth: string;
      amount: number;
      paidAt?: string;
    }>(`/payments/${paymentId}/receipt`, { token });
    setActiveReceipt(receipt);
  }

  async function handleSubmitComplaint(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingComp(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest("/complaints", {
        method: "POST",
        token,
        body: JSON.stringify({
          subject: compSubject,
          description: compDesc,
          priority: "MEDIUM",
          ...(portal?.assignedTeacher ? { againstTeacherId: portal.assignedTeacher.teacherId } : {}),
        }),
      });
      setCompSubject("");
      setCompDesc("");
      setNotice("Support ticket submitted to Vidya Sarthi Admin.");
      await loadPortal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit support request.");
    } finally {
      setSubmittingComp(false);
    }
  }

  const displayName = portal?.student.fullName ?? user?.fullName ?? "Student";
  const presentCount = attendance.filter((a) => a.status === "PRESENT").length;
  const attendancePct =
    attendance.length > 0 ? Math.round((presentCount / attendance.length) * 100) : null;
  const activeConsent = consents.find((c) => c.status === "ACTIVE");

  function renderTutorCard(t: PublicTeacherSummary) {
    const minClass = Math.min(...t.classesTaught);
    const maxClass = Math.max(...t.classesTaught);
    const classRangeLabel = minClass === maxClass ? `Class ${minClass}` : `Class ${minClass}–${maxClass}`;

    return (
      <article key={t.teacherId} className="vs-tutor-card">
        <header className="vs-tutor-top">
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start", minWidth: 0 }}>
            <div className="vs-tutor-avatar-sq" aria-hidden="true">
              {t.profilePhotoUrl ? (
                <img src={t.profilePhotoUrl} alt={t.fullName} />
              ) : (
                <span>{getInitials(t.fullName)}</span>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <h4
                  className="font-title"
                  style={{ margin: 0, fontSize: "1rem", color: "var(--vs-surface-brand)" }}
                >
                  {t.fullName}
                </h4>
                {t.identityVerificationStatus === "VERIFIED" ? (
                  <span
                    className="material-symbols-outlined is-filled"
                    style={{ color: "var(--vs-status-success-border)", fontSize: "14px" }}
                    aria-label="Verified"
                  >
                    verified
                  </span>
                ) : null}
              </div>
              <p style={{ margin: "0.15rem 0 0", fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                {t.qualification} · {t.teachingExperienceYears} yrs exp
              </p>
              <p style={{ margin: "0.1rem 0 0", fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                {typeof t.distanceKm === "number" ? `${t.distanceKm} km away · ` : `${t.residentialArea} · `}
                {t.availabilitySummary || "Flexible"}
              </p>
            </div>
          </div>

          <span className="vs-pill-badge vs-pill-badge--honey">
            ₹{t.expectedMonthlyFee}/mo
          </span>
        </header>

        <div className="vs-tutor-chip-row">
          <span className="vs-pill-badge vs-pill-badge--tint">
            {classRangeLabel}: {t.subjects[0] ?? "Subjects"}
          </span>
          {t.subjects.slice(1, 4).map((subj) => (
            <span key={subj} className="vs-pill-badge vs-pill-badge--tint">
              {subj}
            </span>
          ))}
        </div>

        <footer className="vs-tutor-actions">
          <VsButton variant="primary" style={{ flex: 1 }} onClick={() => openTeacherRequest(t)}>
            Send Tuition Request
          </VsButton>
          <VsButton variant="secondary" onClick={() => openTeacherRequest(t)}>
            Profile
          </VsButton>
        </footer>
      </article>
    );
  }

  return (
    <RoleGuard allowedRoles={["STUDENT", "PARENT"]}>
      <div className="vs-stitch-mobile-shell">
        <a href="#student-main" className="vs-skip-link vs-sr-only">
          Skip to main content
        </a>

        {/* Personalised Welcome Header */}
        <header className="vs-stitch-header">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
            <div className="vs-stitch-avatar-circle" aria-hidden="true">
              {portal?.student.profilePhotoUrl ? (
                <img src={portal.student.profilePhotoUrl} alt={displayName} />
              ) : (
                <span>{getInitials(displayName)}</span>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <h1
                className="font-headline"
                style={{
                  margin: 0,
                  fontSize: "1.25rem",
                  lineHeight: "1.75rem",
                  color: "var(--vs-surface-brand)",
                }}
              >
                Welcome, {getFirstName(displayName)}
              </h1>
              <p
                style={{
                  margin: 0,
                  fontSize: "0.75rem",
                  color: "var(--vs-text-secondary)",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.25rem",
                }}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: "14px", color: "var(--vs-surface-brand)" }}
                  aria-hidden="true"
                >
                  location_on
                </span>
                <span>
                  {portal
                    ? `${portal.student.residentialArea} · Class ${portal.student.classLevel}`
                    : `${user?.uniqueLoginId ?? ""}`}
                </span>
              </p>
            </div>
          </div>

          <Link
            href="/notifications"
            className="vs-icon-circle-btn"
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              notifications
            </span>
            {unreadCount > 0 ? <span className="vs-notif-dot" /> : null}
          </Link>
        </header>

        <main id="student-main" className="vs-stitch-main">
          {error ? (
            <VsAlert tone="danger" title="Student portal notice">
              {error}
            </VsAlert>
          ) : null}

          {notice ? (
            <VsAlert tone="success" title="Update">
              {notice}
            </VsAlert>
          ) : null}

          {loading ? (
            <VsLoadingState label="Loading your learning workspace and nearby tutors…" />
          ) : (
            <>
              {tab === "home" ? (
                <>
                  {portal && !portal.student.profilePhotoUrl ? (
                    <VsAlert tone="warning" title="Student Photo Required">
                      Please upload your profile image in the{" "}
                      <button
                        type="button"
                        onClick={() => setTab("profile")}
                        style={{
                          border: 0,
                          background: "transparent",
                          padding: 0,
                          color: "var(--vs-surface-brand)",
                          fontWeight: 600,
                          cursor: "pointer",
                          textDecoration: "underline",
                        }}
                      >
                        Profile tab
                      </button>{" "}
                      for verified attendance matching.
                    </VsAlert>
                  ) : null}

                  {/* Your Assigned Teacher Card */}
                  <section aria-label="Assigned teacher" className="vs-assigned-card">
                    <div className="vs-assigned-header">
                      <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--vs-surface-brand)" }}>
                        Your Assigned Teacher
                      </span>
                      <span className="vs-pill-badge vs-pill-badge--success">
                        {attendancePct !== null ? `${attendancePct}% Attendance` : "Active Pairing"}
                      </span>
                    </div>

                    {portal?.assignedTeacher ? (
                      <div className="vs-assigned-body">
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
                          <div className="vs-stitch-avatar-circle" style={{ width: 48, height: 48 }} aria-hidden="true">
                            {portal.assignedTeacher.profilePhotoUrl ? (
                              <img
                                src={portal.assignedTeacher.profilePhotoUrl}
                                alt={portal.assignedTeacher.fullName}
                              />
                            ) : (
                              <span>{getInitials(portal.assignedTeacher.fullName)}</span>
                            )}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <strong style={{ display: "block", fontSize: "1rem" }}>
                              {portal.assignedTeacher.fullName}
                            </strong>
                            <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                              {portal.assignedTeacher.subjects.join(", ")} ·{" "}
                              {portal.assignedTeacher.scheduleSummary}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setTab("schedule")}
                          className="vs-pill-badge vs-pill-badge--berry"
                          style={{ border: 0, cursor: "pointer", padding: "0.4rem 0.85rem" }}
                        >
                          Details
                        </button>
                      </div>
                    ) : (
                      <div className="vs-assigned-body">
                        <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                          No teacher assigned yet. Browse verified tutors below.
                        </span>
                        <VsButton variant="primary" className="vs-btn-xs" onClick={() => setTab("discover")}>
                          Discover
                        </VsButton>
                      </div>
                    )}
                  </section>

                  {/* Discover Nearby Teachers Section */}
                  <section aria-label="Find nearby teachers" style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2 className="font-title" style={{ margin: 0, fontSize: "1.125rem" }}>
                        Discover Nearby Teachers
                      </h2>
                      <button
                        type="button"
                        onClick={handleUseLocation}
                        style={{
                          border: 0,
                          background: "transparent",
                          color: "var(--vs-surface-brand)",
                          fontWeight: 600,
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        {coords ? "GPS Active" : "Use GPS"}
                      </button>
                    </div>

                    <search>
                      <form
                        className="vs-search-bar"
                        onSubmit={(e) => {
                          e.preventDefault();
                          setDiscoverPage(1);
                          loadTeachers();
                        }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">
                          search
                        </span>
                        <input
                          type="search"
                          className="vs-search-input"
                          aria-label="Search nearby teachers by subject or class"
                          placeholder="Search Physics, Chemistry, Bengali..."
                          value={searchText}
                          onChange={(e) => {
                            setSearchText(e.target.value);
                            setDiscoverPage(1);
                          }}
                        />
                      </form>
                    </search>

                    <div className="vs-chip-rail" role="group" aria-label="Quick tutor filters">
                      {QUICK_CHIPS.map((chip) => {
                        const pressed = activeChipId === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            className="vs-filter-chip"
                            aria-pressed={pressed}
                            onClick={() => {
                              setActiveChipId(chip.id);
                              setFilterClassLevel("");
                              setFilterSubject("");
                              setDiscoverPage(1);
                            }}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section aria-label="Recommended teachers" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 style={{ margin: 0, fontSize: "1rem" }}>Recommended Near You</h3>
                      <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                        {totalTeachers} tutors available
                      </span>
                    </div>

                    {loadingTeachers ? (
                      <VsLoadingState label="Searching verified tutors…" />
                    ) : teachers.length === 0 ? (
                      <VsEmptyState
                        title="No matching teachers found"
                        description="Try choosing All Educators or clearing your search filter."
                      />
                    ) : (
                      teachers.map(renderTutorCard)
                    )}
                  </section>
                </>
              ) : null}

              {tab === "discover" ? (
                <section aria-label="Full Tutor Filter Search">
                  <VsCard>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "0.6rem",
                        marginBottom: "1rem",
                      }}
                    >
                      <h2 style={{ margin: 0 }}>Filter Verified Educators</h2>
                      <VsButton variant="accent" onClick={handleUseLocation}>
                        {coords ? "Location Active · Refresh" : "Use My Location"}
                      </VsButton>
                    </div>

                    <search>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setDiscoverPage(1);
                          loadTeachers();
                        }}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                          gap: "0.8rem",
                          alignItems: "end",
                        }}
                      >
                        <VsInput
                          label="Search"
                          type="search"
                          hint="Name, subject, qualification"
                          value={searchText}
                          onChange={(e) => setSearchText(e.target.value)}
                        />

                        <div className="vs-field">
                          <label className="vs-label" htmlFor="stu-filter-class">
                            Class
                          </label>
                          <select
                            id="stu-filter-class"
                            className="vs-input"
                            value={filterClassLevel}
                            onChange={(e) => {
                              setFilterClassLevel(e.target.value);
                              setDiscoverPage(1);
                            }}
                          >
                            <option value="">All Classes</option>
                            {CLASS_LEVELS.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                Class {lvl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="vs-field">
                          <label className="vs-label" htmlFor="stu-filter-subject">
                            Subject
                          </label>
                          <select
                            id="stu-filter-subject"
                            className="vs-input"
                            value={filterSubject}
                            onChange={(e) => {
                              setFilterSubject(e.target.value);
                              setActiveChipId("all");
                              setDiscoverPage(1);
                            }}
                          >
                            <option value="">All Subjects</option>
                            {ALL_SUBJECTS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>

                        <VsInput
                          label="Area / Locality"
                          value={filterArea}
                          onChange={(e) => setFilterArea(e.target.value)}
                        />

                        <VsInput
                          label="Max Fee (INR)"
                          inputMode="numeric"
                          value={filterMaxFee}
                          onChange={(e) => setFilterMaxFee(e.target.value)}
                        />

                        <div className="vs-field">
                          <label className="vs-label" htmlFor="stu-sort-by">
                            Sort By
                          </label>
                          <select
                            id="stu-sort-by"
                            className="vs-input"
                            value={sortBy}
                            onChange={(e) =>
                              setSortBy(
                                e.target.value as
                                  | "distance"
                                  | "fee_asc"
                                  | "fee_desc"
                                  | "experience_desc"
                              )
                            }
                          >
                            <option value="distance">Nearest Distance</option>
                            <option value="experience_desc">Highest Experience</option>
                            <option value="fee_asc">Lowest Monthly Fee</option>
                            <option value="fee_desc">Highest Monthly Fee</option>
                          </select>
                        </div>

                        <div className="vs-field">
                          <VsButton type="submit" variant="primary">
                            Apply Filters
                          </VsButton>
                        </div>
                      </form>
                    </search>
                  </VsCard>

                  <div style={{ marginTop: "1.25rem" }}>
                    {loadingTeachers ? (
                      <VsLoadingState label="Loading matching teachers…" />
                    ) : teachers.length === 0 ? (
                      <VsEmptyState
                        title="No tutors matched those filters"
                        description="Widen your fee, locality, or subject filter."
                      />
                    ) : (
                      <>
                        {teachers.map(renderTutorCard)}
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: "1rem",
                          }}
                        >
                          <span>
                            Page {discoverPage} · {teachers.length} of {totalTeachers} tutors
                          </span>
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            <VsButton
                              variant="secondary"
                              disabled={discoverPage <= 1}
                              onClick={() => setDiscoverPage((p) => Math.max(1, p - 1))}
                            >
                              Previous
                            </VsButton>
                            <VsButton
                              variant="secondary"
                              disabled={discoverPage * 8 >= totalTeachers}
                              onClick={() => setDiscoverPage((p) => p + 1)}
                            >
                              Next
                            </VsButton>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </section>
              ) : null}

              {tab === "schedule" ? (
                <section aria-label="Schedule and Tuition Requests">
                  <div className="vs-grid" style={{ marginBottom: "1.5rem" }}>
                    {portal?.assignedTeacher ? (
                      <VsCard variant="brand">
                        <VsBadge tone="accent">
                          Assigned Teacher · {portal.assignedTeacher.teacherId}
                        </VsBadge>
                        <h2 style={{ marginTop: "0.75rem", color: "var(--vs-text-on-brand)" }}>
                          {portal.assignedTeacher.fullName}
                        </h2>
                        <p style={{ color: "var(--vs-text-on-brand)" }}>
                          <strong>Qualification:</strong> {portal.assignedTeacher.qualification} (
                          {portal.assignedTeacher.institution})
                          <br />
                          <strong>Experience:</strong>{" "}
                          {portal.assignedTeacher.teachingExperienceYears} yrs
                          <br />
                          <strong>Area:</strong> {portal.assignedTeacher.residentialArea}
                          <br />
                          <strong>Subjects:</strong> {portal.assignedTeacher.subjects.join(", ")}
                          <br />
                          <strong>Schedule:</strong> {portal.assignedTeacher.scheduleSummary}
                          <br />
                          <strong>Monthly Fee:</strong> ₹{portal.assignedTeacher.monthlyFee}
                        </p>
                      </VsCard>
                    ) : (
                      <VsEmptyState
                        title="No active teacher assignment"
                        description="Discover nearby educators and submit a tuition request to get matched."
                      />
                    )}

                    {portal ? (
                      <VsCard>
                        <VsBadge tone="success">Active Student · {portal.student.studentId}</VsBadge>
                        <h2 style={{ marginTop: "0.75rem" }}>{portal.student.fullName}</h2>
                        <p>
                          <strong>Class:</strong> Class {portal.student.classLevel}
                          <br />
                          <strong>Subjects:</strong> {portal.student.subjects.join(", ")}
                          <br />
                          <strong>Preferred Timing:</strong> {portal.student.preferredTiming}
                          <br />
                          <strong>Monthly Fee:</strong> ₹{portal.student.monthlyFee}
                        </p>
                      </VsCard>
                    ) : null}
                  </div>

                  <h2>My Tuition Requests ({requests.length})</h2>
                  {requests.length === 0 ? (
                    <VsEmptyState
                      title="No tuition requests submitted"
                      description="Use Discover to send a tuition request to a verified educator."
                    />
                  ) : (
                    <VsTable
                      caption="Submitted Tuition Requests"
                      getRowKey={(r) => r.id}
                      rows={requests}
                      columns={[
                        {
                          key: "teacher",
                          header: "Requested Teacher",
                          isRowHeader: true,
                          render: (r) => `${r.proposedTeacherName ?? ""} (${r.proposedTeacherId})`,
                        },
                        { key: "subjects", header: "Subjects", render: (r) => r.subjects.join(", ") },
                        { key: "timing", header: "Timing", render: (r) => r.preferredTuitionTiming },
                        { key: "fee", header: "Monthly Fee", render: (r) => `₹${r.monthlyFee}` },
                        {
                          key: "status",
                          header: "Status",
                          render: (r) => (
                            <VsBadge
                              tone={
                                r.status === "APPROVED"
                                  ? "success"
                                  : r.status === "REJECTED"
                                    ? "danger"
                                    : "warning"
                              }
                            >
                              {r.status}
                            </VsBadge>
                          ),
                        },
                      ]}
                    />
                  )}
                </section>
              ) : null}

              {tab === "attendance" ? (
                <section aria-label="Attendance and Recording Consent">
                  <h2>Attendance & Session History ({attendance.length})</h2>
                  {attendance.length === 0 ? (
                    <VsEmptyState
                      title="No attendance records yet"
                      description="Completed tuition sessions with your teacher will appear here."
                    />
                  ) : (
                    <VsTable
                      caption="Tuition Attendance History"
                      getRowKey={(a) => a.id}
                      rows={attendance}
                      columns={[
                        { key: "date", header: "Date", isRowHeader: true, render: (a) => a.dateKey },
                        {
                          key: "teacher",
                          header: "Teacher",
                          render: (a) => `${a.teacherName} (${a.teacherId})`,
                        },
                        {
                          key: "start",
                          header: "Start",
                          render: (a) => new Date(a.startedAt).toLocaleTimeString(),
                        },
                        {
                          key: "end",
                          header: "End",
                          render: (a) =>
                            a.endedAt ? new Date(a.endedAt).toLocaleTimeString() : "Active",
                        },
                        {
                          key: "duration",
                          header: "Duration",
                          render: (a) => `${a.totalDurationMinutes} min`,
                        },
                        {
                          key: "status",
                          header: "Status",
                          render: (a) => (
                            <VsBadge
                              tone={
                                a.status === "PRESENT"
                                  ? "success"
                                  : a.status === "ABSENT"
                                    ? "danger"
                                    : "warning"
                              }
                            >
                              {a.status}
                            </VsBadge>
                          ),
                        },
                      ]}
                    />
                  )}

                  <h2 style={{ marginTop: "2rem" }}>Audio Recording Consent & Playback</h2>
                  <div className="vs-grid">
                    <VsCard>
                      <h3 style={{ marginTop: 0 }}>Guardian & Student Recording Consent</h3>
                      <p style={{ color: "var(--vs-text-secondary)" }}>
                        Audio recording stays disabled unless Teacher, Parent/Guardian, and Student
                        explicitly consent.
                      </p>
                      {portal?.assignedTeacher ? (
                        <>
                          <label
                            style={{
                              display: "flex",
                              gap: "0.5rem",
                              alignItems: "center",
                              marginBottom: "0.85rem",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={allowPlayback}
                              onChange={(e) => setAllowPlayback(e.target.checked)}
                            />
                            <span>Allow Parent/Student playback of consented recordings</span>
                          </label>
                          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                            <VsButton
                              variant="primary"
                              isLoading={consentSubmitting}
                              onClick={handleGrantConsent}
                            >
                              Grant Guardian + Student Consent
                            </VsButton>
                            {activeConsent ? (
                              <VsButton
                                variant="secondary"
                                isLoading={consentSubmitting}
                                onClick={() => handleRevokeConsent(activeConsent.id)}
                              >
                                Revoke Consent
                              </VsButton>
                            ) : null}
                          </div>
                        </>
                      ) : (
                        <p>Assign a teacher before configuring recording consent.</p>
                      )}
                    </VsCard>

                    <VsCard>
                      <h3 style={{ marginTop: 0 }}>Permitted Session Recordings ({recordings.length})</h3>
                      {recordings.length === 0 ? (
                        <p style={{ color: "var(--vs-text-secondary)" }}>
                          No permitted session recordings available.
                        </p>
                      ) : (
                        recordings.map((r) => (
                          <div key={r.id} style={{ marginBottom: "0.9rem" }}>
                            <div>
                              <strong>{new Date(r.createdAt).toLocaleDateString()}</strong> ·{" "}
                              {r.durationSeconds}s
                            </div>
                            <audio controls src={r.audioUrl} style={{ width: "100%", marginTop: 4 }} />
                          </div>
                        ))
                      )}
                    </VsCard>
                  </div>
                </section>
              ) : null}

              {tab === "profile" ? (
                <section aria-label="Profile, Fees, and Support">
                  {portal ? (
                    <VsCard>
                      <VsBadge tone="brand">
                        {portal.student.studentId} · {user?.role}
                      </VsBadge>
                      <h2 style={{ marginTop: "0.75rem" }}>{portal.student.fullName}</h2>
                      <p>
                        <strong>Class:</strong> Class {portal.student.classLevel}
                        <br />
                        <strong>Guardian:</strong> {portal.student.parentName} (
                        {portal.student.parentPhone})
                        <br />
                        <strong>Residential Area:</strong> {portal.student.residentialArea}
                        <br />
                        <strong>Approved Monthly Fee:</strong> ₹{portal.student.monthlyFee}
                      </p>
                      <CloudinaryImageUpload
                        label="Student Profile Photo"
                        folder="profiles"
                        value={portal.student.profilePhotoUrl}
                        onChange={handleSaveStudentPhoto}
                        hint="Upload or update student photo for teacher & admin verification."
                      />
                      <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
                        <VsButton
                          variant="secondary"
                          onClick={() => router.push("/change-password")}
                        >
                          Change Password
                        </VsButton>
                        <VsButton
                          variant="secondary"
                          onClick={async () => {
                            await logout();
                            router.push("/login");
                          }}
                        >
                          Sign Out
                        </VsButton>
                      </div>
                    </VsCard>
                  ) : null}

                  <h2 style={{ marginTop: "1.75rem" }}>Fees & Payment Receipts ({payments.length})</h2>
                  {payments.length === 0 ? (
                    <VsEmptyState
                      title="No fee invoices yet"
                      description="Monthly fee invoices and verified payment receipts appear here."
                    />
                  ) : (
                    <VsTable
                      caption="Student Tuition Fee Invoices"
                      getRowKey={(p) => p.id}
                      rows={payments}
                      columns={[
                        {
                          key: "month",
                          header: "Month",
                          isRowHeader: true,
                          render: (p) => p.billingMonth,
                        },
                        { key: "amount", header: "Amount", render: (p) => `₹${p.amount}` },
                        {
                          key: "status",
                          header: "Status",
                          render: (p) => (
                            <VsBadge tone={p.status === "PAID" ? "success" : "warning"}>
                              {p.status}
                            </VsBadge>
                          ),
                        },
                        { key: "rcpt", header: "Receipt", render: (p) => p.receiptNumber ?? "—" },
                        {
                          key: "view",
                          header: "Action",
                          render: (p) =>
                            p.status === "PAID" ? (
                              <VsButton variant="secondary" onClick={() => handleViewReceipt(p.id)}>
                                View Receipt
                              </VsButton>
                            ) : (
                              <span>Pending Verification</span>
                            ),
                        },
                      ]}
                    />
                  )}

                  <h2 style={{ marginTop: "1.75rem" }}>Complaints & Support ({complaints.length})</h2>
                  <div className="vs-grid">
                    <VsCard>
                      <h3 style={{ marginTop: 0 }}>Raise a Support Request</h3>
                      <form onSubmit={handleSubmitComplaint}>
                        <VsInput
                          label="Subject"
                          required
                          value={compSubject}
                          onChange={(e) => setCompSubject(e.target.value)}
                        />
                        <VsInput
                          label="Details"
                          required
                          value={compDesc}
                          onChange={(e) => setCompDesc(e.target.value)}
                        />
                        <VsButton type="submit" isLoading={submittingComp}>
                          Submit Support Request
                        </VsButton>
                      </form>
                    </VsCard>

                    <VsCard>
                      <h3 style={{ marginTop: 0 }}>My Support Tickets</h3>
                      {complaints.length === 0 ? (
                        <p style={{ color: "var(--vs-text-secondary)" }}>No open tickets.</p>
                      ) : (
                        complaints.map((c) => (
                          <div key={c.id} style={{ marginBottom: "0.9rem" }}>
                            <VsBadge tone={c.status === "RESOLVED" ? "success" : "warning"}>
                              {c.status}
                            </VsBadge>{" "}
                            <strong>{c.subject}</strong>
                            <div style={{ fontSize: "0.9rem", color: "var(--vs-text-secondary)" }}>
                              {c.resolutionNotes ?? c.description}
                            </div>
                          </div>
                        ))
                      )}
                    </VsCard>
                  </div>
                </section>
              ) : null}
            </>
          )}
        </main>

        {/* Teacher Profile & Tuition Request Modal */}
        <VsDialog
          open={Boolean(selectedTeacher)}
          title={selectedTeacher ? `${selectedTeacher.fullName} (${selectedTeacher.teacherId})` : ""}
          onClose={() => setSelectedTeacher(null)}
        >
          {selectedTeacher ? (
            <div>
              <p>
                <strong>Area:</strong> {selectedTeacher.residentialArea} (exact address protected)
                <br />
                <strong>Qualification:</strong> {selectedTeacher.qualification} (
                {selectedTeacher.institution})
                <br />
                <strong>Experience:</strong> {selectedTeacher.teachingExperienceYears} years
                <br />
                <strong>Preferred Locations:</strong>{" "}
                {selectedTeacher.preferredTeachingLocations.join(", ")}
                <br />
                <strong>Expected Monthly Fee:</strong> ₹{selectedTeacher.expectedMonthlyFee}
                {selectedTeacher.availabilitySummary ? (
                  <>
                    <br />
                    <strong>Availability:</strong> {selectedTeacher.availabilitySummary}
                  </>
                ) : null}
              </p>

              <form onSubmit={handleSubmitTuitionRequest}>
                <div className="vs-field">
                  <label className="vs-label" htmlFor="stu-req-class">
                    Class
                  </label>
                  <select
                    id="stu-req-class"
                    className="vs-input"
                    value={reqClass}
                    onChange={(e) => setReqClass(e.target.value)}
                  >
                    {selectedTeacher.classesTaught.map((c) => (
                      <option key={c} value={c}>
                        Class {c}
                      </option>
                    ))}
                  </select>
                </div>

                <fieldset style={{ marginBottom: "1rem", borderRadius: 10, padding: "0.75rem" }}>
                  <legend>Requested Subjects</legend>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
                    {selectedTeacher.subjects.map((subj) => (
                      <label
                        key={subj}
                        style={{ display: "inline-flex", gap: 4, alignItems: "center" }}
                      >
                        <input
                          type="checkbox"
                          checked={reqSubjects.includes(subj)}
                          onChange={(e) =>
                            setReqSubjects((prev) =>
                              e.target.checked ? [...prev, subj] : prev.filter((x) => x !== subj)
                            )
                          }
                        />
                        <span>{subj}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <ScheduleSlotPicker
                  label="Preferred Days & Time Slots"
                  value={reqTiming}
                  onChange={setReqTiming}
                />
                <VsInput
                  label="Notes for Admin / Teacher"
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                />
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                  <VsButton variant="secondary" onClick={() => setSelectedTeacher(null)}>
                    Cancel
                  </VsButton>
                  <VsButton type="submit" variant="primary" isLoading={submittingReq}>
                    Send Tuition Request
                  </VsButton>
                </div>
              </form>
            </div>
          ) : null}
        </VsDialog>

        {/* Payment Receipt Modal */}
        <VsDialog
          open={Boolean(activeReceipt)}
          title={activeReceipt ? `Receipt · ${activeReceipt.receiptNumber}` : "Receipt"}
          onClose={() => setActiveReceipt(null)}
        >
          {activeReceipt ? (
            <div>
              <p>
                <strong>Student:</strong> {activeReceipt.studentName}
                <br />
                <strong>Billing Month:</strong> {activeReceipt.billingMonth}
                <br />
                <strong>Paid Amount:</strong> ₹{activeReceipt.amount}
                <br />
                <strong>Verified At:</strong>{" "}
                {activeReceipt.paidAt
                  ? new Date(activeReceipt.paidAt).toLocaleString()
                  : "Verified"}
              </p>
              <VsButton variant="primary" onClick={() => setActiveReceipt(null)}>
                Close Receipt
              </VsButton>
            </div>
          ) : null}
        </VsDialog>

        {/* Fixed 5-Tab Bottom Navigation Bar */}
        <nav className="vs-stitch-bottom-nav" aria-label="Student bottom navigation">
          <ul className="vs-stitch-bottom-list">
            {(
              [
                { id: "home", label: "Home", icon: "home" },
                { id: "discover", label: "Discover", icon: "explore" },
                { id: "schedule", label: "Schedule", icon: "calendar_today" },
                { id: "attendance", label: "Attendance", icon: "event_available" },
                { id: "profile", label: "Profile", icon: "person" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="vs-stitch-tab-btn"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setTab(item.id)}
                  >
                    <span
                      className={`material-symbols-outlined ${active ? "is-filled" : ""}`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </RoleGuard>
  );
}
