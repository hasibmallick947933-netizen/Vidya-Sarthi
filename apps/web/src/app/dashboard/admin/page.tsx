"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AdminAnalyticsDTO,
  AdminOverviewStats,
  AssignmentSummaryDTO,
  AttendanceRecordDTO,
  AttendanceStatus,
  CLASS_LEVELS,
  ComplaintDTO,
  EnrollmentRequestDTO,
  PaymentSummary,
  RecordingDTO,
  SUBJECTS_CLASSES_11_TO_12,
  SUBJECTS_CLASSES_1_TO_10,
  TeacherAdminDetail,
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

type AdminSection =
  | "overview"
  | "teachers"
  | "students"
  | "approvals"
  | "sessions"
  | "attendance"
  | "recordings"
  | "reports"
  | "settings";

interface StudentRow {
  _id: string;
  studentId: string;
  fullName: string;
  profilePhotoUrl?: string;
  classLevel: number;
  subjects: string[];
  parentName: string;
  parentPhone: string;
  residentialArea: string;
  fullAddress?: string;
  monthlyFee: number;
}

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: {
    title: "Platform Overview",
    subtitle: "Home Tuition Network · Real-time Operations",
  },
  teachers: {
    title: "Teachers Directory",
    subtitle: "Provision accounts, verify qualifications, and manage access",
  },
  students: {
    title: "Students & Assignments",
    subtitle: "Enrol students directly, reset passwords, and manage teacher pairings",
  },
  approvals: {
    title: "Enrolment Approvals",
    subtitle: "Mandatory administrative review for teacher and parent requests",
  },
  sessions: {
    title: "Live Tuition Sessions",
    subtitle: "Active sessions with verification selfies and GPS proximity",
  },
  attendance: {
    title: "Attendance Verification",
    subtitle: "Monitor session logs, anti-abuse flags, and audited corrections",
  },
  recordings: {
    title: "Audio Recordings",
    subtitle: "Consent-gated session audio playback and retention control",
  },
  reports: {
    title: "Fees & Analytics Reports",
    subtitle: "Monthly invoices, receipt verification, and attendance metrics",
  },
  settings: {
    title: "Settings & Support",
    subtitle: "Academic subjects catalog and support complaint resolution",
  },
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, getIdToken, logout } = useAuth();

  const [section, setSection] = useState<AdminSection>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [teachers, setTeachers] = useState<TeacherAdminDetail[]>([]);
  const [totalTeachersCount, setTotalTeachersCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [actionMessage, setActionMessage] = useState<string | undefined>();

  // Register Teacher modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formState, setFormState] = useState({
    fullName: "",
    email: "",
    phone: "",
    residentialArea: "",
    fullAddress: "",
    qualification: "",
    institution: "",
    teachingExperienceYears: "2",
    preferredTeachingLocations: "",
    expectedMonthlyFee: "3000",
    initialPassword: "",
    sendInvite: true,
    profilePhotoUrl: "",
  });
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(["Mathematics"]);
  const [selectedClasses, setSelectedClasses] = useState<number[]>([9, 10]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Manage Teacher & User Password Recovery
  const [activeTeacher, setActiveTeacher] = useState<TeacherAdminDetail | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [updatingTeacher, setUpdatingTeacher] = useState(false);
  const [tempResetPassword, setTempResetPassword] = useState("");
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);

  // Enrolments, Students & Assignments
  const [enrollments, setEnrollments] = useState<EnrollmentRequestDTO[]>([]);
  const [assignments, setAssignments] = useState<AssignmentSummaryDTO[]>([]);
  const [studentsList, setStudentsList] = useState<StudentRow[]>([]);
  const [reviewEnrollment, setReviewEnrollment] = useState<EnrollmentRequestDTO | null>(null);
  const [reviewEmail, setReviewEmail] = useState("");
  const [reviewPassword, setReviewPassword] = useState("");
  const [reviewReason, setReviewReason] = useState("");
  const [reassignTarget, setReassignTarget] = useState<AssignmentSummaryDTO | null>(null);
  const [newTeacherId, setNewTeacherId] = useState("");

  // Admin direct student enrolment modal
  const [enrolStudentOpen, setEnrolStudentOpen] = useState(false);
  const [enrollingStudent, setEnrollingStudent] = useState(false);
  const [studentForm, setStudentForm] = useState({
    studentName: "",
    profilePhotoUrl: "",
    classLevel: "9",
    parentName: "",
    parentPhone: "",
    residentialArea: "",
    studentAddress: "",
    preferredTuitionTiming: "Mon/Wed/Fri 5:30 PM",
    monthlyFee: "3000",
    teacherId: "",
    studentEmail: "",
    initialPassword: "",
    sendInvite: true,
  });
  const [studentSubjects, setStudentSubjects] = useState<string[]>(["Mathematics"]);

  // Attendance, Recordings, Fees, Complaints & Analytics
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecordDTO[]>([]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<AttendanceRecordDTO | null>(null);
  const [adjustStatus, setAdjustStatus] = useState<AttendanceStatus>("PRESENT");
  const [adjustReason, setAdjustReason] = useState("");
  const [recordings, setRecordings] = useState<RecordingDTO[]>([]);
  const [payments, setPayments] = useState<PaymentSummary[]>([]);
  const [complaints, setComplaints] = useState<ComplaintDTO[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalyticsDTO | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoiceStudentId, setInvoiceStudentId] = useState("");
  const [invoiceMonth, setInvoiceMonth] = useState(new Date().toISOString().slice(0, 7));
  const [invoiceAmount, setInvoiceAmount] = useState("3000");
  const [resolveTarget, setResolveTarget] = useState<ComplaintDTO | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");
  const [newSubjName, setNewSubjName] = useState("");
  const [newSubjCode, setNewSubjCode] = useState("");

  const fetchData = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoading(true);
    setError(undefined);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "10",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter !== "ALL" ? { approvalStatus: statusFilter } : {}),
      });

      const [
        overview,
        list,
        enrollList,
        assignList,
        attList,
        recList,
        payList,
        compList,
        analyticsData,
        stuList,
      ] = await Promise.all([
        apiRequest<{ stats: AdminOverviewStats }>("/admin/overview", { token }),
        apiRequest<{ items: TeacherAdminDetail[]; total: number }>(
          `/admin/teachers?${qs.toString()}`,
          { token }
        ),
        apiRequest<{ items: EnrollmentRequestDTO[] }>("/admin/enrollments?limit=30", { token }),
        apiRequest<{ items: AssignmentSummaryDTO[] }>("/admin/assignments", { token }),
        apiRequest<{ items: AttendanceRecordDTO[] }>(
          `/admin/attendance?limit=30${flaggedOnly ? "&flaggedOnly=true" : ""}`,
          { token }
        ),
        apiRequest<{ items: RecordingDTO[] }>("/recordings", { token }),
        apiRequest<{ items: PaymentSummary[] }>("/admin/payments", { token }),
        apiRequest<{ items: ComplaintDTO[] }>("/admin/complaints", { token }),
        apiRequest<AdminAnalyticsDTO>("/admin/analytics", { token }),
        apiRequest<{ items: StudentRow[] }>("/admin/students", { token }),
      ]);
      setStats(overview.stats);
      setTeachers(list.items);
      setTotalTeachersCount(list.total);
      setEnrollments(enrollList.items);
      setAssignments(assignList.items);
      setAttendanceRecords(attList.items);
      setRecordings(recList.items);
      setPayments(payList.items);
      setComplaints(compList.items);
      setAnalytics(analyticsData);
      setStudentsList(stuList.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, [flaggedOnly, getIdToken, page, search, statusFilter]);

  useEffect(() => {
    if (user?.role === "ADMIN") {
      fetchData();
    }
  }, [user, fetchData]);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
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
        body: JSON.stringify({ folder: "profiles", resourceType: "image" }),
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
        throw new Error(uploaded.error?.message ?? "Cloudinary upload failed.");
      }
      setFormState((prev) => ({ ...prev, profilePhotoUrl: uploaded.secure_url! }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleCreateTeacher(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(undefined);
    setActionMessage(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");

      const payload = {
        fullName: formState.fullName,
        email: formState.email,
        phone: formState.phone,
        residentialArea: formState.residentialArea,
        fullAddress: formState.fullAddress,
        qualification: formState.qualification,
        institution: formState.institution,
        teachingExperienceYears: Number(formState.teachingExperienceYears) || 0,
        subjects: selectedSubjects,
        classesTaught: selectedClasses,
        preferredTeachingLocations: formState.preferredTeachingLocations
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        expectedMonthlyFee: Number(formState.expectedMonthlyFee) || 0,
        ...(formState.profilePhotoUrl ? { profilePhotoUrl: formState.profilePhotoUrl } : {}),
        ...(formState.initialPassword.trim()
          ? { initialPassword: formState.initialPassword.trim() }
          : {}),
        sendInvite: formState.sendInvite,
      };

      const created = await apiRequest<{
        teacher: TeacherAdminDetail;
        inviteLink?: string;
      }>("/admin/teachers", {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      });

      setActionMessage(
        `Created ${created.teacher.teacherId} (${created.teacher.fullName}).${
          created.inviteLink ? ` Invite link: ${created.inviteLink}` : ""
        }`
      );
      setCreateOpen(false);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register teacher.");
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusTransition(
    teacherId: string,
    approvalStatus: "APPROVED" | "REJECTED" | "SUSPENDED"
  ) {
    setUpdatingTeacher(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");
      await apiRequest(`/admin/teachers/${teacherId}/status`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ approvalStatus, reason: statusReason || undefined }),
      });
      setActionMessage(`Updated ${teacherId} status to ${approvalStatus}.`);
      setActiveTeacher(null);
      setStatusReason("");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update teacher status.");
    } finally {
      setUpdatingTeacher(false);
    }
  }

  async function handleResetPassword(loginId: string, newPassword?: string) {
    setUpdatingTeacher(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");
      const res = await apiRequest<{
        mode: "DIRECT_PASSWORD_SET" | "RESET_LINK";
        resetLink?: string;
      }>(`/admin/users/${loginId}/reset-password`, {
        method: "POST",
        token,
        body: JSON.stringify(
          newPassword?.trim()
            ? { newPassword: newPassword.trim(), requireChangeOnNextLogin: true }
            : {}
        ),
      });
      setActionMessage(
        res.mode === "DIRECT_PASSWORD_SET"
          ? `Temporary password set for ${loginId}. They will be asked to change it on next login.`
          : `Password reset link for ${loginId}: ${res.resetLink}`
      );
      setTempResetPassword("");
      setResetTargetId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not initiate password reset.");
    } finally {
      setUpdatingTeacher(false);
    }
  }

  async function handleQuickApproveEnrollment(reqItem: EnrollmentRequestDTO) {
    setUpdatingTeacher(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<{
        studentId?: string;
        studentEmail?: string;
        inviteLink?: string;
      }>(`/admin/enrollments/${reqItem.id}/review`, {
        method: "POST",
        token,
        body: JSON.stringify({ decision: "APPROVE", sendInvite: true }),
      });
      setActionMessage(
        `Approved ${reqItem.studentName}! Student ID ${res.studentId} (${res.studentEmail}) activated. Set a password anytime in Students → Reset Password.${
          res.inviteLink ? ` Invite link: ${res.inviteLink}` : ""
        }`
      );
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve enrolment.");
    } finally {
      setUpdatingTeacher(false);
    }
  }

  async function handleReviewEnrollment(decision: "APPROVE" | "REJECT") {
    if (!reviewEnrollment) return;
    setUpdatingTeacher(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await apiRequest<{
        studentId?: string;
        studentEmail?: string;
        inviteLink?: string;
      }>(`/admin/enrollments/${reviewEnrollment.id}/review`, {
        method: "POST",
        token,
        body: JSON.stringify({
          decision,
          ...(decision === "APPROVE" && reviewEmail.trim()
            ? { studentEmail: reviewEmail.trim() }
            : {}),
          ...(decision === "APPROVE" && reviewPassword.trim()
            ? { initialPassword: reviewPassword.trim() }
            : {}),
          ...(decision === "REJECT" && reviewReason.trim()
            ? { rejectionReason: reviewReason.trim() }
            : {}),
          sendInvite: decision === "APPROVE" && !reviewPassword.trim(),
        }),
      });
      setActionMessage(
        decision === "APPROVE"
          ? `Approved! Student ID ${res.studentId} (${res.studentEmail}) created and assigned.${
              res.inviteLink ? ` Invite link: ${res.inviteLink}` : ""
            }`
          : `Enrolment request for ${reviewEnrollment.studentName} rejected.`
      );
      setReviewEnrollment(null);
      setReviewEmail("");
      setReviewPassword("");
      setReviewReason("");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to review enrolment.");
    } finally {
      setUpdatingTeacher(false);
    }
  }

  async function handleReassignTeacher(e: React.FormEvent) {
    e.preventDefault();
    if (!reassignTarget) return;
    setUpdatingTeacher(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/admin/assignments/${reassignTarget.id}/reassign`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ newTeacherId }),
      });
      setActionMessage(`Reassigned ${reassignTarget.studentId} to ${newTeacherId.toUpperCase()}.`);
      setReassignTarget(null);
      setNewTeacherId("");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reassign teacher.");
    } finally {
      setUpdatingTeacher(false);
    }
  }

  async function handleAdminEnrolStudent(e: React.FormEvent) {
    e.preventDefault();
    setEnrollingStudent(true);
    setError(undefined);
    setActionMessage(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");

      const created = await apiRequest<{
        studentId: string;
        studentEmail: string;
        inviteLink?: string;
        assignedTeacherId?: string;
      }>("/admin/students", {
        method: "POST",
        token,
        body: JSON.stringify({
          studentName: studentForm.studentName,
          ...(studentForm.profilePhotoUrl.trim()
            ? { profilePhotoUrl: studentForm.profilePhotoUrl.trim() }
            : {}),
          classLevel: Number(studentForm.classLevel),
          subjects: studentSubjects,
          parentName: studentForm.parentName,
          parentPhone: studentForm.parentPhone,
          residentialArea: studentForm.residentialArea,
          studentAddress: studentForm.studentAddress,
          preferredTuitionTiming: studentForm.preferredTuitionTiming,
          monthlyFee: Number(studentForm.monthlyFee) || 0,
          ...(studentForm.teacherId.trim() ? { teacherId: studentForm.teacherId.trim() } : {}),
          ...(studentForm.studentEmail.trim()
            ? { studentEmail: studentForm.studentEmail.trim() }
            : {}),
          ...(studentForm.initialPassword.trim()
            ? { initialPassword: studentForm.initialPassword.trim() }
            : {}),
          sendInvite: studentForm.sendInvite,
        }),
      });

      setActionMessage(
        `Enrolled ${created.studentId} (${created.studentEmail})${
          created.assignedTeacherId ? ` · Assigned to ${created.assignedTeacherId}` : ""
        }.${created.inviteLink ? ` Invite link: ${created.inviteLink}` : ""}`
      );
      setEnrolStudentOpen(false);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enrol student.");
    } finally {
      setEnrollingStudent(false);
    }
  }

  async function handleAdjustAttendance(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setUpdatingTeacher(true);
    setError(undefined);
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/admin/attendance/${adjustTarget.id}`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ status: adjustStatus, adjustmentReason: adjustReason }),
      });
      setActionMessage(`Updated attendance for ${adjustTarget.studentName} to ${adjustStatus}.`);
      setAdjustTarget(null);
      setAdjustReason("");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update attendance.");
    } finally {
      setUpdatingTeacher(false);
    }
  }

  async function handleToggleRecordingAccess(rec: RecordingDTO) {
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/admin/recordings/${rec.id}/retention`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ allowStudentParentAccess: !rec.allowStudentParentAccess }),
      });
      setActionMessage(`Updated playback access for recording ${rec.id}.`);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update recording access.");
    }
  }

  async function handleDeleteRecording(id: string) {
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/admin/recordings/${id}`, { method: "DELETE", token });
      setActionMessage("Recording deleted and logged.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete recording.");
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest("/admin/payments/generate", {
        method: "POST",
        token,
        body: JSON.stringify({
          studentId: invoiceStudentId,
          billingMonth: invoiceMonth,
          amount: Number(invoiceAmount) || 0,
        }),
      });
      setInvoiceOpen(false);
      setActionMessage(`Invoice generated for ${invoiceStudentId.toUpperCase()} (${invoiceMonth}).`);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create fee invoice.");
    }
  }

  async function handleMarkPaymentPaid(paymentId: string) {
    try {
      const token = await getIdToken();
      if (!token) return;
      const updated = await apiRequest<PaymentSummary>(`/admin/payments/${paymentId}/status`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ status: "PAID", provider: "MANUAL" }),
      });
      setActionMessage(`Verified payment! Receipt: ${updated.receiptNumber}`);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark payment paid.");
    }
  }

  async function handleResolveComplaint(e: React.FormEvent) {
    e.preventDefault();
    if (!resolveTarget) return;
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest(`/admin/complaints/${resolveTarget.id}`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ status: "RESOLVED", resolutionNotes: resolveNotes }),
      });
      setResolveTarget(null);
      setResolveNotes("");
      setActionMessage("Complaint marked RESOLVED and user notified.");
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resolve complaint.");
    }
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    try {
      const token = await getIdToken();
      if (!token) return;
      await apiRequest("/admin/subjects", {
        method: "POST",
        token,
        body: JSON.stringify({
          name: newSubjName,
          code: newSubjCode,
          classLevels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
          isActive: true,
        }),
      });
      setNewSubjName("");
      setNewSubjCode("");
      setActionMessage("Academic subject saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add subject.");
    }
  }

  const pendingEnrollments = enrollments.filter((e) => e.status === "PENDING");
  const totalPendingApprovals = pendingEnrollments.length + (stats?.pendingTeachers ?? 0);
  const liveSessions = attendanceRecords.filter((r) => !r.endedAt);

  const navItems: Array<{ id: AdminSection; label: string; icon: string; count?: number }> = [
    { id: "overview", label: "Overview", icon: "dashboard" },
    { id: "teachers", label: "Teachers", icon: "co_present" },
    { id: "students", label: "Students", icon: "groups" },
    {
      id: "approvals",
      label: "Enrolment Approvals",
      icon: "fact_check",
      count: totalPendingApprovals || undefined,
    },
    {
      id: "sessions",
      label: "Live Sessions",
      icon: "cast_for_education",
      count: stats?.activeSessionsCount || undefined,
    },
    { id: "attendance", label: "Attendance", icon: "event_available" },
    { id: "recordings", label: "Audio Recordings", icon: "mic" },
    { id: "reports", label: "Reports", icon: "bar_chart" },
    { id: "settings", label: "Settings", icon: "settings" },
  ];

  const todayFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const initials = (user?.fullName ?? "VS")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <RoleGuard allowedRoles={["ADMIN"]}>
      <div className="vs-admin-shell">
        <aside className={`vs-admin-sidebar ${mobileNavOpen ? "" : "is-collapsed"}`}>
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.5rem",
              }}
            >
              <Link href="/" className="vs-admin-brand">
                <span className="vs-admin-brand-icon" aria-hidden="true">
                  <img src="/images/vidya-sarthi-logo.jpg" alt="" />
                </span>
                <div>
                  <strong
                    className="font-headline"
                    style={{ display: "block", fontSize: "1.25rem", lineHeight: 1.2 }}
                  >
                    Vidya Sarthi
                  </strong>
                  <span style={{ fontSize: "0.75rem", color: "var(--vs-surface-accent)" }}>
                    Super Admin
                  </span>
                </div>
              </Link>
              <button
                type="button"
                className="vs-btn vs-btn--secondary vs-btn-xs vs-mobile-drawer-btn"
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen((prev) => !prev)}
              >
                {mobileNavOpen ? "Close" : "Menu"}
              </button>
            </div>

            <nav aria-label="Super Admin navigation">
              <ul className="vs-admin-nav-list">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="vs-admin-nav-btn"
                      aria-current={section === item.id ? "page" : undefined}
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "18px" }} aria-hidden="true">
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </span>
                      {typeof item.count === "number" ? (
                        <span className="vs-admin-count-pill">{item.count}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="vs-admin-user-footer">
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
              <span className="vs-admin-avatar" aria-hidden="true">
                {initials || "AD"}
              </span>
              <div style={{ minWidth: 0 }}>
                <strong
                  style={{
                    display: "block",
                    fontSize: "0.875rem",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {user?.fullName ?? "Platform Director"}
                </strong>
                <span style={{ fontSize: "0.75rem", color: "var(--vs-surface-accent)" }}>
                  {user?.uniqueLoginId ?? "ADM0001"}
                </span>
              </div>
            </div>
            <VsButton
              variant="secondary"
              className="vs-btn-xs"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
            >
              Sign Out
            </VsButton>
          </div>
        </aside>

        <main id="main-content" tabIndex={-1} className="vs-admin-main">
          <header className="vs-admin-topbar">
            <div>
              <h1
                className="font-headline"
                style={{
                  margin: 0,
                  fontSize: "2rem",
                  lineHeight: "2.5rem",
                  color: "var(--vs-surface-brand)",
                }}
              >
                {SECTION_META[section].title}
              </h1>
              <p style={{ margin: "0.2rem 0 0", fontSize: "0.875rem", color: "var(--vs-text-secondary)" }}>
                {todayFormatted} · {SECTION_META[section].subtitle}
              </p>
            </div>

            <div className="vs-admin-topbar-actions">
              <form
                className="vs-admin-search-wrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  setPage(1);
                  setSection("teachers");
                  fetchData();
                }}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  search
                </span>
                <input
                  type="search"
                  aria-label="Search teachers or students"
                  placeholder="Search teachers, students..."
                  className="vs-admin-search-pill"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </form>

              <Link
                href="/notifications"
                className="vs-icon-circle-btn"
                aria-label={`Notifications (${analytics?.unreadAdminNotifications ?? 0} unread)`}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  notifications
                </span>
                {(analytics?.unreadAdminNotifications ?? 0) > 0 ? (
                  <span className="vs-notif-dot" aria-hidden="true" />
                ) : null}
              </Link>

              <VsButton variant="secondary" onClick={() => setEnrolStudentOpen(true)}>
                <span className="material-symbols-outlined" style={{ fontSize: "16px" }} aria-hidden="true">
                  school
                </span>
                <span>Enrol Student</span>
              </VsButton>

              <VsButton variant="primary" onClick={() => setCreateOpen(true)}>
                <span className="material-symbols-outlined" style={{ fontSize: "16px" }} aria-hidden="true">
                  person_add
                </span>
                <span>Add Teacher</span>
              </VsButton>
            </div>
          </header>

          {error ? (
            <VsAlert tone="danger" title="Action error">
              {error}
            </VsAlert>
          ) : null}

          {actionMessage ? (
            <VsAlert tone="success" title="Updated">
              {actionMessage}
            </VsAlert>
          ) : null}

          {loading ? (
            <VsLoadingState label="Loading Super Admin workspace…" />
          ) : (
            <>
              {section === "overview" && stats ? (
                <>
                  <section aria-label="Key metrics" className="vs-kpi-grid">
                    <article className="vs-kpi-card">
                      <div className="vs-kpi-head">
                        <p className="vs-kpi-label">Total Teachers</p>
                        <span className="material-symbols-outlined" style={{ color: "var(--vs-surface-brand)" }} aria-hidden="true">
                          co_present
                        </span>
                      </div>
                      <div>
                        <p className="vs-kpi-value">{stats.totalTeachers}</p>
                        <p className="vs-kpi-sub">{stats.activeTeachers} verified active</p>
                      </div>
                    </article>

                    <article className="vs-kpi-card">
                      <div className="vs-kpi-head">
                        <p className="vs-kpi-label">Total Students</p>
                        <span className="material-symbols-outlined" style={{ color: "var(--vs-surface-brand)" }} aria-hidden="true">
                          groups
                        </span>
                      </div>
                      <div>
                        <p className="vs-kpi-value">{stats.totalStudents}</p>
                        <p className="vs-kpi-sub">Classes 1–12 enrolled</p>
                      </div>
                    </article>

                    <article className="vs-kpi-card vs-kpi-card--highlight">
                      <div className="vs-kpi-head">
                        <p className="vs-kpi-label">Pending Approvals</p>
                        <span className="material-symbols-outlined" style={{ color: "var(--vs-on-honey-tint)" }} aria-hidden="true">
                          pending_actions
                        </span>
                      </div>
                      <div>
                        <p className="vs-kpi-value">{totalPendingApprovals}</p>
                        <p className="vs-kpi-sub">
                          {pendingEnrollments.length} students · {stats.pendingTeachers} teachers
                        </p>
                      </div>
                    </article>

                    <article className="vs-kpi-card">
                      <div className="vs-kpi-head">
                        <p className="vs-kpi-label">Active Sessions</p>
                        <span className="material-symbols-outlined" style={{ color: "var(--vs-status-success-border)" }} aria-hidden="true">
                          cast_for_education
                        </span>
                      </div>
                      <div>
                        <p className="vs-kpi-value">{stats.activeSessionsCount}</p>
                        <p className="vs-kpi-sub">{stats.totalSessions} total logged</p>
                      </div>
                    </article>

                    <article className="vs-kpi-card">
                      <div className="vs-kpi-head">
                        <p className="vs-kpi-label">Attendance Rate</p>
                        <span className="material-symbols-outlined" style={{ color: "var(--vs-surface-brand)" }} aria-hidden="true">
                          event_available
                        </span>
                      </div>
                      <div>
                        <p className="vs-kpi-value">{stats.attendanceRatePercent}%</p>
                        <p className="vs-kpi-sub">Today: {stats.todayAttendanceCount} sessions</p>
                      </div>
                    </article>
                  </section>

                  <div className="vs-overview-split">
                    <section>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "1rem",
                          marginBottom: "1rem",
                          flexWrap: "wrap",
                        }}
                      >
                        <div>
                          <h2 style={{ margin: 0, fontSize: "1.5rem" }}>
                            Student Enrolment Approvals
                          </h2>
                          <p style={{ margin: "0.2rem 0 0", color: "var(--vs-text-secondary)", fontSize: "0.75rem" }}>
                            Students enrolled by teachers require your approval before sessions can begin.
                          </p>
                        </div>
                        <VsButton variant="secondary" onClick={() => setSection("approvals")}>
                          View All ({pendingEnrollments.length})
                        </VsButton>
                      </div>

                      {pendingEnrollments.length === 0 ? (
                        <VsEmptyState
                          title="No pending enrolment approvals"
                          description="All submitted student enrolment requests have been reviewed."
                        />
                      ) : (
                        <VsTable
                          caption="Pending Student Enrolment Approvals"
                          getRowKey={(r) => r.id}
                          rows={pendingEnrollments.slice(0, 6)}
                          columns={[
                            {
                              key: "student",
                              header: "Student",
                              isRowHeader: true,
                              render: (r) => (
                                <div>
                                  <strong style={{ display: "block", fontSize: "0.875rem" }}>
                                    {r.studentName}
                                  </strong>
                                  <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)", fontWeight: 400 }}>
                                    {r.residentialArea} · {new Date(r.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                              ),
                            },
                            {
                              key: "classSubjects",
                              header: "Class & Subjects",
                              render: (r) => `Class ${r.classLevel} · ${r.subjects.join(", ")}`,
                            },
                            {
                              key: "teacher",
                              header: "Enrolled By",
                              render: (r) => r.proposedTeacherName ?? r.proposedTeacherId,
                            },
                            {
                              key: "action",
                              header: "Action",
                              render: (r) => (
                                <div style={{ display: "inline-flex", gap: "0.35rem", flexWrap: "wrap" }}>
                                  <VsButton
                                    variant="primary"
                                    className="vs-btn-xs"
                                    isLoading={updatingTeacher}
                                    onClick={() => handleQuickApproveEnrollment(r)}
                                  >
                                    Approve
                                  </VsButton>
                                  <VsButton
                                    variant="secondary"
                                    className="vs-btn-xs"
                                    onClick={() => setReviewEnrollment(r)}
                                  >
                                    Review
                                  </VsButton>
                                </div>
                              ),
                            },
                          ]}
                        />
                      )}
                    </section>

                    <section>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "0.5rem",
                          marginBottom: "1rem",
                        }}
                      >
                        <h2 style={{ margin: 0, fontSize: "1.5rem" }}>Live Sessions</h2>
                        <span className="vs-pill-badge vs-pill-badge--success">
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 9999,
                              background: "var(--vs-status-success-border)",
                            }}
                            aria-hidden="true"
                          />
                          {liveSessions.length} Active
                        </span>
                      </div>

                      {liveSessions.length === 0 ? (
                        <VsCard>
                          <p style={{ margin: 0, color: "var(--vs-text-secondary)", fontSize: "0.875rem" }}>
                            No live tuition sessions in progress right now. Completed logs are under
                            Attendance.
                          </p>
                        </VsCard>
                      ) : (
                        liveSessions.slice(0, 5).map((s) => {
                          const awaitingPhoto = !s.endPhotoUrl && !s.locationVerified;
                          return (
                            <article
                              key={s.id}
                              className={`vs-live-session-card ${awaitingPhoto ? "vs-live-session-card--alert" : ""}`}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "flex-start",
                                  gap: "0.5rem",
                                }}
                              >
                                <div>
                                  <h3 style={{ margin: 0, fontSize: "0.875rem" }}>
                                    {s.teacherName} → {s.studentName}
                                  </h3>
                                  <p style={{ margin: "0.15rem 0 0", fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
                                    Started {new Date(s.startedAt).toLocaleTimeString()} ·{" "}
                                    {s.startDistanceMeters ?? 0}m
                                  </p>
                                </div>
                                <span
                                  className={`vs-pill-badge ${
                                    s.endPhotoUrl ? "vs-pill-badge--success" : "vs-pill-badge--berry-solid"
                                  }`}
                                >
                                  {s.endPhotoUrl ? "2/2 Photos" : "1/2 Photos"}
                                </span>
                              </div>
                              <div className="vs-live-session-footer">
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.3rem",
                                    fontSize: "0.75rem",
                                    color: awaitingPhoto
                                      ? "var(--vs-on-berry-tint)"
                                      : "var(--vs-text-secondary)",
                                  }}
                                >
                                  <span
                                    className="material-symbols-outlined"
                                    style={{
                                      fontSize: "15px",
                                      color: awaitingPhoto
                                        ? "var(--vs-on-berry-tint)"
                                        : "var(--vs-surface-brand)",
                                    }}
                                    aria-hidden="true"
                                  >
                                    {s.endPhotoUrl ? "mic" : "photo_camera"}
                                  </span>
                                  <span>
                                    {s.locationVerified
                                      ? "Geofence verified"
                                      : "Awaiting end check-out"}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdjustTarget(s);
                                    setAdjustStatus(s.status);
                                    setAdjustReason(s.adjustmentReason ?? "");
                                  }}
                                  style={{
                                    border: 0,
                                    background: "transparent",
                                    padding: 0,
                                    fontSize: "0.75rem",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    color: awaitingPhoto
                                      ? "var(--vs-berry-deep)"
                                      : "var(--vs-surface-brand)",
                                  }}
                                >
                                  {awaitingPhoto ? "Inspect" : "Inspect"}
                                </button>
                              </div>
                            </article>
                          );
                        })
                      )}
                    </section>
                  </div>
                </>
              ) : null}

              {section === "teachers" ? (
                <>
                  <div style={{ marginBottom: "1.25rem" }}>
                    <VsCard>
                      <search>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            setPage(1);
                            fetchData();
                          }}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                            gap: "1rem",
                            alignItems: "end",
                          }}
                        >
                          <VsInput
                            label="Search Teachers"
                            name="search"
                            type="search"
                            hint="Name, TCH ID, email, or area"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                          />

                          <div className="vs-field">
                            <label className="vs-label" htmlFor="status-filter">
                              Approval Status
                            </label>
                            <select
                              id="status-filter"
                              className="vs-input"
                              value={statusFilter}
                              onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                              }}
                            >
                              <option value="ALL">All Statuses</option>
                              <option value="APPROVED">Approved</option>
                              <option value="PENDING">Pending</option>
                              <option value="SUSPENDED">Suspended</option>
                              <option value="REJECTED">Rejected</option>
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
                  </div>

                  {teachers.length === 0 ? (
                    <VsEmptyState
                      title="No teachers matched"
                      description="Register your first verified teacher or adjust search filters."
                      action={
                        <VsButton variant="primary" onClick={() => setCreateOpen(true)}>
                          + Add Teacher
                        </VsButton>
                      }
                    />
                  ) : (
                    <>
                      <VsTable
                        caption={`Registered Teachers (${totalTeachersCount})`}
                        getRowKey={(t) => t.teacherId}
                        rows={teachers}
                        columns={[
                          { key: "teacherId", header: "Teacher ID", isRowHeader: true, render: (t) => <code>{t.teacherId}</code> },
                          { key: "fullName", header: "Name", render: (t) => t.fullName },
                          { key: "area", header: "Area", render: (t) => t.residentialArea },
                          { key: "subjects", header: "Subjects", render: (t) => t.subjects.join(", ") },
                          { key: "fee", header: "Fee", render: (t) => `₹${t.expectedMonthlyFee}` },
                          {
                            key: "status",
                            header: "Status",
                            render: (t) => (
                              <VsBadge
                                tone={
                                  t.approvalStatus === "APPROVED"
                                    ? "success"
                                    : t.approvalStatus === "SUSPENDED" || t.approvalStatus === "REJECTED"
                                      ? "danger"
                                      : "warning"
                                }
                              >
                                {t.approvalStatus}
                              </VsBadge>
                            ),
                          },
                          {
                            key: "actions",
                            header: "Actions",
                            render: (t) => (
                              <VsButton variant="secondary" onClick={() => setActiveTeacher(t)}>
                                Manage
                              </VsButton>
                            ),
                          },
                        ]}
                      />

                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "1rem" }}>
                        <span>
                          Page {page} · Showing {teachers.length} of {totalTeachersCount}
                        </span>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          <VsButton variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                            Previous
                          </VsButton>
                          <VsButton variant="secondary" disabled={page * 10 >= totalTeachersCount} onClick={() => setPage((p) => p + 1)}>
                            Next
                          </VsButton>
                        </div>
                      </div>
                    </>
                  )}
                </>
              ) : null}

              {section === "students" ? (
                <>
                  <div style={{ marginBottom: "2rem" }}>
                    {studentsList.length === 0 ? (
                      <VsEmptyState
                        title="No students enrolled yet"
                        description="Click + Enrol Student to add a student directly or approve a request."
                        action={
                          <VsButton variant="primary" onClick={() => setEnrolStudentOpen(true)}>
                            + Enrol Student
                          </VsButton>
                        }
                      />
                    ) : (
                      <VsTable
                        caption={`Registered Students (${studentsList.length})`}
                        getRowKey={(s) => s.studentId}
                        rows={studentsList}
                        columns={[
                          { key: "studentId", header: "Student ID", isRowHeader: true, render: (s) => <code>{s.studentId}</code> },
                          {
                            key: "fullName",
                            header: "Student",
                            render: (s) => (
                              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                                {s.profilePhotoUrl ? (
                                  <img
                                    src={s.profilePhotoUrl}
                                    alt={s.fullName}
                                    style={{
                                      width: 28,
                                      height: 28,
                                      borderRadius: 9999,
                                      objectFit: "cover",
                                      border: "1px solid var(--vs-border-subtle)",
                                    }}
                                  />
                                ) : null}
                                <span>{s.fullName}</span>
                              </div>
                            ),
                          },
                          { key: "class", header: "Class", render: (s) => `Class ${s.classLevel}` },
                          { key: "subjects", header: "Subjects", render: (s) => s.subjects.join(", ") },
                          { key: "parent", header: "Guardian", render: (s) => `${s.parentName} (${s.parentPhone})` },
                          { key: "area", header: "Area", render: (s) => s.residentialArea },
                          { key: "fee", header: "Fee", render: (s) => `₹${s.monthlyFee}` },
                          {
                            key: "pw",
                            header: "Account",
                            render: (s) => (
                              <VsButton
                                variant="secondary"
                                onClick={() => {
                                  setTempResetPassword("");
                                  setResetTargetId(s.studentId);
                                }}
                              >
                                Reset Password
                              </VsButton>
                            ),
                          },
                        ]}
                      />
                    )}
                  </div>

                  <h2>Active Teacher–Student Assignments ({assignments.length})</h2>
                  {assignments.length === 0 ? (
                    <VsEmptyState
                      title="No active assignments"
                      description="Assign a teacher while enrolling or approving a student."
                    />
                  ) : (
                    <VsTable
                      caption="Active Teacher–Student Assignments"
                      getRowKey={(a) => a.id}
                      rows={assignments}
                      columns={[
                        { key: "student", header: "Student", isRowHeader: true, render: (a) => `${a.studentName} (${a.studentId})` },
                        { key: "teacher", header: "Teacher", render: (a) => `${a.teacherName} (${a.teacherId})` },
                        { key: "subjects", header: "Subjects", render: (a) => a.subjects.join(", ") },
                        { key: "schedule", header: "Schedule", render: (a) => a.scheduleSummary },
                        { key: "fee", header: "Fee", render: (a) => `₹${a.monthlyFee}` },
                        {
                          key: "reassign",
                          header: "Manage",
                          render: (a) => (
                            <VsButton
                              variant="secondary"
                              onClick={() => {
                                setReassignTarget(a);
                                setNewTeacherId(a.teacherId);
                              }}
                            >
                              Reassign
                            </VsButton>
                          ),
                        },
                      ]}
                    />
                  )}
                </>
              ) : null}

              {section === "approvals" ? (
                enrollments.length === 0 ? (
                  <VsEmptyState
                    title="No enrolment requests"
                    description="Requests submitted by teachers and parents will appear here."
                  />
                ) : (
                  <VsTable
                    caption={`All Enrolment Requests (${enrollments.length})`}
                    getRowKey={(r) => r.id}
                    rows={enrollments}
                    columns={[
                      { key: "studentName", header: "Student", isRowHeader: true, render: (r) => r.studentName },
                      { key: "classLevel", header: "Class", render: (r) => `Class ${r.classLevel}` },
                      { key: "parent", header: "Guardian", render: (r) => `${r.parentName} (${r.parentPhone})` },
                      { key: "teacher", header: "Proposed Teacher", render: (r) => <code>{r.proposedTeacherId}</code> },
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
                        key: "actions",
                        header: "Review",
                        render: (r) =>
                          r.status === "PENDING" ? (
                            <div style={{ display: "flex", gap: "0.4rem" }}>
                              <VsButton variant="primary" onClick={() => handleQuickApproveEnrollment(r)}>
                                Approve
                              </VsButton>
                              <VsButton variant="secondary" onClick={() => setReviewEnrollment(r)}>
                                Review
                              </VsButton>
                            </div>
                          ) : r.approvedStudentId ? (
                            <code>{r.approvedStudentId}</code>
                          ) : (
                            <span>{r.rejectionReason ?? "—"}</span>
                          ),
                      },
                    ]}
                  />
                )
              ) : null}

              {section === "sessions" ? (
                liveSessions.length === 0 ? (
                  <VsEmptyState
                    title="No active tuition sessions"
                    description="Teachers pressing START TUITION appear here in real time."
                  />
                ) : (
                  <div className="vs-grid">
                    {liveSessions.map((s) => (
                      <VsCard key={s.id}>
                        <VsBadge tone="success">LIVE SESSION</VsBadge>
                        <h2 style={{ marginTop: "0.75rem" }}>
                          {s.teacherName} → {s.studentName}
                        </h2>
                        <p>
                          Started: {new Date(s.startedAt).toLocaleString()}
                          <br />
                          Start Distance: {s.startDistanceMeters ?? 0}m
                          <br />
                          Status: {s.status}
                        </p>
                        <VsButton
                          variant="secondary"
                          onClick={() => {
                            setAdjustTarget(s);
                            setAdjustStatus(s.status);
                            setAdjustReason(s.adjustmentReason ?? "");
                          }}
                        >
                          Inspect Session
                        </VsButton>
                      </VsCard>
                    ))}
                  </div>
                )
              ) : null}

              {section === "attendance" ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "1rem" }}>
                    <h2 style={{ margin: 0 }}>Attendance Logs ({attendanceRecords.length})</h2>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                      <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} />
                      <span>Flagged / Unverified Only</span>
                    </label>
                  </div>
                  {attendanceRecords.length === 0 ? (
                    <VsEmptyState title="No attendance records match" description="Completed and active sessions appear here." />
                  ) : (
                    <VsTable
                      caption="Admin Attendance & Verification Monitoring"
                      getRowKey={(r) => r.id}
                      rows={attendanceRecords}
                      columns={[
                        { key: "date", header: "Date", isRowHeader: true, render: (r) => r.dateKey },
                        { key: "teacher", header: "Teacher", render: (r) => `${r.teacherName} (${r.teacherId})` },
                        { key: "student", header: "Student", render: (r) => `${r.studentName} (${r.studentId})` },
                        {
                          key: "times",
                          header: "Start / End",
                          render: (r) =>
                            `${new Date(r.startedAt).toLocaleTimeString()} – ${
                              r.endedAt ? new Date(r.endedAt).toLocaleTimeString() : "Active"
                            } (${r.totalDurationMinutes}m)`,
                        },
                        {
                          key: "photos",
                          header: "Photos",
                          render: (r) => (
                            <span>
                              {r.startPhotoUrl ? <a href={r.startPhotoUrl} target="_blank" rel="noreferrer">Start</a> : "—"} /{" "}
                              {r.endPhotoUrl ? <a href={r.endPhotoUrl} target="_blank" rel="noreferrer">End</a> : "—"}
                            </span>
                          ),
                        },
                        {
                          key: "loc",
                          header: "Location Check",
                          render: (r) =>
                            r.locationVerified
                              ? `Verified (${r.startDistanceMeters ?? 0}m)`
                              : `Flagged: ${r.antiAbuseFlags.join(", ") || "Unverified"}`,
                        },
                        {
                          key: "status",
                          header: "Status",
                          render: (r) => (
                            <VsBadge tone={r.status === "PRESENT" ? "success" : r.status === "ABSENT" ? "danger" : "warning"}>
                              {r.status}
                            </VsBadge>
                          ),
                        },
                        {
                          key: "review",
                          header: "Audit",
                          render: (r) => (
                            <VsButton
                              variant="secondary"
                              onClick={() => {
                                setAdjustTarget(r);
                                setAdjustStatus(r.status);
                                setAdjustReason(r.adjustmentReason ?? "");
                              }}
                            >
                              Review
                            </VsButton>
                          ),
                        },
                      ]}
                    />
                  )}
                </>
              ) : null}

              {section === "recordings" ? (
                recordings.length === 0 ? (
                  <VsEmptyState
                    title="No audio recordings stored"
                    description="Consented session audio recordings appear here for authorised admin review."
                  />
                ) : (
                  <VsTable
                    caption="Authorised Session Recordings & Retention Control"
                    getRowKey={(r) => r.id}
                    rows={recordings}
                    columns={[
                      { key: "teacher", header: "Teacher", isRowHeader: true, render: (r) => `${r.teacherName} (${r.teacherId})` },
                      { key: "student", header: "Student", render: (r) => `${r.studentName} (${r.studentId})` },
                      { key: "dur", header: "Duration", render: (r) => `${r.durationSeconds}s` },
                      { key: "expires", header: "Retention Until", render: (r) => new Date(r.retentionExpiresAt).toLocaleDateString() },
                      { key: "audio", header: "Audio", render: (r) => <audio controls src={r.audioUrl} /> },
                      {
                        key: "manage",
                        header: "Retention / Access",
                        render: (r) => (
                          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                            <VsButton variant="secondary" onClick={() => handleToggleRecordingAccess(r)}>
                              {r.allowStudentParentAccess ? "Hide from Parent" : "Allow Parent"}
                            </VsButton>
                            <VsButton variant="secondary" onClick={() => handleDeleteRecording(r.id)}>
                              Delete
                            </VsButton>
                          </div>
                        ),
                      },
                    ]}
                  />
                )
              ) : null}

              {section === "reports" ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "1rem" }}>
                    <h2 style={{ margin: 0 }}>Fee & Payment Management ({payments.length})</h2>
                    <VsButton variant="accent" onClick={() => setInvoiceOpen(true)}>
                      + Generate Monthly Fee Invoice
                    </VsButton>
                  </div>

                  {payments.length === 0 ? (
                    <VsEmptyState
                      title="No fee invoices generated"
                      description="Generate monthly tuition invoices and verify manual payments to issue receipts."
                    />
                  ) : (
                    <VsTable
                      caption="Student Tuition Fee Ledger"
                      getRowKey={(p) => p.id}
                      rows={payments}
                      columns={[
                        { key: "student", header: "Student", isRowHeader: true, render: (p) => `${p.studentName ?? ""} (${p.studentId})` },
                        { key: "month", header: "Billing Month", render: (p) => p.billingMonth },
                        { key: "amount", header: "Amount", render: (p) => `₹${p.amount}` },
                        { key: "status", header: "Status", render: (p) => <VsBadge tone={p.status === "PAID" ? "success" : "warning"}>{p.status}</VsBadge> },
                        { key: "receipt", header: "Receipt #", render: (p) => p.receiptNumber ?? "—" },
                        {
                          key: "action",
                          header: "Action",
                          render: (p) =>
                            p.status !== "PAID" ? (
                              <VsButton variant="primary" onClick={() => handleMarkPaymentPaid(p.id)}>
                                Verify & Mark Paid
                              </VsButton>
                            ) : (
                              <span>Verified</span>
                            ),
                        },
                      ]}
                    />
                  )}

                  {analytics ? (
                    <div className="vs-grid" style={{ marginTop: "2rem" }}>
                      <VsCard>
                        <h2 style={{ marginTop: 0 }}>Attendance Analytics</h2>
                        {analytics.attendanceBreakdown.length === 0 ? (
                          <p style={{ color: "var(--vs-text-secondary)" }}>No attendance data yet.</p>
                        ) : (
                          analytics.attendanceBreakdown.map((row) => (
                            <div key={row.status} style={{ marginBottom: "0.6rem" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                                <strong>{row.status}</strong>
                                <span>{row.count}</span>
                              </div>
                              <div style={{ height: 10, borderRadius: 999, background: "var(--vs-surface-muted)", overflow: "hidden" }}>
                                <div style={{ width: `${Math.min(100, row.count * 20)}%`, height: "100%", background: "var(--vs-surface-brand)" }} />
                              </div>
                            </div>
                          ))
                        )}
                      </VsCard>

                      <VsCard>
                        <h2 style={{ marginTop: 0 }}>Monthly Collection Report</h2>
                        {analytics.monthlyRevenueTrend.length === 0 ? (
                          <p style={{ color: "var(--vs-text-secondary)" }}>No billing data yet.</p>
                        ) : (
                          analytics.monthlyRevenueTrend.map((m) => (
                            <p key={m.billingMonth} style={{ margin: "0.4rem 0" }}>
                              <strong>{m.billingMonth}:</strong> Collected ₹{m.collected} · Pending ₹{m.pending}
                            </p>
                          ))
                        )}
                      </VsCard>
                    </div>
                  ) : null}
                </>
              ) : null}

              {section === "settings" ? (
                <div className="vs-grid">
                  <VsCard>
                    <h2 style={{ marginTop: 0 }}>Manage Academic Subjects</h2>
                    <form onSubmit={handleAddSubject}>
                      <VsInput label="Subject Name" required value={newSubjName} onChange={(e) => setNewSubjName(e.target.value)} />
                      <VsInput label="Subject Code" required hint="Example: CS" value={newSubjCode} onChange={(e) => setNewSubjCode(e.target.value)} />
                      <VsButton type="submit" variant="primary">
                        Save Subject
                      </VsButton>
                    </form>
                  </VsCard>

                  <VsCard>
                    <h2 style={{ marginTop: 0 }}>Complaints & Support ({complaints.length})</h2>
                    {complaints.length === 0 ? (
                      <p style={{ color: "var(--vs-text-secondary)" }}>No complaints submitted.</p>
                    ) : (
                      <VsTable
                        caption="Support & Complaints Queue"
                        getRowKey={(c) => c.id}
                        rows={complaints}
                        columns={[
                          { key: "user", header: "Raised By", isRowHeader: true, render: (c) => `${c.raisedByName} (${c.raisedByLoginId})` },
                          { key: "subject", header: "Subject", render: (c) => c.subject },
                          { key: "status", header: "Status", render: (c) => <VsBadge tone={c.status === "RESOLVED" ? "success" : "warning"}>{c.status}</VsBadge> },
                          {
                            key: "action",
                            header: "Resolve",
                            render: (c) =>
                              c.status !== "RESOLVED" ? (
                                <VsButton variant="secondary" onClick={() => setResolveTarget(c)}>
                                  Resolve
                                </VsButton>
                              ) : (
                                <span>{c.resolutionNotes}</span>
                              ),
                          },
                        ]}
                      />
                    )}
                  </VsCard>
                </div>
              ) : null}
            </>
          )}
        </main>
      </div>

      {/* Modal: Register Teacher */}
      <VsDialog open={createOpen} title="Register New Teacher" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateTeacher}>
          <VsInput label="Full Name" required value={formState.fullName} onChange={(e) => setFormState((p) => ({ ...p, fullName: e.target.value }))} />
          <VsInput label="Email" type="email" required value={formState.email} onChange={(e) => setFormState((p) => ({ ...p, email: e.target.value }))} />
          <VsInput label="Phone Number" type="tel" required value={formState.phone} onChange={(e) => setFormState((p) => ({ ...p, phone: e.target.value }))} />
          <VsInput label="Residential Area (Public)" required value={formState.residentialArea} onChange={(e) => setFormState((p) => ({ ...p, residentialArea: e.target.value }))} />
          <VsInput label="Full Street Address (Admin Restricted)" required value={formState.fullAddress} onChange={(e) => setFormState((p) => ({ ...p, fullAddress: e.target.value }))} />
          <VsInput label="Qualification" required value={formState.qualification} onChange={(e) => setFormState((p) => ({ ...p, qualification: e.target.value }))} />
          <VsInput label="Institution" required value={formState.institution} onChange={(e) => setFormState((p) => ({ ...p, institution: e.target.value }))} />
          <VsInput label="Experience (Years)" inputMode="numeric" required value={formState.teachingExperienceYears} onChange={(e) => setFormState((p) => ({ ...p, teachingExperienceYears: e.target.value }))} />
          <VsInput label="Preferred Locations (comma-separated)" required value={formState.preferredTeachingLocations} onChange={(e) => setFormState((p) => ({ ...p, preferredTeachingLocations: e.target.value }))} />
          <VsInput label="Expected Monthly Fee (INR)" inputMode="numeric" required value={formState.expectedMonthlyFee} onChange={(e) => setFormState((p) => ({ ...p, expectedMonthlyFee: e.target.value }))} />

          <fieldset style={{ marginBottom: "1rem", borderRadius: 10, padding: "0.75rem" }}>
            <legend>Subjects</legend>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
              {ALL_SUBJECTS.map((subj) => (
                <label key={subj} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <input
                    type="checkbox"
                    checked={selectedSubjects.includes(subj)}
                    onChange={(e) =>
                      setSelectedSubjects((prev) =>
                        e.target.checked ? [...prev, subj] : prev.filter((x) => x !== subj)
                      )
                    }
                  />
                  <span>{subj}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset style={{ marginBottom: "1rem", borderRadius: 10, padding: "0.75rem" }}>
            <legend>Classes Taught</legend>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
              {CLASS_LEVELS.map((lvl) => (
                <label key={lvl} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <input
                    type="checkbox"
                    checked={selectedClasses.includes(lvl)}
                    onChange={(e) =>
                      setSelectedClasses((prev) =>
                        e.target.checked ? [...prev, lvl] : prev.filter((x) => x !== lvl)
                      )
                    }
                  />
                  <span>Class {lvl}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="vs-field">
            <label className="vs-label" htmlFor="teacher-photo">
              Profile Photo (Cloudinary)
            </label>
            <input id="teacher-photo" type="file" accept="image/*" onChange={handlePhotoUpload} disabled={uploadingPhoto} />
            {uploadingPhoto ? <span className="vs-hint">Uploading photo…</span> : null}
            {formState.profilePhotoUrl ? <span className="vs-hint">Uploaded: {formState.profilePhotoUrl}</span> : null}
          </div>

          <VsInput
            label="Initial Password (optional if sending invite)"
            type="password"
            allowPasswordToggle
            hint="Teacher will be forced to change password on first login."
            value={formState.initialPassword}
            onChange={(e) => setFormState((p) => ({ ...p, initialPassword: e.target.value }))}
          />

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <VsButton variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </VsButton>
            <VsButton type="submit" variant="primary" isLoading={creating}>
              Create Teacher Account
            </VsButton>
          </div>
        </form>
      </VsDialog>

      {/* Modal: Manage Teacher + Password Reset */}
      <VsDialog
        open={Boolean(activeTeacher)}
        title={activeTeacher ? `${activeTeacher.teacherId} · ${activeTeacher.fullName}` : "Manage Teacher"}
        onClose={() => setActiveTeacher(null)}
      >
        {activeTeacher ? (
          <div>
            <p>
              <strong>Email:</strong> {activeTeacher.email}
              <br />
              <strong>Phone:</strong> {activeTeacher.phone}
              <br />
              <strong>Qualification:</strong> {activeTeacher.qualification} ({activeTeacher.institution})
              <br />
              <strong>Restricted Address:</strong> {activeTeacher.fullAddress}
            </p>
            <VsInput label="Status Note / Reason (optional)" value={statusReason} onChange={(e) => setStatusReason(e.target.value)} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
              <VsButton variant="primary" isLoading={updatingTeacher} onClick={() => handleStatusTransition(activeTeacher.teacherId, "APPROVED")}>
                Approve
              </VsButton>
              <VsButton variant="secondary" isLoading={updatingTeacher} onClick={() => handleStatusTransition(activeTeacher.teacherId, "SUSPENDED")}>
                Suspend
              </VsButton>
              <VsButton variant="secondary" isLoading={updatingTeacher} onClick={() => handleStatusTransition(activeTeacher.teacherId, "REJECTED")}>
                Reject
              </VsButton>
            </div>
            <hr style={{ marginBlock: "1rem", borderColor: "var(--vs-border-subtle)" }} />
            <VsInput
              label="Set New Temporary Password (min 6 chars)"
              type="password"
              allowPasswordToggle
              hint="User will be forced to change this on next sign-in."
              value={tempResetPassword}
              onChange={(e) => setTempResetPassword(e.target.value)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              <VsButton
                variant="primary"
                disabled={tempResetPassword.trim().length < 6}
                isLoading={updatingTeacher}
                onClick={() => handleResetPassword(activeTeacher.teacherId, tempResetPassword)}
              >
                Set Password Directly
              </VsButton>
              <VsButton variant="accent" isLoading={updatingTeacher} onClick={() => handleResetPassword(activeTeacher.teacherId)}>
                Generate Reset Link
              </VsButton>
            </div>
          </div>
        ) : null}
      </VsDialog>

      {/* Modal: Enrol Student Directly */}
      <VsDialog open={enrolStudentOpen} title="Enrol New Student (Admin Direct)" onClose={() => setEnrolStudentOpen(false)}>
        <form onSubmit={handleAdminEnrolStudent}>
          <VsInput label="Student Full Name" required value={studentForm.studentName} onChange={(e) => setStudentForm((p) => ({ ...p, studentName: e.target.value }))} />
          <CloudinaryImageUpload
            label="Student Profile Photo"
            folder="profiles"
            required
            value={studentForm.profilePhotoUrl}
            onChange={(url) => setStudentForm((p) => ({ ...p, profilePhotoUrl: url }))}
          />
          <div className="vs-field">
            <label className="vs-label" htmlFor="admin-stu-class">
              Academic Class
            </label>
            <select
              id="admin-stu-class"
              className="vs-input"
              value={studentForm.classLevel}
              onChange={(e) => setStudentForm((p) => ({ ...p, classLevel: e.target.value }))}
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
                    checked={studentSubjects.includes(subj)}
                    onChange={(e) =>
                      setStudentSubjects((prev) =>
                        e.target.checked ? [...prev, subj] : prev.filter((x) => x !== subj)
                      )
                    }
                  />
                  <span>{subj}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <VsInput label="Parent / Guardian Name" required value={studentForm.parentName} onChange={(e) => setStudentForm((p) => ({ ...p, parentName: e.target.value }))} />
          <VsInput label="Parent Phone Number" type="tel" required value={studentForm.parentPhone} onChange={(e) => setStudentForm((p) => ({ ...p, parentPhone: e.target.value }))} />
          <VsInput label="Residential Area" required value={studentForm.residentialArea} onChange={(e) => setStudentForm((p) => ({ ...p, residentialArea: e.target.value }))} />
          <VsInput label="Student Full Address" required value={studentForm.studentAddress} onChange={(e) => setStudentForm((p) => ({ ...p, studentAddress: e.target.value }))} />
          <ScheduleSlotPicker
            label="Preferred Days & Time Slots"
            value={studentForm.preferredTuitionTiming}
            onChange={(val) => setStudentForm((p) => ({ ...p, preferredTuitionTiming: val }))}
          />
          <VsInput label="Monthly Fee (INR)" inputMode="numeric" required value={studentForm.monthlyFee} onChange={(e) => setStudentForm((p) => ({ ...p, monthlyFee: e.target.value }))} />
          <div className="vs-field">
            <label className="vs-label" htmlFor="admin-stu-teacher">
              Assign Teacher (optional)
            </label>
            <select
              id="admin-stu-teacher"
              className="vs-input"
              value={studentForm.teacherId}
              onChange={(e) => setStudentForm((p) => ({ ...p, teacherId: e.target.value }))}
            >
              <option value="">Assign later</option>
              {teachers
                .filter((t) => t.approvalStatus === "APPROVED")
                .map((t) => (
                  <option key={t.teacherId} value={t.teacherId}>
                    {t.teacherId} · {t.fullName} ({t.residentialArea})
                  </option>
                ))}
            </select>
          </div>
          <VsInput label="Student Login Email (optional)" type="email" hint="Defaults to stdXXXX@students.vidyasarthi.in if omitted." value={studentForm.studentEmail} onChange={(e) => setStudentForm((p) => ({ ...p, studentEmail: e.target.value }))} />
          <VsInput label="Initial Password (optional if sending invite)" type="password" allowPasswordToggle value={studentForm.initialPassword} onChange={(e) => setStudentForm((p) => ({ ...p, initialPassword: e.target.value }))} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <VsButton variant="secondary" onClick={() => setEnrolStudentOpen(false)}>
              Cancel
            </VsButton>
            <VsButton type="submit" variant="primary" isLoading={enrollingStudent}>
              Enrol Student
            </VsButton>
          </div>
        </form>
      </VsDialog>

      {/* Modal: Review Enrolment */}
      <VsDialog
        open={Boolean(reviewEnrollment)}
        title={reviewEnrollment ? `Review Enrolment · ${reviewEnrollment.studentName}` : "Review Enrolment"}
        onClose={() => setReviewEnrollment(null)}
      >
        {reviewEnrollment ? (
          <div>
            {reviewEnrollment.profilePhotoUrl ? (
              <div style={{ marginBottom: "0.75rem" }}>
                <img
                  src={reviewEnrollment.profilePhotoUrl}
                  alt={reviewEnrollment.studentName}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 14,
                    objectFit: "cover",
                    border: "1px solid var(--vs-border-subtle)",
                  }}
                />
              </div>
            ) : null}
            <p>
              <strong>Class:</strong> Class {reviewEnrollment.classLevel} · <strong>Subjects:</strong>{" "}
              {reviewEnrollment.subjects.join(", ")}
              <br />
              <strong>Guardian:</strong> {reviewEnrollment.parentName} ({reviewEnrollment.parentPhone})
              <br />
              <strong>Address:</strong> {reviewEnrollment.studentAddress}
              <br />
              <strong>Proposed Teacher:</strong> {reviewEnrollment.proposedTeacherId} · <strong>Fee:</strong> ₹
              {reviewEnrollment.monthlyFee}/mo
            </p>
            <VsInput label="Student Login Email (optional)" type="email" hint="Leave blank to auto-assign stdXXXX@students.vidyasarthi.in" value={reviewEmail} onChange={(e) => setReviewEmail(e.target.value)} />
            <VsInput label="Initial Password (optional, min 6 chars)" type="password" allowPasswordToggle hint="If left blank, a password reset link is generated instead." value={reviewPassword} onChange={(e) => setReviewPassword(e.target.value)} />
            <VsInput label="Rejection Reason (required only if rejecting)" value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <VsButton variant="secondary" isLoading={updatingTeacher} onClick={() => handleReviewEnrollment("REJECT")}>
                Reject
              </VsButton>
              <VsButton variant="primary" isLoading={updatingTeacher} onClick={() => handleReviewEnrollment("APPROVE")}>
                Approve & Create STD ID
              </VsButton>
            </div>
          </div>
        ) : null}
      </VsDialog>

      {/* Modal: Reassign Teacher */}
      <VsDialog
        open={Boolean(reassignTarget)}
        title={reassignTarget ? `Reassign Teacher · ${reassignTarget.studentId}` : "Reassign Teacher"}
        onClose={() => setReassignTarget(null)}
      >
        <form onSubmit={handleReassignTeacher}>
          <VsInput label="New Approved Teacher ID" hint="Example: TCH0002" required value={newTeacherId} onChange={(e) => setNewTeacherId(e.target.value)} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <VsButton variant="secondary" onClick={() => setReassignTarget(null)}>
              Cancel
            </VsButton>
            <VsButton type="submit" variant="primary" isLoading={updatingTeacher}>
              Confirm Reassignment
            </VsButton>
          </div>
        </form>
      </VsDialog>

      {/* Modal: Attendance Audit */}
      <VsDialog
        open={Boolean(adjustTarget)}
        title={adjustTarget ? `Attendance Audit · ${adjustTarget.studentId} (${adjustTarget.dateKey})` : "Review Attendance"}
        onClose={() => setAdjustTarget(null)}
      >
        {adjustTarget ? (
          <form onSubmit={handleAdjustAttendance}>
            <p>
              <strong>Teacher:</strong> {adjustTarget.teacherName} ({adjustTarget.teacherId})
              <br />
              <strong>Flags:</strong> {adjustTarget.antiAbuseFlags.length > 0 ? adjustTarget.antiAbuseFlags.join(", ") : "None"}
            </p>
            <div className="vs-field">
              <label className="vs-label" htmlFor="adjust-status">
                Corrected Attendance Status
              </label>
              <select
                id="adjust-status"
                className="vs-input"
                value={adjustStatus}
                onChange={(e) => setAdjustStatus(e.target.value as AttendanceStatus)}
              >
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="EARLY_DEPARTURE">Early Departure</option>
                <option value="SESSION_INCOMPLETE">Session Incomplete</option>
                <option value="PENDING_VERIFICATION">Pending Verification</option>
              </select>
            </div>
            <VsInput label="Audit Reason (logged permanently)" required value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
              <VsButton variant="secondary" onClick={() => setAdjustTarget(null)}>
                Cancel
              </VsButton>
              <VsButton type="submit" variant="primary" isLoading={updatingTeacher}>
                Save Audited Correction
              </VsButton>
            </div>
          </form>
        ) : null}
      </VsDialog>

      {/* Modal: Generate Fee Invoice */}
      <VsDialog open={invoiceOpen} title="Generate Monthly Fee Invoice" onClose={() => setInvoiceOpen(false)}>
        <form onSubmit={handleCreateInvoice}>
          <VsInput label="Student ID" required hint="Example: STD0001" value={invoiceStudentId} onChange={(e) => setInvoiceStudentId(e.target.value)} />
          <VsInput label="Billing Month (YYYY-MM)" required value={invoiceMonth} onChange={(e) => setInvoiceMonth(e.target.value)} />
          <VsInput label="Amount (INR)" inputMode="numeric" required value={invoiceAmount} onChange={(e) => setInvoiceAmount(e.target.value)} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <VsButton variant="secondary" onClick={() => setInvoiceOpen(false)}>
              Cancel
            </VsButton>
            <VsButton type="submit" variant="primary">
              Create Invoice
            </VsButton>
          </div>
        </form>
      </VsDialog>

      {/* Modal: Resolve Complaint */}
      <VsDialog open={Boolean(resolveTarget)} title={resolveTarget ? `Resolve · ${resolveTarget.subject}` : "Resolve Ticket"} onClose={() => setResolveTarget(null)}>
        <form onSubmit={handleResolveComplaint}>
          <VsInput label="Resolution Notes" required value={resolveNotes} onChange={(e) => setResolveNotes(e.target.value)} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <VsButton variant="secondary" onClick={() => setResolveTarget(null)}>
              Cancel
            </VsButton>
            <VsButton type="submit" variant="primary">
              Mark Resolved
            </VsButton>
          </div>
        </form>
      </VsDialog>

      {/* Modal: Student / User Password Recovery */}
      <VsDialog open={Boolean(resetTargetId)} title={resetTargetId ? `Password Recovery · ${resetTargetId}` : "Password Recovery"} onClose={() => setResetTargetId(null)}>
        {resetTargetId ? (
          <div>
            <VsInput
              label="New Temporary Password (min 6 chars)"
              type="password"
              allowPasswordToggle
              hint="User will be forced to change this password on next login."
              value={tempResetPassword}
              onChange={(e) => setTempResetPassword(e.target.value)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              <VsButton
                variant="primary"
                disabled={tempResetPassword.trim().length < 6}
                isLoading={updatingTeacher}
                onClick={() => handleResetPassword(resetTargetId, tempResetPassword)}
              >
                Set Password Directly
              </VsButton>
              <VsButton variant="accent" isLoading={updatingTeacher} onClick={() => handleResetPassword(resetTargetId)}>
                Generate Reset Link
              </VsButton>
            </div>
          </div>
        ) : null}
      </VsDialog>
    </RoleGuard>
  );
}
