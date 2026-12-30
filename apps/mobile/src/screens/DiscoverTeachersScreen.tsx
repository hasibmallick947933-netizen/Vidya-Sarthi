import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { LIGHT_THEME, SPACING_TOKENS, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import { PublicTeacherSummary } from "@vidya-sarthi/shared";
import {
  VsNativeBadge,
  VsNativeButton,
  VsNativeCard,
  VsNativeEmptyState,
  VsNativeInput,
  VsNativeLoadingState,
} from "@vidya-sarthi/ui/native";
import { mobileApiRequest } from "../config/api";
import { getFirebaseMobileAuth } from "../config/firebase";
import { MobileScheduleSlotPickerModal } from "../components/MobileScheduleSlotPickerModal";
import { useMobileAuth } from "../context/AuthContext";

export function DiscoverTeachersScreen() {
  const { user } = useMobileAuth();
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [teachers, setTeachers] = useState<PublicTeacherSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | undefined>();
  const [requestTarget, setRequestTarget] = useState<PublicTeacherSummary | null>(null);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        limit: "15",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(area.trim() ? { area: area.trim() } : {}),
      });
      const res = await mobileApiRequest<{ items: PublicTeacherSummary[] }>(
        `/discovery/teachers?${qs.toString()}`
      );
      setTeachers(res.items);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not load educators.");
    } finally {
      setLoading(false);
    }
  }, [area, search]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  async function requestTeacher(teacher: PublicTeacherSummary, preferredTiming: string) {
    setNotice(undefined);
    try {
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) throw new Error("Sign in required.");
      await mobileApiRequest("/discovery/tuition-requests", {
        method: "POST",
        token,
        body: JSON.stringify({
          teacherId: teacher.teacherId,
          classLevel: teacher.classesTaught[0] ?? 9,
          subjects: teacher.subjects.slice(0, 2),
          preferredTuitionTiming: preferredTiming,
        }),
      });
      setNotice(`Tuition request submitted for ${teacher.fullName} (${preferredTiming}).`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not submit tuition request.");
    } finally {
      setRequestTarget(null);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <VsNativeCard>
        <Text style={styles.title}>Discover Verified Tutors</Text>
        <VsNativeInput label="Search Subject / Name" value={search} onChangeText={setSearch} />
        <VsNativeInput label="Locality / Area" value={area} onChangeText={setArea} />
        <VsNativeButton label="Search Educators" onPress={loadTeachers} />
      </VsNativeCard>

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {loading ? (
        <VsNativeLoadingState label="Searching verified educators…" />
      ) : teachers.length === 0 ? (
        <VsNativeEmptyState
          title="No matching educators"
          description="Try clearing filters to see all approved tutors."
        />
      ) : (
        teachers.map((t) => (
          <VsNativeCard key={t.teacherId}>
            <VsNativeBadge label={`${t.residentialArea} · ₹${t.expectedMonthlyFee}/mo`} tone="accent" />
            <Text style={styles.cardTitle}>{t.fullName}</Text>
            <Text style={styles.cardBody}>
              {t.qualification} ({t.institution}) · {t.teachingExperienceYears} yrs exp{"\n"}
              Subjects: {t.subjects.join(", ")}{"\n"}
              Classes: {t.classesTaught.join(", ")}
            </Text>
            {user && (user.role === "STUDENT" || user.role === "PARENT") ? (
              <View style={{ marginTop: SPACING_TOKENS[3] }}>
                <VsNativeButton
                  label="Request Tuition"
                  variant="primary"
                  onPress={() => setRequestTarget(t)}
                />
              </View>
            ) : null}
          </VsNativeCard>
        ))
      )}

      <MobileScheduleSlotPickerModal
        visible={Boolean(requestTarget)}
        teacherName={requestTarget?.fullName}
        onClose={() => setRequestTarget(null)}
        onConfirm={(timing) => {
          if (requestTarget) {
            requestTeacher(requestTarget, timing);
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACING_TOKENS[5],
    gap: SPACING_TOKENS[4],
  },
  title: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 22,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
    marginBottom: SPACING_TOKENS[3],
  },
  notice: {
    backgroundColor: LIGHT_THEME.surfaceAccentSoft,
    color: LIGHT_THEME.textPrimary,
    padding: SPACING_TOKENS[3],
    fontWeight: "600",
  },
  cardTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 18,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
    marginTop: SPACING_TOKENS[2],
  },
  cardBody: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textSecondary,
    lineHeight: 20,
    marginTop: SPACING_TOKENS[1],
  },
});
