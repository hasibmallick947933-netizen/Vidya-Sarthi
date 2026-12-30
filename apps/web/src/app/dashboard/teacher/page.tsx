"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AssignedStudentDetailDTO,
  AttendanceRecordDTO,
  CLASS_LEVELS,
  ConsentRecordDTO,
  EnrollmentRequestDTO,
  RecordingDTO,
  SUBJECTS_CLASSES_11_TO_12,
  SUBJECTS_CLASSES_1_TO_10,
  TeacherAdminDetail,
  TuitionSessionSummary,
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

const ALL_SUBJECTS = Array.from(
  new Set([...SUBJECTS_CLASSES_1_TO_10, ...SUBJECTS_CLASSES_11_TO_12])
);

type TeacherTab = "home" | "schedule" | "students" | "attendance" | "profile";

export default function TeacherDashboardPage() {
  const router = useRouter();
  const { user, getIdToken, logout } = useAuth();

  const [tab, setTab] = useState<TeacherTab>("home");
  const [profile, setProfile] = useState<TeacherAdminDetail | null>(null);
  const [students, setStudents] = useState<AssignedStudentDetailDTO[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRequestDTO[]>([]);
  const [activeSession, setActiveSession] = useState<TuitionSessionSummary | null>(null);
  const [sessionHistory, setSessionHistory] = useState<TuitionSessionSummary[]>([]);
  const [attendanceList, setAttendanceList] = useState<AttendanceRecordDTO[]>([]);
  const [consents, setConsents] = useState<ConsentRecordDTO[]>([]);
  const [recordings, setRecordings] = useState<RecordingDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [savedNotice, setSavedNotice] = useState<string | undefined>();

  // Profile form state
  const [phone, setPhone] = useState("");
  const [residentialArea, setResidentialArea] = useState("");
  const [qualification, setQualification] = useState("");
  const [institution, setInstitution] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const [expectedMonthlyFee, setExpectedMonthlyFee] = useState("0");

  // Enrol Student modal
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [submittingEnroll, setSubmittingEnroll] = useState(false);
  const [enrollForm, setEnrollForm] = useState({
    studentName: "",
    profilePhotoUrl: "",
    classLevel: "9",
    parentName: "",
    parentPhone: "",
    residentialArea: "",
    studentAddress: "",
    preferredTuitionTiming: "",
    monthlyFee: "3000",
    notes: "",
  });
  const [enrollSubjects, setEnrollSubjects] = useState<string[]>(["Mathematics"]);

  // Session Start / End modal
  const [sessionStudent, setSessionStudent] = useState<AssignedStudentDetailDTO | null>(null);
  const [endingSession, setEndingSession] = useState(false);
  const [selfieUrl, setSelfieUrl] = useState("");
  const [uploadingSelfie, setUploadingSelfie] = useState(false);
  const [sessionSubmitting, setSessionSubmitting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoading(true);
    try {
      const [
        prof,
        assignedRes,
        myEnrolls,
        sessionsRes,
        attRes,
        consRes,
        recRes,
        notifRes,
      ] = await Promise.all([
        apiRequest<TeacherAdminDetail>("/teacher/profile", { token }),
        apiRequest<{ items: AssignedStudentDetailDTO[] }>("/teacher/students", { token }),
        apiRequest<{ items: EnrollmentRequestDTO[] }>("/enrollments/mine", { token }),
        apiRequest<{
          activeSession: TuitionSessionSummary | null;
          history: TuitionSessionSummary[];
        }>("/sessions/mine", { token }),
        apiRequest<{ items: AttendanceRecordDTO[] }>("/sessions/attendance/mine", { token }),
        apiRequest<{ items: ConsentRecordDTO[] }>("/consents", { token }),
        apiRequest<{ items: RecordingDTO[] }>("/recordings", { token }),
        apiRequest<{ unreadCount: number }>("/notifications?unreadOnly=true", { token }),
      ]);
      setProfile(prof);
      setStudents(assignedRes.items);
      setEnrollments(myEnrolls.items);
      setActiveSession(sessionsRes.activeSession);
      setSessionHistory(sessionsRes.history);
      setAttendanceList(attRes.items);
      setConsents(consRes.items);
      setRecordings(recRes.items);
      setUnreadCount(notifRes.unreadCount);

      setPhone(prof.phone);
      setResidentialArea(prof.residentialArea);
      setQualification(prof.qualification);
      setInstitution(prof.institution);
      setExperienceYears(String(prof.teachingExperienceYears));
      setExpectedMonthlyFee(String(prof.expectedMonthlyFee));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load teacher workspace.");
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (user?.role === "TEACHER") {
      loadWorkspace();
    }
  }, [user, loadWorkspace]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(undefined);
    setSavedNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");

      const updated = await apiRequest<TeacherAdminDetail>("/teacher/profile", {
        method: "PATCH",
        token,
        body: JSON.stringify({
          phone,
          residentialArea,
          qualification,
          institution,
          teachingExperienceYears: Number(experienceYears) || 0,
          expectedMonthlyFee: Number(expectedMonthlyFee) || 0,
        }),
      });
      setProfile(updated);
      setSavedNotice("Your educator profile has been updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSubmittingEnroll(true);
    setError(undefined);
    setSavedNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");

      await apiRequest("/enrollments", {
        method: "POST",
        token,
        body: JSON.stringify({
          studentName: enrollForm.studentName,
          ...(enrollForm.profilePhotoUrl.trim()
            ? { profilePhotoUrl: enrollForm.profilePhotoUrl.trim() }
            : {}),
          classLevel: Number(enrollForm.classLevel),
          subjects: enrollSubjects,
          parentName: enrollForm.parentName,
          parentPhone: enrollForm.parentPhone,
          residentialArea: enrollForm.residentialArea,
          studentAddress: enrollForm.studentAddress,
          preferredTuitionTiming: enrollForm.preferredTuitionTiming,
          proposedTeacherId: profile.teacherId,
          monthlyFee: Number(enrollForm.monthlyFee) || 0,
          notes: enrollForm.notes || undefined,
        }),
      });

      setEnrollOpen(false);
      setSavedNotice("Student enrolment request sent to Super Admin for approval.");
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit enrolment request.");
    } finally {
      setSubmittingEnroll(false);
    }
  }

  async function handleCancelEnrollment(id: string) {
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/enrollments/${id}/cancel`, { method: "PATCH", token });
      setSavedNotice("Enrolment request cancelled.");
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel enrolment request.");
    }
  }

  async function handleSelfieUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSelfie(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");
      const sig = await apiRequest<{
        cloudName: string;
        apiKey: string;
        timestamp: number;
        folder: string;
        signature: string;
      }>("/uploads/cloudinary-signature", {
        method: "POST",
        token,
        body: JSON.stringify({ folder: "attendance", resourceType: "image" }),
      });

      const body = new FormData();
      body.append("file", file);
      body.append("api_key", sig.apiKey);
      body.append("timestamp", String(sig.timestamp));
      body.append("folder", sig.folder);
      body.append("signature", sig.signature);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
        { method: "POST", body }
      );
      const uploaded = (await uploadRes.json()) as {
        secure_url?: string;
        error?: { message: string };
      };
      if (!uploadRes.ok || !uploaded.secure_url) {
        throw new Error(uploaded.error?.message ?? "Selfie upload failed.");
      }
      setSelfieUrl(uploaded.secure_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload verification photo.");
    } finally {
      setUploadingSelfie(false);
    }
  }

  function readBrowserLocation(): Promise<{ lat: number; lng: number; accuracyMeters?: number }> {
    return new Promise((resolve, reject) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        reject(new Error("Device geolocation is unavailable in this browser."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          }),
        (err) => reject(new Error(`Location permission required: ${err.message}`)),
        { enableHighAccuracy: true, timeout: 12000 }
      );
    });
  }

  async function handleStartOrEndSession(e: React.FormEvent) {
    e.preventDefault();
    if (!selfieUrl) {
      setError("Capture and upload a verification selfie first.");
      return;
    }
    setSessionSubmitting(true);
    setError(undefined);
    setSavedNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");
      const coords = await readBrowserLocation();

      if (endingSession && activeSession) {
        const res = await apiRequest<TuitionSessionSummary>(
          `/sessions/${activeSession.id}/end`,
          {
            method: "POST",
            token,
            body: JSON.stringify({
              selfieUrl,
              lat: coords.lat,
              lng: coords.lng,
              accuracyMeters: coords.accuracyMeters,
              deviceTimestamp: new Date().toISOString(),
            }),
          }
        );
        setSavedNotice(
          `Session ended (${res.durationMinutes ?? 0} min). Attendance: ${res.attendanceStatus}.`
        );
        setEndingSession(false);
      } else if (sessionStudent) {
        const res = await apiRequest<TuitionSessionSummary>("/sessions/start", {
          method: "POST",
          token,
          body: JSON.stringify({
            studentId: sessionStudent.studentId,
            selfieUrl,
            lat: coords.lat,
            lng: coords.lng,
            accuracyMeters: coords.accuracyMeters,
            deviceTimestamp: new Date().toISOString(),
          }),
        });
        setSavedNotice(
          `Tuition started for ${sessionStudent.fullName} (${res.startDistanceMeters}m from authorised location).`
        );
        setSessionStudent(null);
      }
      setSelfieUrl("");
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record tuition session.");
    } finally {
      setSessionSubmitting(false);
    }
  }

  async function handleTeacherConsent(studentId: string) {
    if (!profile) return;
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest("/consents", {
        method: "POST",
        token,
        body: JSON.stringify({
          teacherId: profile.teacherId,
          studentId,
          teacherConsented: true,
          parentGuardianConsented: false,
          studentAssented: false,
          allowParentPlayback: false,
        }),
      });
      setSavedNotice(`Teacher consent affirmed for ${studentId}.`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record teacher consent.");
    }
  }

  const completedCount = sessionHistory.filter((s) => s.status === "COMPLETED").length;
  const todayKey = new Date().toISOString().slice(0, 10);
  const todaySessionsCount = sessionHistory.filter((s) => s.startedAt.startsWith(todayKey)).length;

  const featuredStudent = activeSession
    ? students.find((s) => s.studentId === activeSession.studentId) ?? null
    : students[0] ?? null;

  const featuredConsent = featuredStudent
    ? consents.find((c) => c.studentId === featuredStudent.studentId && c.status === "ACTIVE")
    : undefined;

  const teacherInitials = (profile?.fullName ?? user?.fullName ?? "VS")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const minClass = profile?.classesTaught.length ? Math.min(...profile.classesTaught) : 1;
  const maxClass = profile?.classesTaught.length ? Math.max(...profile.classesTaught) : 12;

  return (
    <RoleGuard allowedRoles={["TEACHER"]}>
      <div className="vs-stitch-mobile-shell">
        <header className="vs-stitch-header">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
            <div className="vs-stitch-avatar-circle" aria-hidden="true">
              {profile?.profilePhotoUrl ? (
                <img src={profile.profilePhotoUrl} alt="" />
              ) : (
                <span>{teacherInitials || "TC"}</span>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                <h1
                  className="font-headline"
                  style={{
                    margin: 0,
                    fontSize: "1.25rem",
                    lineHeight: "1.75rem",
                    color: "var(--vs-surface-brand)",
                  }}
                >
                  {profile?.fullName ?? user?.fullName ?? "Teacher"}
                </h1>
                {profile?.identityVerificationStatus === "VERIFIED" ||
                profile?.approvalStatus === "APPROVED" ? (
                  <span
                    className="material-symbols-outlined is-filled"
                    style={{ color: "var(--vs-status-success-border)", fontSize: "16px" }}
                    aria-label="Verified teacher"
                  >
                    verified
                  </span>
                ) : null}
              </div>
              <p style={{ margin: 0, color: "var(--vs-text-secondary)", fontSize: "0.75rem" }}>
                {profile
                  ? `${profile.subjects.join(" & ")} · Classes ${minClass}–${maxClass}`
                  : user?.uniqueLoginId}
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

        <main id="main-content" tabIndex={-1} className="vs-stitch-main">
          {error ? (
            <VsAlert tone="danger" title="Notice">
              {error}
            </VsAlert>
          ) : null}

          {savedNotice ? (
            <VsAlert tone="success" title="Updated">
              {savedNotice}
            </VsAlert>
          ) : null}

          {loading ? (
            <VsLoadingState label="Loading educator workspace…" />
          ) : profile ? (
            <>
              {tab === "home" ? (
                <>
                  <section aria-label="Teacher summary" className="vs-teacher-kpi-grid">
                    <article className="vs-teacher-kpi-card">
                      <p>Students</p>
                      <strong>{students.length}</strong>
                    </article>
                    <article className="vs-teacher-kpi-card">
                      <p>Today</p>
                      <strong>{todaySessionsCount || (activeSession ? 1 : 0)}</strong>
                    </article>
                    <article className="vs-teacher-kpi-card">
                      <p>Completed</p>
                      <strong>{completedCount}</strong>
                    </article>
                  </section>

                  <section aria-label="Next tuition session" style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2 className="font-title" style={{ margin: 0, fontSize: "1.125rem" }}>
                        {activeSession ? "Active Home Session" : "Next Home Session"}
                      </h2>
                      <span
                        className={`vs-pill-badge ${
                          activeSession ? "vs-pill-badge--success" : "vs-pill-badge--berry"
                        }`}
                      >
                        {activeSession ? "In Progress" : featuredStudent ? "Ready for Check-in" : "No Pairing"}
                      </span>
                    </div>

                    {featuredStudent ? (
                      <article className="vs-featured-session-card">
                        <header style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "flex-start" }}>
                          <div>
                            <h3
                              className="font-title"
                              style={{ margin: 0, fontSize: "1rem", color: "var(--vs-surface-brand)" }}
                            >
                              {featuredStudent.fullName} · Class {featuredStudent.classLevel}
                            </h3>
                            <p style={{ margin: "0.15rem 0 0", color: "var(--vs-text-secondary)", fontSize: "0.75rem" }}>
                              {featuredStudent.subjects.join(", ")} · {featuredStudent.scheduleSummary} ·{" "}
                              {featuredStudent.residentialArea}
                            </p>
                          </div>
                          <span className="vs-stitch-avatar-circle" style={{ width: 40, height: 40 }} aria-hidden="true">
                            {featuredStudent.profilePhotoUrl ? (
                              <img src={featuredStudent.profilePhotoUrl} alt={featuredStudent.fullName} />
                            ) : (
                              featuredStudent.studentId.slice(-2)
                            )}
                          </span>
                        </header>

                        <div className="vs-mini-info-grid">
                          <div className="vs-mini-info-pill">
                            <span className="material-symbols-outlined" style={{ color: "var(--vs-surface-brand)", fontSize: "18px" }} aria-hidden="true">
                              photo_camera
                            </span>
                            <div>
                              <strong style={{ display: "block", fontSize: "0.75rem" }}>Photo Check-in</strong>
                              <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                                Teacher + GPS
                              </span>
                            </div>
                          </div>
                          <div className="vs-mini-info-pill">
                            <span className="material-symbols-outlined" style={{ color: "var(--vs-surface-brand)", fontSize: "18px" }} aria-hidden="true">
                              mic
                            </span>
                            <div>
                              <strong style={{ display: "block", fontSize: "0.75rem" }}>Audio Consent</strong>
                              <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                                {featuredConsent?.allPartiesConsented
                                  ? "Parent Approved"
                                  : featuredConsent?.teacherConsented
                                    ? "Pending Parent"
                                    : "Off"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <footer style={{ display: "flex", gap: "0.5rem" }}>
                          {activeSession ? (
                            <VsButton
                              variant="primary"
                              style={{ flex: 1 }}
                              onClick={() => {
                                setSelfieUrl("");
                                setEndingSession(true);
                              }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: "16px" }} aria-hidden="true">
                                stop_circle
                              </span>
                              <span>End Session</span>
                            </VsButton>
                          ) : (
                            <VsButton
                              variant="primary"
                              style={{ flex: 1 }}
                              onClick={() => {
                                setSelfieUrl("");
                                setEndingSession(false);
                                setSessionStudent(featuredStudent);
                              }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: "16px" }} aria-hidden="true">
                                play_circle
                              </span>
                              <span>Start Session</span>
                            </VsButton>
                          )}
                          <VsButton
                            variant="secondary"
                            onClick={() => {
                              if (!featuredConsent?.teacherConsented) {
                                handleTeacherConsent(featuredStudent.studentId);
                              } else {
                                setTab("attendance");
                              }
                            }}
                          >
                            {featuredConsent?.teacherConsented ? "Verify Photo" : "Affirm Consent"}
                          </VsButton>
                        </footer>
                      </article>
                    ) : (
                      <VsEmptyState
                        title="No assigned students yet"
                        description="Enrol a student below or wait for Super Admin assignment."
                      />
                    )}
                  </section>

                  <section aria-label="Today's classes" style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2 className="font-title" style={{ margin: 0, fontSize: "1.125rem" }}>
                        Today&apos;s Schedule
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab("schedule")}
                        style={{
                          border: 0,
                          background: "transparent",
                          color: "var(--vs-surface-brand)",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Full Calendar
                      </button>
                    </div>

                    {students.length === 0 ? (
                      <p style={{ color: "var(--vs-text-secondary)", fontSize: "0.875rem" }}>
                        No scheduled tuitions yet.
                      </p>
                    ) : (
                      students.slice(0, 4).map((s) => {
                        const doneToday = sessionHistory.some(
                          (h) =>
                            h.studentId === s.studentId &&
                            h.startedAt.startsWith(todayKey) &&
                            h.status === "COMPLETED"
                        );
                        const isLive = activeSession?.studentId === s.studentId;
                        return (
                          <article key={s.studentId} className="vs-schedule-card">
                            <div>
                              <strong style={{ display: "block", fontSize: "0.875rem" }}>
                                {s.fullName} · Class {s.classLevel}
                              </strong>
                              <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                                {s.subjects.join(", ")} · {s.scheduleSummary}
                              </span>
                            </div>
                            <span
                              className={`vs-pill-badge ${
                                doneToday || isLive ? "vs-pill-badge--success" : "vs-pill-badge--soft"
                              }`}
                            >
                              {isLive ? "Live" : doneToday ? "Completed" : "Upcoming"}
                            </span>
                          </article>
                        );
                      })
                    )}
                  </section>

                  <section aria-label="Student enrolment" className="vs-enrol-banner">
                    <div>
                      <h3 style={{ margin: 0, fontSize: "0.875rem", color: "var(--vs-surface-brand)" }}>
                        Enrol a New Student
                      </h3>
                      <p style={{ margin: "0.15rem 0 0", fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                        Sent to Super Admin for approval.
                      </p>
                    </div>
                    <VsButton variant="primary" onClick={() => setEnrollOpen(true)}>
                      <span className="material-symbols-outlined" style={{ fontSize: "15px" }} aria-hidden="true">
                        person_add
                      </span>
                      <span>Add Student</span>
                    </VsButton>
                  </section>
                </>
              ) : null}

              {tab === "schedule" ? (
                <>
                  <h2 style={{ margin: 0 }}>Schedule &amp; Enrolment Requests</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                    {students.length === 0 ? (
                      <VsEmptyState
                        title="No assigned schedule"
                        description="Assigned students and timings appear here."
                      />
                    ) : (
                      students.map((s) => (
                        <div key={s.studentId} className="vs-schedule-card">
                          <div>
                            <strong style={{ display: "block", fontSize: "0.875rem" }}>
                              {s.fullName} ({s.studentId}) · Class {s.classLevel}
                            </strong>
                            <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                              {s.subjects.join(", ")} · {s.scheduleSummary} · {s.fullAddress}
                            </span>
                          </div>
                          <VsButton
                            variant="primary"
                            className="vs-btn-xs"
                            disabled={Boolean(activeSession)}
                            onClick={() => {
                              setSelfieUrl("");
                              setEndingSession(false);
                              setSessionStudent(s);
                            }}
                          >
                            Start
                          </VsButton>
                        </div>
                      ))
                    )}
                  </div>

                  <h3 style={{ margin: 0 }}>Submitted Enrolment Requests ({enrollments.length})</h3>
                  {enrollments.length === 0 ? (
                    <VsEmptyState
                      title="No enrolment requests submitted"
                      description="Use Add Student to propose a student for admin approval."
                      action={
                        <VsButton variant="primary" onClick={() => setEnrollOpen(true)}>
                          Add Student
                        </VsButton>
                      }
                    />
                  ) : (
                    <VsTable
                      caption="My Submitted Enrolment Requests"
                      getRowKey={(r) => r.id}
                      rows={enrollments}
                      columns={[
                        { key: "student", header: "Student", isRowHeader: true, render: (r) => r.studentName },
                        { key: "class", header: "Class", render: (r) => `Class ${r.classLevel}` },
                        {
                          key: "status",
                          header: "Status",
                          render: (r) => (
                            <VsBadge
                              tone={
                                r.status === "APPROVED"
                                  ? "success"
                                  : r.status === "REJECTED" || r.status === "CANCELLED"
                                    ? "danger"
                                    : "warning"
                              }
                            >
                              {r.status}
                            </VsBadge>
                          ),
                        },
                        {
                          key: "action",
                          header: "Action",
                          render: (r) =>
                            r.status === "PENDING" ? (
                              <VsButton variant="secondary" className="vs-btn-xs" onClick={() => handleCancelEnrollment(r.id)}>
                                Cancel
                              </VsButton>
                            ) : r.approvedStudentId ? (
                              <code>{r.approvedStudentId}</code>
                            ) : (
                              <span>{r.rejectionReason ?? "—"}</span>
                            ),
                        },
                      ]}
                    />
                  )}
                </>
              ) : null}

              {tab === "students" ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h2 style={{ margin: 0 }}>Assigned Students ({students.length})</h2>
                    <VsButton variant="primary" className="vs-btn-xs" onClick={() => setEnrollOpen(true)}>
                      Add Student
                    </VsButton>
                  </div>
                  {students.length === 0 ? (
                    <VsEmptyState
                      title="No assigned students yet"
                      description="Submit an enrolment request or wait for Super Admin pairing."
                    />
                  ) : (
                    <VsTable
                      caption="Actively Assigned Students"
                      getRowKey={(s) => s.studentId}
                      rows={students}
                      columns={[
                        { key: "studentId", header: "ID", isRowHeader: true, render: (s) => <code>{s.studentId}</code> },
                        { key: "fullName", header: "Student", render: (s) => `${s.fullName} (Class ${s.classLevel})` },
                        { key: "subjects", header: "Subjects", render: (s) => s.subjects.join(", ") },
                        { key: "address", header: "Address", render: (s) => s.fullAddress },
                        {
                          key: "consent",
                          header: "Consent",
                          render: (s) => {
                            const c = consents.find((x) => x.studentId === s.studentId && x.status === "ACTIVE");
                            return c?.allPartiesConsented ? (
                              <VsBadge tone="success">All Consented</VsBadge>
                            ) : (
                              <VsButton variant="secondary" className="vs-btn-xs" onClick={() => handleTeacherConsent(s.studentId)}>
                                {c?.teacherConsented ? "Awaiting Parent" : "Grant"}
                              </VsButton>
                            );
                          },
                        },
                      ]}
                    />
                  )}
                </>
              ) : null}

              {tab === "attendance" ? (
                <>
                  <h2 style={{ margin: 0 }}>Attendance History ({attendanceList.length})</h2>
                  {attendanceList.length === 0 ? (
                    <VsEmptyState
                      title="No attendance logs yet"
                      description="Start and end a tuition session to log verified attendance."
                    />
                  ) : (
                    <VsTable
                      caption="Teacher Attendance History"
                      getRowKey={(a) => a.id}
                      rows={attendanceList}
                      columns={[
                        { key: "date", header: "Date", isRowHeader: true, render: (a) => a.dateKey },
                        { key: "student", header: "Student", render: (a) => `${a.studentName} (${a.studentId})` },
                        { key: "duration", header: "Duration", render: (a) => `${a.totalDurationMinutes}m` },
                        {
                          key: "status",
                          header: "Status",
                          render: (a) => (
                            <VsBadge tone={a.status === "PRESENT" ? "success" : "warning"}>{a.status}</VsBadge>
                          ),
                        },
                      ]}
                    />
                  )}

                  <h3 style={{ margin: 0 }}>Session Audio Recordings ({recordings.length})</h3>
                  {recordings.length === 0 ? (
                    <VsEmptyState
                      title="No recordings stored"
                      description="Consented mobile session audio recordings appear here."
                    />
                  ) : (
                    <VsTable
                      caption="Recorded Tuition Audio"
                      getRowKey={(r) => r.id}
                      rows={recordings}
                      columns={[
                        { key: "student", header: "Student", isRowHeader: true, render: (r) => `${r.studentName} (${r.studentId})` },
                        { key: "dur", header: "Duration", render: (r) => `${r.durationSeconds}s` },
                        { key: "audio", header: "Audio", render: (r) => <audio controls src={r.audioUrl} /> },
                      ]}
                    />
                  )}
                </>
              ) : null}

              {tab === "profile" ? (
                <>
                  <VsCard>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
                      <VsBadge tone={profile.approvalStatus === "APPROVED" ? "success" : "warning"}>
                        {profile.approvalStatus}
                      </VsBadge>
                      <VsBadge tone="brand">{profile.teacherId}</VsBadge>
                    </div>
                    <h2 style={{ margin: 0 }}>Approved Scope</h2>
                    <p style={{ fontSize: "0.875rem" }}>
                      <strong>Subjects:</strong> {profile.subjects.join(", ")}
                      <br />
                      <strong>Classes:</strong> {profile.classesTaught.map((c) => `Class ${c}`).join(", ")}
                      <br />
                      <strong>Locations:</strong> {profile.preferredTeachingLocations.join(", ")}
                    </p>
                    <VsButton
                      variant="secondary"
                      onClick={async () => {
                        await logout();
                        router.push("/login");
                      }}
                    >
                      Sign Out
                    </VsButton>
                  </VsCard>

                  <VsCard>
                    <h3 style={{ marginTop: 0 }}>Update Profile</h3>
                    <form onSubmit={handleSaveProfile}>
                      <VsInput label="Phone Number" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                      <VsInput label="Residential Area" required value={residentialArea} onChange={(e) => setResidentialArea(e.target.value)} />
                      <VsInput label="Qualification" required value={qualification} onChange={(e) => setQualification(e.target.value)} />
                      <VsInput label="Institution" required value={institution} onChange={(e) => setInstitution(e.target.value)} />
                      <VsInput label="Teaching Experience (Years)" inputMode="numeric" required value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} />
                      <VsInput label="Expected Monthly Fee (INR)" inputMode="numeric" required value={expectedMonthlyFee} onChange={(e) => setExpectedMonthlyFee(e.target.value)} />
                      <VsButton type="submit" variant="primary" isLoading={saving}>
                        Save Profile
                      </VsButton>
                    </form>
                  </VsCard>
                </>
              ) : null}
            </>
          ) : null}
        </main>

        <nav aria-label="Teacher bottom navigation" className="vs-stitch-bottom-nav">
          <ul className="vs-stitch-bottom-list">
            {(
              [
                { id: "home", label: "Home", icon: "home" },
                { id: "schedule", label: "Schedule", icon: "calendar_today" },
                { id: "students", label: "Students", icon: "groups" },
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

        <VsDialog open={enrollOpen} title="Enrol a New Student" onClose={() => setEnrollOpen(false)}>
          <form onSubmit={handleSubmitEnrollment}>
            <VsInput label="Student Full Name" required value={enrollForm.studentName} onChange={(e) => setEnrollForm((p) => ({ ...p, studentName: e.target.value }))} />
            <CloudinaryImageUpload
              label="Student Profile Photo"
              folder="profiles"
              required
              value={enrollForm.profilePhotoUrl}
              onChange={(url) => setEnrollForm((p) => ({ ...p, profilePhotoUrl: url }))}
            />
            <div className="vs-field">
              <label className="vs-label" htmlFor="enroll-class">
                Academic Class
              </label>
              <select
                id="enroll-class"
                className="vs-input"
                value={enrollForm.classLevel}
                onChange={(e) => setEnrollForm((p) => ({ ...p, classLevel: e.target.value }))}
              >
                {CLASS_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Class {lvl}
                  </option>
                ))}
              </select>
            </div>
            <fieldset style={{ marginBottom: "1rem", borderRadius: 10, padding: "0.75rem" }}>
              <legend>Subjects</legend>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
                {ALL_SUBJECTS.map((subj) => (
                  <label key={subj} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                    <input
                      type="checkbox"
                      checked={enrollSubjects.includes(subj)}
                      onChange={(e) =>
                        setEnrollSubjects((prev) =>
                          e.target.checked ? [...prev, subj] : prev.filter((x) => x !== subj)
                        )
                      }
                    />
                    <span>{subj}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <VsInput label="Parent / Guardian Name" required value={enrollForm.parentName} onChange={(e) => setEnrollForm((p) => ({ ...p, parentName: e.target.value }))} />
            <VsInput label="Parent Phone Number" type="tel" required value={enrollForm.parentPhone} onChange={(e) => setEnrollForm((p) => ({ ...p, parentPhone: e.target.value }))} />
            <VsInput label="Residential Area" required value={enrollForm.residentialArea} onChange={(e) => setEnrollForm((p) => ({ ...p, residentialArea: e.target.value }))} />
            <VsInput label="Student Full Address" required value={enrollForm.studentAddress} onChange={(e) => setEnrollForm((p) => ({ ...p, studentAddress: e.target.value }))} />
            <ScheduleSlotPicker
              label="Preferred Days & Time Slots"
              value={enrollForm.preferredTuitionTiming}
              onChange={(val) => setEnrollForm((p) => ({ ...p, preferredTuitionTiming: val }))}
            />
            <VsInput label="Proposed Monthly Fee (INR)" inputMode="numeric" required value={enrollForm.monthlyFee} onChange={(e) => setEnrollForm((p) => ({ ...p, monthlyFee: e.target.value }))} />
            <VsInput label="Additional Notes (optional)" value={enrollForm.notes} onChange={(e) => setEnrollForm((p) => ({ ...p, notes: e.target.value }))} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <VsButton variant="secondary" onClick={() => setEnrollOpen(false)}>
                Cancel
              </VsButton>
              <VsButton type="submit" variant="primary" isLoading={submittingEnroll}>
                Submit for Admin Approval
              </VsButton>
            </div>
          </form>
        </VsDialog>

        <VsDialog
          open={Boolean(sessionStudent) || endingSession}
          title={
            endingSession && activeSession
              ? `END TUITION · ${activeSession.studentName}`
              : sessionStudent
                ? `START TUITION · ${sessionStudent.fullName}`
                : "Tuition Verification"
          }
          onClose={() => {
            setSessionStudent(null);
            setEndingSession(false);
          }}
        >
          <form onSubmit={handleStartOrEndSession}>
            <p style={{ color: "var(--vs-text-secondary)" }}>
              1. Capture a live verification selfie (uploaded securely to Cloudinary).
              <br />
              2. Allow browser/device GPS location for proximity verification.
            </p>
            <div className="vs-field">
              <label className="vs-label" htmlFor="session-selfie">
                Verification Selfie (Camera Capture)
              </label>
              <input
                id="session-selfie"
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleSelfieUpload}
                disabled={uploadingSelfie}
              />
              {uploadingSelfie ? <span className="vs-hint">Uploading verification selfie…</span> : null}
              {selfieUrl ? <span className="vs-hint">Photo ready: {selfieUrl}</span> : null}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <VsButton
                variant="secondary"
                onClick={() => {
                  setSessionStudent(null);
                  setEndingSession(false);
                }}
              >
                Cancel
              </VsButton>
              <VsButton type="submit" variant="primary" disabled={!selfieUrl || uploadingSelfie} isLoading={sessionSubmitting}>
                {endingSession ? "Confirm END TUITION" : "Confirm START TUITION"}
              </VsButton>
            </div>
          </form>
        </VsDialog>
      </div>
    </RoleGuard>
  );
}
