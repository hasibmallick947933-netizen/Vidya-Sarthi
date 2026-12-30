import React, { useCallback, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  BRAND_PALETTE,
  LIGHT_THEME,
  RADIUS_TOKENS,
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@vidya-sarthi/config";
import {
  AdminOverviewStats,
  AssignedStudentDetailDTO,
  AttendanceRecordDTO,
  ConsentRecordDTO,
  PublicTeacherSummary,
  StudentSelfPortalDTO,
  TeacherAdminDetail,
  TuitionSessionSummary,
} from "@vidya-sarthi/shared";
import {
  VsNativeBadge,
  VsNativeButton,
  VsNativeCard,
  VsNativeEmptyState,
  VsNativeLoadingState,
} from "@vidya-sarthi/ui/native";
import { mobileApiRequest } from "../config/api";
import { getFirebaseMobileAuth } from "../config/firebase";
import { MobileScheduleSlotPickerModal } from "../components/MobileScheduleSlotPickerModal";
import { useMobileAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<RootStackParamList, "RoleHome">;
type TeacherMobileTab = "home" | "schedule" | "students" | "attendance" | "profile";
type StudentMobileTab = "home" | "discover" | "schedule" | "attendance" | "profile";

const STUDENT_QUICK_CHIPS: Array<{
  id: string;
  label: string;
  classGroup?: "1-10" | "11-12";
  subject?: string;
}> = [
  { id: "all", label: "All" },
  { id: "cg-11-12", label: "Class 11–12", classGroup: "11-12" },
  { id: "cg-1-10", label: "Class 1–10", classGroup: "1-10" },
  { id: "subj-physics", label: "Physics", subject: "Physics" },
  { id: "subj-chemistry", label: "Chemistry", subject: "Chemistry" },
  { id: "subj-maths", label: "Mathematics", subject: "Mathematics" },
  { id: "subj-bengali", label: "Bengali", subject: "Bengali" },
];

export function RoleHomeScreen({ navigation }: Props) {
  const { user, permissions, logout } = useMobileAuth();
  const [teacherTab, setTeacherTab] = useState<TeacherMobileTab>("home");
  const [studentTab, setStudentTab] = useState<StudentMobileTab>("home");
  const [adminStats, setAdminStats] = useState<AdminOverviewStats | null>(null);
  const [teacherProfile, setTeacherProfile] = useState<TeacherAdminDetail | null>(null);
  const [assignedStudents, setAssignedStudents] = useState<AssignedStudentDetailDTO[]>([]);
  const [sessionHistory, setSessionHistory] = useState<TuitionSessionSummary[]>([]);
  const [activeSession, setActiveSession] = useState<TuitionSessionSummary | null>(null);
  const [consents, setConsents] = useState<ConsentRecordDTO[]>([]);
  const [studentPortal, setStudentPortal] = useState<StudentSelfPortalDTO | null>(null);
  const [studentAttendance, setStudentAttendance] = useState<AttendanceRecordDTO[]>([]);
  const [nearbyTeachers, setNearbyTeachers] = useState<PublicTeacherSummary[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentChipId, setStudentChipId] = useState("all");
  const [studentNotice, setStudentNotice] = useState<string | undefined>();
  const [uploadingStudentPhoto, setUploadingStudentPhoto] = useState(false);
  const [requestTargetTeacher, setRequestTargetTeacher] = useState<PublicTeacherSummary | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const loadNearbyTutors = useCallback(async (search: string, chipId: string) => {
    try {
      const chip = STUDENT_QUICK_CHIPS.find((c) => c.id === chipId);
      const qs = new URLSearchParams({
        limit: "8",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(chip?.classGroup ? { classGroup: chip.classGroup } : {}),
        ...(chip?.subject ? { subject: chip.subject } : {}),
      });
      const res = await mobileApiRequest<{ items: PublicTeacherSummary[] }>(
        `/discovery/teachers?${qs.toString()}`
      );
      setNearbyTeachers(res.items);
    } catch {
      // Non-fatal fallback
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadRoleData() {
      if (!user) return;
      setLoadingData(true);
      try {
        const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
        if (!token) return;
        if (user.role === "ADMIN") {
          const res = await mobileApiRequest<{ stats: AdminOverviewStats }>("/admin/overview", {
            token,
          });
          if (active) setAdminStats(res.stats);
        } else if (user.role === "TEACHER") {
          const [prof, studentsRes, sessionsRes, consRes] = await Promise.all([
            mobileApiRequest<TeacherAdminDetail>("/teacher/profile", { token }),
            mobileApiRequest<{ items: AssignedStudentDetailDTO[] }>("/teacher/students", { token }),
            mobileApiRequest<{
              activeSession: TuitionSessionSummary | null;
              history: TuitionSessionSummary[];
            }>("/sessions/mine", { token }),
            mobileApiRequest<{ items: ConsentRecordDTO[] }>("/consents", { token }),
          ]);
          if (active) {
            setTeacherProfile(prof);
            setAssignedStudents(studentsRes.items);
            setActiveSession(sessionsRes.activeSession);
            setSessionHistory(sessionsRes.history);
            setConsents(consRes.items);
          }
        } else {
          const [portal, attRes] = await Promise.all([
            mobileApiRequest<StudentSelfPortalDTO>("/student/portal", { token }),
            mobileApiRequest<{ items: AttendanceRecordDTO[] }>("/student/attendance", { token }),
          ]);
          if (active) {
            setStudentPortal(portal);
            setStudentAttendance(attRes.items);
          }
        }
      } catch {
        // Keep fallback cards visible if backend is offline
      } finally {
        if (active) setLoadingData(false);
      }
    }
    loadRoleData();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (user && (user.role === "STUDENT" || user.role === "PARENT")) {
      loadNearbyTutors(studentSearch, studentChipId);
    }
  }, [user, studentSearch, studentChipId, loadNearbyTutors]);

  async function requestTutorMobile(teacher: PublicTeacherSummary, preferredTiming: string) {
    setStudentNotice(undefined);
    try {
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) throw new Error("Sign in required.");
      await mobileApiRequest("/discovery/tuition-requests", {
        method: "POST",
        token,
        body: JSON.stringify({
          teacherId: teacher.teacherId,
          classLevel: studentPortal?.student.classLevel ?? teacher.classesTaught[0] ?? 9,
          subjects: teacher.subjects.slice(0, 2),
          preferredTuitionTiming: preferredTiming,
        }),
      });
      setStudentNotice(`Tuition request sent for ${teacher.fullName} (${preferredTiming}).`);
    } catch (err) {
      setStudentNotice(err instanceof Error ? err.message : "Could not submit tuition request.");
    } finally {
      setRequestTargetTeacher(null);
    }
  }

  async function handleUploadStudentPhotoMobile() {
    setStudentNotice(undefined);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setStudentNotice("Media library permission is needed to select a student photo.");
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
      });
      if (picked.canceled || !picked.assets[0]) return;

      setUploadingStudentPhoto(true);
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) throw new Error("Sign in required.");

      const sig = await mobileApiRequest<{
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
      body.append("file", {
        uri: picked.assets[0].uri,
        name: "student-profile.jpg",
        type: "image/jpeg",
      } as unknown as Blob);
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
        throw new Error(uploaded.error?.message ?? "Image upload failed.");
      }

      const updatedPortal = await mobileApiRequest<StudentSelfPortalDTO>("/student/profile", {
        method: "PATCH",
        token,
        body: JSON.stringify({ profilePhotoUrl: uploaded.secure_url }),
      });
      setStudentPortal(updatedPortal);
      setStudentNotice("Student profile photo updated.");
    } catch (err) {
      setStudentNotice(err instanceof Error ? err.message : "Could not upload student photo.");
    } finally {
      setUploadingStudentPhoto(false);
    }
  }

  if (!user) return null;

  if (user.role === "TEACHER") {
    const completedCount = sessionHistory.filter((s) => s.status === "COMPLETED").length;
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayCount = sessionHistory.filter((s) => s.startedAt.startsWith(todayKey)).length;
    const featuredStudent = activeSession
      ? assignedStudents.find((s) => s.studentId === activeSession.studentId) ?? null
      : assignedStudents[0] ?? null;
    const featuredConsent = featuredStudent
      ? consents.find((c) => c.studentId === featuredStudent.studentId && c.status === "ACTIVE")
      : undefined;

    return (
      <View style={styles.teacherRoot}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.teacherTopRow}>
            {studentPortal?.student.profilePhotoUrl ? (
              <Image
                source={{ uri: studentPortal.student.profilePhotoUrl }}
                style={styles.studentAvatar}
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.teacherName}>{teacherProfile?.fullName ?? user.fullName}</Text>
              <Text style={styles.teacherSub}>
                {teacherProfile
                  ? `${teacherProfile.subjects.join(" & ")} · Classes ${Math.min(...teacherProfile.classesTaught)}–${Math.max(...teacherProfile.classesTaught)}`
                  : user.uniqueLoginId}
              </Text>
            </View>
            <VsNativeButton
              label="Alerts"
              variant="secondary"
              onPress={() => navigation.navigate("Notifications")}
            />
          </View>

          {loadingData ? (
            <VsNativeLoadingState label="Syncing educator workspace…" />
          ) : (
            <>
              {teacherTab === "home" ? (
                <>
                  <View style={styles.kpiRow}>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiLabel}>Students</Text>
                      <Text style={styles.kpiValue}>{assignedStudents.length}</Text>
                    </View>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiLabel}>Today</Text>
                      <Text style={styles.kpiValue}>{todayCount || (activeSession ? 1 : 0)}</Text>
                    </View>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiLabel}>Completed</Text>
                      <Text style={styles.kpiValue}>{completedCount}</Text>
                    </View>
                  </View>

                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionTitle}>
                      {activeSession ? "Active Home Session" : "Next Home Session"}
                    </Text>
                    <VsNativeBadge
                      label={activeSession ? "In Progress" : featuredStudent ? "Ready" : "No Pairing"}
                      tone={activeSession ? "success" : "accent"}
                    />
                  </View>

                  {featuredStudent ? (
                    <View style={styles.featuredCard}>
                      <Text style={styles.featuredTitle}>
                        {featuredStudent.fullName} · Class {featuredStudent.classLevel}
                      </Text>
                      <Text style={styles.bodyText}>
                        {featuredStudent.subjects.join(", ")} · {featuredStudent.scheduleSummary} ·{" "}
                        {featuredStudent.residentialArea}
                      </Text>

                      <View style={styles.miniGrid}>
                        <View style={styles.miniPill}>
                          <Text style={styles.miniTitle}>Photo Check-in</Text>
                          <Text style={styles.miniSub}>Selfie + GPS</Text>
                        </View>
                        <View style={styles.miniPill}>
                          <Text style={styles.miniTitle}>Audio Consent</Text>
                          <Text style={styles.miniSub}>
                            {featuredConsent?.allPartiesConsented ? "Parent Approved" : "Not Active"}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.featuredActions}>
                        <VsNativeButton
                          label={activeSession ? "Manage / End Session" : "Start Session"}
                          variant="primary"
                          onPress={() => navigation.navigate("SessionAttendance")}
                          style={{ flex: 1 }}
                        />
                        <VsNativeButton
                          label="Verify Photo"
                          variant="secondary"
                          onPress={() => navigation.navigate("SessionAttendance")}
                          style={{ flex: 1 }}
                        />
                      </View>
                    </View>
                  ) : (
                    <VsNativeEmptyState
                      title="No assigned students yet"
                      description="Assigned students will appear here for one-tap session check-in."
                    />
                  )}

                  <Text style={styles.sectionTitle}>Today&apos;s Schedule</Text>
                  {assignedStudents.slice(0, 3).map((s) => (
                    <VsNativeCard key={s.studentId}>
                      <Text style={styles.featuredTitle}>
                        {s.fullName} · Class {s.classLevel}
                      </Text>
                      <Text style={styles.bodyText}>
                        {s.subjects.join(", ")} · {s.scheduleSummary}
                      </Text>
                    </VsNativeCard>
                  ))}
                </>
              ) : null}

              {teacherTab === "schedule" || teacherTab === "students" ? (
                assignedStudents.length === 0 ? (
                  <VsNativeEmptyState
                    title="No assigned students"
                    description="Students approved by Super Admin appear here."
                  />
                ) : (
                  assignedStudents.map((s) => (
                    <VsNativeCard key={s.studentId}>
                      <Text style={styles.featuredTitle}>
                        {s.fullName} ({s.studentId})
                      </Text>
                      <Text style={styles.bodyText}>
                        Class {s.classLevel} · {s.subjects.join(", ")}
                        {"\n"}
                        {s.scheduleSummary} · {s.fullAddress}
                      </Text>
                      <View style={{ marginTop: SPACING_TOKENS[3] }}>
                        <VsNativeButton
                          label="Open Session Controls"
                          onPress={() => navigation.navigate("SessionAttendance")}
                        />
                      </View>
                    </VsNativeCard>
                  ))
                )
              ) : null}

              {teacherTab === "attendance" ? (
                <VsNativeCard>
                  <Text style={styles.sectionTitle}>Session Attendance & Audio</Text>
                  <Text style={styles.bodyText}>
                    Total logged sessions: {sessionHistory.length} ({completedCount} completed)
                  </Text>
                  <View style={{ marginTop: SPACING_TOKENS[3] }}>
                    <VsNativeButton
                      label="Start / End Session & Audio"
                      onPress={() => navigation.navigate("SessionAttendance")}
                    />
                  </View>
                </VsNativeCard>
              ) : null}

              {teacherTab === "profile" ? (
                <VsNativeCard>
                  <Text style={styles.sectionTitle}>
                    {teacherProfile?.teacherId ?? user.uniqueLoginId} ·{" "}
                    {teacherProfile?.approvalStatus ?? "ACTIVE"}
                  </Text>
                  <Text style={styles.bodyText}>
                    Qualification: {teacherProfile?.qualification} ({teacherProfile?.institution})
                    {"\n"}
                    Area: {teacherProfile?.residentialArea} · Fee: ₹
                    {teacherProfile?.expectedMonthlyFee}/mo
                  </Text>
                  <View style={{ marginTop: SPACING_TOKENS[4], gap: SPACING_TOKENS[3] }}>
                    <VsNativeButton
                      label="Discover Verified Tutors"
                      variant="accent"
                      onPress={() => navigation.navigate("DiscoverTeachers")}
                    />
                    <VsNativeButton label="Sign Out" variant="secondary" onPress={logout} />
                  </View>
                </VsNativeCard>
              ) : null}
            </>
          )}
        </ScrollView>

        <View style={styles.bottomTabBar}>
          {(
            [
              { id: "home", label: "Home" },
              { id: "schedule", label: "Schedule" },
              { id: "students", label: "Students" },
              { id: "attendance", label: "Attendance" },
              { id: "profile", label: "Profile" },
            ] as const
          ).map((item) => {
            const active = teacherTab === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTeacherTab(item.id)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  if (user.role === "STUDENT" || user.role === "PARENT") {
    const firstName = (studentPortal?.student.fullName ?? user.fullName).trim().split(/\s+/)[0];
    const presentCount = studentAttendance.filter((a) => a.status === "PRESENT").length;
    const attendancePct =
      studentAttendance.length > 0
        ? Math.round((presentCount / studentAttendance.length) * 100)
        : null;

    return (
      <View style={styles.teacherRoot}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.teacherTopRow}>
            {studentPortal?.student.profilePhotoUrl ? (
              <Image
                source={{ uri: studentPortal.student.profilePhotoUrl }}
                style={styles.studentAvatar}
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.teacherName}>Welcome, {firstName}</Text>
              <Text style={styles.teacherSub}>
                {studentPortal
                  ? `${studentPortal.student.residentialArea} · Class ${studentPortal.student.classLevel}`
                  : user.uniqueLoginId}
              </Text>
            </View>
            <VsNativeButton
              label="Alerts"
              variant="secondary"
              onPress={() => navigation.navigate("Notifications")}
            />
          </View>

          {studentNotice ? <Text style={styles.studentNotice}>{studentNotice}</Text> : null}

          {loadingData ? (
            <VsNativeLoadingState label="Loading your learning portal…" />
          ) : (
            <>
              {studentTab === "home" ? (
                <>
                  <View style={styles.assignedCard}>
                    <View style={styles.sectionHeaderRow}>
                      <Text style={styles.assignedTitle}>Your Assigned Teacher</Text>
                      <VsNativeBadge
                        label={
                          attendancePct !== null
                            ? `${attendancePct}% Attendance`
                            : "Active Pairing"
                        }
                        tone={attendancePct !== null ? "success" : "accent"}
                      />
                    </View>
                    {studentPortal?.assignedTeacher ? (
                      <View style={styles.assignedRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.featuredTitle}>
                            {studentPortal.assignedTeacher.fullName}
                          </Text>
                          <Text style={styles.bodyText}>
                            {studentPortal.assignedTeacher.subjects.join(", ")} ·{" "}
                            {studentPortal.assignedTeacher.scheduleSummary}
                          </Text>
                        </View>
                        <VsNativeButton
                          label="Details"
                          variant="secondary"
                          onPress={() => setStudentTab("schedule")}
                        />
                      </View>
                    ) : (
                      <Text style={styles.bodyText}>
                        No teacher assigned yet. Browse verified tutors below and send a request.
                      </Text>
                    )}
                  </View>

                  <Text style={styles.sectionTitle}>Discover Nearby Teachers</Text>
                  <TextInput
                    style={styles.searchPill}
                    placeholder="Search Physics, Chemistry, Bengali…"
                    placeholderTextColor={LIGHT_THEME.textSecondary}
                    value={studentSearch}
                    onChangeText={setStudentSearch}
                  />

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    {STUDENT_QUICK_CHIPS.map((chip) => {
                      const active = studentChipId === chip.id;
                      return (
                        <Pressable
                          key={chip.id}
                          onPress={() => setStudentChipId(chip.id)}
                          style={[styles.chipBtn, active && styles.chipBtnActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {chip.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionTitle}>Recommended Near You</Text>
                    <Text style={styles.teacherSub}>{nearbyTeachers.length} tutors</Text>
                  </View>

                  {nearbyTeachers.length === 0 ? (
                    <VsNativeEmptyState
                      title="No tutors matched"
                      description="Try clearing the search or choosing another filter chip."
                    />
                  ) : (
                    nearbyTeachers.map((t) => (
                      <VsNativeCard key={t.teacherId}>
                        <View style={styles.sectionHeaderRow}>
                          <Text style={styles.featuredTitle}>{t.fullName}</Text>
                          <VsNativeBadge label={`₹${t.expectedMonthlyFee}/mo`} tone="accent" />
                        </View>
                        <Text style={styles.bodyText}>
                          {t.qualification} · {t.teachingExperienceYears} yrs exp{"\n"}
                          {t.residentialArea} · {t.subjects.join(", ")}
                        </Text>
                        <View style={[styles.featuredActions, { marginTop: SPACING_TOKENS[3] }]}>
                          <VsNativeButton
                            label="Send Tuition Request"
                            variant="primary"
                            onPress={() => setRequestTargetTeacher(t)}
                            style={{ flex: 1 }}
                          />
                          <VsNativeButton
                            label="Filter All"
                            variant="secondary"
                            onPress={() => navigation.navigate("DiscoverTeachers")}
                          />
                        </View>
                      </VsNativeCard>
                    ))
                  )}
                </>
              ) : null}

              {studentTab === "discover" ? (
                <VsNativeCard>
                  <Text style={styles.sectionTitle}>Full Teacher Discovery</Text>
                  <Text style={styles.bodyText}>
                    Open the advanced search view to filter by area, class, budget, and distance.
                  </Text>
                  <View style={{ marginTop: SPACING_TOKENS[3] }}>
                    <VsNativeButton
                      label="Open Tutor Directory"
                      variant="primary"
                      onPress={() => navigation.navigate("DiscoverTeachers")}
                    />
                  </View>
                </VsNativeCard>
              ) : null}

              {studentTab === "schedule" ? (
                studentPortal?.assignedTeacher ? (
                  <VsNativeCard variant="brand">
                    <VsNativeBadge
                      label={`Assigned · ${studentPortal.assignedTeacher.teacherId}`}
                      tone="accent"
                    />
                    <Text style={styles.brandTitle}>{studentPortal.assignedTeacher.fullName}</Text>
                    <Text style={styles.brandSub}>
                      {studentPortal.assignedTeacher.qualification} (
                      {studentPortal.assignedTeacher.institution}){"\n"}
                      Subjects: {studentPortal.assignedTeacher.subjects.join(", ")}{"\n"}
                      Schedule: {studentPortal.assignedTeacher.scheduleSummary}{"\n"}
                      Area: {studentPortal.assignedTeacher.residentialArea} · ₹
                      {studentPortal.assignedTeacher.monthlyFee}/mo
                    </Text>
                  </VsNativeCard>
                ) : (
                  <VsNativeEmptyState
                    title="No assigned schedule"
                    description="Submit a tuition request from Home or Discover to get paired."
                  />
                )
              ) : null}

              {studentTab === "attendance" ? (
                <VsNativeCard>
                  <Text style={styles.sectionTitle}>
                    Attendance History ({studentAttendance.length})
                  </Text>
                  {studentAttendance.length === 0 ? (
                    <Text style={styles.bodyText}>No sessions logged yet.</Text>
                  ) : (
                    studentAttendance.slice(0, 6).map((a) => (
                      <Text key={a.id} style={styles.bodyText}>
                        • {a.dateKey} · {a.teacherName} · {a.status} ({a.totalDurationMinutes} min)
                      </Text>
                    ))
                  )}
                </VsNativeCard>
              ) : null}

              {studentTab === "profile" ? (
                <VsNativeCard>
                  <Text style={styles.sectionTitle}>
                    {studentPortal?.student.studentId ?? user.uniqueLoginId} · Class{" "}
                    {studentPortal?.student.classLevel ?? "-"}
                  </Text>
                  <Text style={styles.bodyText}>
                    Guardian: {studentPortal?.student.parentName ?? "-"} (
                    {studentPortal?.student.parentPhone ?? "-"}){"\n"}
                    Fee: ₹{studentPortal?.student.monthlyFee ?? 0}/mo
                  </Text>
                  <View style={{ marginTop: SPACING_TOKENS[4], gap: SPACING_TOKENS[3] }}>
                    <VsNativeButton
                      label={
                        studentPortal?.student.profilePhotoUrl
                          ? "Update Student Photo"
                          : "Upload Student Photo"
                      }
                      variant="secondary"
                      loading={uploadingStudentPhoto}
                      onPress={handleUploadStudentPhotoMobile}
                    />
                    <VsNativeButton
                      label="Fees, Receipts & Support"
                      variant="primary"
                      onPress={() => navigation.navigate("FeesAndSupport")}
                    />
                    <VsNativeButton label="Sign Out" variant="secondary" onPress={logout} />
                  </View>
                </VsNativeCard>
              ) : null}
            </>
          )}
        </ScrollView>

        <View style={styles.bottomTabBar}>
          {(
            [
              { id: "home", label: "Home" },
              { id: "discover", label: "Discover" },
              { id: "schedule", label: "Schedule" },
              { id: "attendance", label: "Attendance" },
              { id: "profile", label: "Profile" },
            ] as const
          ).map((item) => {
            const active = studentTab === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setStudentTab(item.id)}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <MobileScheduleSlotPickerModal
          visible={Boolean(requestTargetTeacher)}
          teacherName={requestTargetTeacher?.fullName}
          onClose={() => setRequestTargetTeacher(null)}
          onConfirm={(timing) => {
            if (requestTargetTeacher) {
              requestTutorMobile(requestTargetTeacher, timing);
            }
          }}
        />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <VsNativeCard variant="brand">
        <VsNativeBadge label={`${user.uniqueLoginId} · ${user.role}`} tone="accent" />
        <Text style={styles.brandTitle}>Hello, {user.fullName}</Text>
        <Text style={styles.brandSub}>
          Authenticated via Firebase & MongoDB RBAC ({permissions.length} granted permissions).
        </Text>
      </VsNativeCard>

      {loadingData ? (
        <VsNativeLoadingState label="Syncing workspace…" />
      ) : user.role === "ADMIN" && adminStats ? (
        <VsNativeCard>
          <Text style={styles.sectionTitle}>Platform Overview</Text>
          <Text style={styles.bodyText}>
            Total Teachers: {adminStats.totalTeachers} (Active: {adminStats.activeTeachers}){"\n"}
            Total Students: {adminStats.totalStudents} (Pending Enrolments:{" "}
            {adminStats.pendingEnrollments}){"\n"}
            Active Sessions: {adminStats.activeSessionsCount} · Attendance:{" "}
            {adminStats.attendanceRatePercent}%
          </Text>
        </VsNativeCard>
      ) : studentPortal ? (
        <VsNativeCard>
          <Text style={styles.sectionTitle}>
            {studentPortal.student.studentId} · Class {studentPortal.student.classLevel}
          </Text>
          <Text style={styles.bodyText}>
            Subjects: {studentPortal.student.subjects.join(", ")}{"\n"}
            Assigned Teacher:{" "}
            {studentPortal.assignedTeacher
              ? `${studentPortal.assignedTeacher.fullName} (${studentPortal.assignedTeacher.teacherId})`
              : "Pending assignment"}
          </Text>
        </VsNativeCard>
      ) : (
        <VsNativeCard>
          <Text style={styles.sectionTitle}>Active Account Scope</Text>
          <Text style={styles.bodyText}>
            • Role-scoped navigation ({user.role}){"\n"}• Secure token persistence via Expo
            SecureStore
          </Text>
        </VsNativeCard>
      )}

      <View style={styles.footer}>
        <VsNativeButton
          label="Discover Verified Tutors"
          variant="accent"
          onPress={() => navigation.navigate("DiscoverTeachers")}
        />
        <VsNativeButton
          label="Notifications"
          variant="secondary"
          onPress={() => navigation.navigate("Notifications")}
        />
        <VsNativeButton label="Sign Out" variant="secondary" onPress={logout} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  teacherRoot: {
    flex: 1,
    backgroundColor: LIGHT_THEME.backgroundPrimary,
  },
  container: {
    padding: SPACING_TOKENS[5],
    gap: SPACING_TOKENS[4],
    paddingBottom: 96,
  },
  teacherTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING_TOKENS[3],
  },
  teacherName: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.display,
    fontSize: 22,
    fontWeight: "700",
    color: LIGHT_THEME.surfaceBrand,
  },
  teacherSub: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 13,
    color: LIGHT_THEME.textSecondary,
  },
  kpiRow: {
    flexDirection: "row",
    gap: SPACING_TOKENS[3],
  },
  kpiBox: {
    flex: 1,
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS_TOKENS.lg,
    borderWidth: 1.5,
    borderColor: LIGHT_THEME.borderSubtle,
    padding: SPACING_TOKENS[3],
  },
  kpiLabel: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 12,
    color: LIGHT_THEME.textSecondary,
    fontWeight: "600",
  },
  kpiValue: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.display,
    fontSize: 24,
    fontWeight: "700",
    color: LIGHT_THEME.surfaceBrand,
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  featuredCard: {
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS_TOKENS.xl,
    borderWidth: 2,
    borderColor: LIGHT_THEME.surfaceBrand,
    padding: SPACING_TOKENS[4],
    gap: SPACING_TOKENS[3],
  },
  featuredTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 17,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  miniGrid: {
    flexDirection: "row",
    gap: SPACING_TOKENS[2],
  },
  miniPill: {
    flex: 1,
    backgroundColor: LIGHT_THEME.backgroundSecondary,
    borderRadius: RADIUS_TOKENS.md,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    padding: SPACING_TOKENS[2],
  },
  miniTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 12,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  miniSub: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 11,
    color: LIGHT_THEME.textSecondary,
  },
  featuredActions: {
    flexDirection: "row",
    gap: SPACING_TOKENS[2],
  },
  bottomTabBar: {
    flexDirection: "row",
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderTopWidth: 2,
    borderTopColor: LIGHT_THEME.borderSubtle,
    paddingHorizontal: SPACING_TOKENS[2],
    paddingVertical: SPACING_TOKENS[2],
    gap: SPACING_TOKENS[1],
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS_TOKENS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBtnActive: {
    backgroundColor: BRAND_PALETTE.cobalt.primary,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: LIGHT_THEME.textSecondary,
  },
  tabLabelActive: {
    color: BRAND_PALETTE.cobalt.onPrimary,
  },
  brandTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.display,
    fontSize: 26,
    fontWeight: "600",
    color: LIGHT_THEME.textOnBrand,
    marginTop: SPACING_TOKENS[3],
  },
  brandSub: {
    fontSize: 14,
    color: LIGHT_THEME.textOnBrand,
    marginTop: SPACING_TOKENS[1],
  },
  sectionTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 18,
    fontWeight: "600",
    color: LIGHT_THEME.textPrimary,
  },
  bodyText: {
    fontSize: 14,
    color: LIGHT_THEME.textSecondary,
    lineHeight: 21,
  },
  footer: {
    marginTop: SPACING_TOKENS[3],
    gap: SPACING_TOKENS[3],
  },
  assignedCard: {
    backgroundColor: LIGHT_THEME.backgroundSecondary,
    borderRadius: RADIUS_TOKENS.lg,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    padding: SPACING_TOKENS[4],
    gap: SPACING_TOKENS[2],
  },
  assignedTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: LIGHT_THEME.surfaceBrand,
  },
  assignedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING_TOKENS[3],
  },
  searchPill: {
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS_TOKENS.pill,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    paddingHorizontal: SPACING_TOKENS[4],
    paddingVertical: SPACING_TOKENS[3],
    fontSize: 14,
    color: LIGHT_THEME.textPrimary,
  },
  chipRow: {
    gap: SPACING_TOKENS[2],
    paddingVertical: SPACING_TOKENS[1],
  },
  chipBtn: {
    backgroundColor: LIGHT_THEME.surfaceAccent,
    borderRadius: RADIUS_TOKENS.pill,
    paddingHorizontal: SPACING_TOKENS[4],
    paddingVertical: SPACING_TOKENS[2],
  },
  chipBtnActive: {
    backgroundColor: LIGHT_THEME.surfaceBrand,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: LIGHT_THEME.textOnAccent,
  },
  chipTextActive: {
    color: BRAND_PALETTE.cobalt.onPrimary,
  },
  studentNotice: {
    backgroundColor: LIGHT_THEME.surfaceAccentSoft,
    color: LIGHT_THEME.textPrimary,
    padding: SPACING_TOKENS[3],
    borderRadius: RADIUS_TOKENS.md,
    fontWeight: "600",
  },
  studentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
  },
});
