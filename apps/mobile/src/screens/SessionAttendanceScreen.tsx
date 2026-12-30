import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import {
  BRAND_PALETTE,
  LIGHT_THEME,
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@vidya-sarthi/config";
import {
  AssignedStudentDetailDTO,
  ConsentRecordDTO,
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

const PENDING_AUDIO_QUEUE_KEY = "vidya_sarthi_pending_audio_uploads";

interface PendingAudioUpload {
  localUri: string;
  sessionId: string;
  durationSeconds: number;
  createdAt: string;
}

export function SessionAttendanceScreen() {
  const [students, setStudents] = useState<AssignedStudentDetailDTO[]>([]);
  const [activeSession, setActiveSession] = useState<TuitionSessionSummary | null>(null);
  const [consents, setConsents] = useState<ConsentRecordDTO[]>([]);
  const [pendingUploads, setPendingUploads] = useState<PendingAudioUpload[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();

  // Explicit audio recording state (never auto-started)
  const recordingRef = useRef<Audio.Recording | null>(null);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  useEffect(() => {
    if (!isRecordingAudio) return;
    const timer = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecordingAudio]);

  const loadPendingQueue = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(PENDING_AUDIO_QUEUE_KEY);
      setPendingUploads(raw ? (JSON.parse(raw) as PendingAudioUpload[]) : []);
    } catch {
      setPendingUploads([]);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) return;
      const [studentsRes, sessionsRes, consentsRes] = await Promise.all([
        mobileApiRequest<{ items: AssignedStudentDetailDTO[] }>("/teacher/students", { token }),
        mobileApiRequest<{ activeSession: TuitionSessionSummary | null }>("/sessions/mine", {
          token,
        }),
        mobileApiRequest<{ items: ConsentRecordDTO[] }>("/consents", { token }),
      ]);
      setStudents(studentsRes.items);
      setActiveSession(sessionsRes.activeSession);
      setConsents(consentsRes.items);
      await loadPendingQueue();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not load session data.");
    } finally {
      setLoading(false);
    }
  }, [loadPendingQueue]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSessionConsent = activeSession
    ? consents.find(
        (c) =>
          c.studentId === activeSession.studentId &&
          c.status === "ACTIVE" &&
          c.allPartiesConsented
      )
    : undefined;

  async function uploadAudioToCloudinary(item: PendingAudioUpload) {
    const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
    if (!token) throw new Error("Authentication required.");

    const sig = await mobileApiRequest<{
      cloudName: string;
      apiKey: string;
      timestamp: number;
      folder: string;
      signature: string;
    }>("/uploads/cloudinary-signature", {
      method: "POST",
      token,
      body: JSON.stringify({ folder: "recordings", resourceType: "video" }),
    });

    const formData = new FormData();
    formData.append("file", {
      uri: item.localUri,
      name: `session_${item.sessionId}.m4a`,
      type: "audio/m4a",
    } as unknown as Blob);
    formData.append("api_key", sig.apiKey);
    formData.append("timestamp", String(sig.timestamp));
    formData.append("folder", sig.folder);
    formData.append("signature", sig.signature);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/video/upload`,
      { method: "POST", body: formData }
    );
    const uploaded = (await uploadRes.json()) as {
      secure_url?: string;
      public_id?: string;
    };
    if (!uploadRes.ok || !uploaded.secure_url || !uploaded.public_id) {
      throw new Error("Audio upload to Cloudinary failed.");
    }

    await mobileApiRequest("/recordings", {
      method: "POST",
      token,
      body: JSON.stringify({
        sessionId: item.sessionId,
        audioUrl: uploaded.secure_url,
        cloudinaryPublicId: uploaded.public_id,
        durationSeconds: Math.max(1, item.durationSeconds),
      }),
    });
  }

  async function handleStartAudioRecording() {
    if (!activeSession || !activeSessionConsent) {
      setNotice("Informed multi-party consent is required before recording audio.");
      return;
    }
    setNotice(undefined);
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        setNotice("Microphone permission is required to record.");
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setRecordingSeconds(0);
      setIsRecordingAudio(true);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not start audio recording.");
    }
  }

  async function handleStopAudioRecording() {
    if (!recordingRef.current || !activeSession) return;
    setBusy(true);
    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      setIsRecordingAudio(false);
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

      if (!uri) {
        setNotice("No audio file captured.");
        return;
      }

      const job: PendingAudioUpload = {
        localUri: uri,
        sessionId: activeSession.id,
        durationSeconds: Math.max(1, recordingSeconds),
        createdAt: new Date().toISOString(),
      };

      try {
        await uploadAudioToCloudinary(job);
        setNotice("Session audio recording encrypted in transit and saved.");
      } catch {
        const updatedQueue = [...pendingUploads, job];
        await AsyncStorage.setItem(PENDING_AUDIO_QUEUE_KEY, JSON.stringify(updatedQueue));
        setPendingUploads(updatedQueue);
        setNotice("Network unavailable — audio saved locally for retry upload.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRetryPendingUploads() {
    if (pendingUploads.length === 0) return;
    setBusy(true);
    const remaining: PendingAudioUpload[] = [];
    for (const item of pendingUploads) {
      try {
        await uploadAudioToCloudinary(item);
      } catch {
        remaining.push(item);
      }
    }
    await AsyncStorage.setItem(PENDING_AUDIO_QUEUE_KEY, JSON.stringify(remaining));
    setPendingUploads(remaining);
    setNotice(
      remaining.length === 0
        ? "All queued audio recordings uploaded successfully."
        : `${remaining.length} recording(s) still pending network connectivity.`
    );
    setBusy(false);
  }

  async function captureSelfieAndGps(): Promise<{
    selfieUrl: string;
    lat: number;
    lng: number;
    accuracyMeters?: number;
    isMockLocation?: boolean;
  }> {
    const camPerm = await ImagePicker.requestCameraPermissionsAsync();
    if (!camPerm.granted) {
      throw new Error("Camera permission is required for attendance verification.");
    }

    const locPerm = await Location.requestForegroundPermissionsAsync();
    if (!locPerm.granted) {
      throw new Error("Location permission is required to verify tuition proximity.");
    }

    const photo = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      cameraType: ImagePicker.CameraType.front,
      quality: 0.7,
    });
    if (photo.canceled || !photo.assets?.[0]) {
      throw new Error("Verification selfie capture was cancelled.");
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
    if (!token) throw new Error("Authentication required.");

    const sig = await mobileApiRequest<{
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

    const asset = photo.assets[0];
    const formData = new FormData();
    formData.append("file", {
      uri: asset.uri,
      name: "selfie.jpg",
      type: asset.mimeType ?? "image/jpeg",
    } as unknown as Blob);
    formData.append("api_key", sig.apiKey);
    formData.append("timestamp", String(sig.timestamp));
    formData.append("folder", sig.folder);
    formData.append("signature", sig.signature);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
      { method: "POST", body: formData }
    );
    const uploaded = (await uploadRes.json()) as { secure_url?: string };
    if (!uploadRes.ok || !uploaded.secure_url) {
      throw new Error("Failed to upload verification selfie.");
    }

    return {
      selfieUrl: uploaded.secure_url,
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracyMeters: position.coords.accuracy ?? undefined,
      isMockLocation: position.mocked,
    };
  }

  async function handleStart(studentId: string) {
    setBusy(true);
    setNotice(undefined);
    try {
      const payload = await captureSelfieAndGps();
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) throw new Error("Authentication required.");
      const started = await mobileApiRequest<TuitionSessionSummary>("/sessions/start", {
        method: "POST",
        token,
        body: JSON.stringify({
          studentId,
          ...payload,
          deviceTimestamp: new Date().toISOString(),
        }),
      });
      setNotice(`Session started (${started.startDistanceMeters}m from student address).`);
      await loadData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not start tuition session.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEnd() {
    if (!activeSession) return;
    if (isRecordingAudio) {
      setNotice("Stop active audio recording before ending tuition.");
      return;
    }
    setBusy(true);
    setNotice(undefined);
    try {
      const payload = await captureSelfieAndGps();
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) throw new Error("Authentication required.");
      const ended = await mobileApiRequest<TuitionSessionSummary>(
        `/sessions/${activeSession.id}/end`,
        {
          method: "POST",
          token,
          body: JSON.stringify({
            ...payload,
            deviceTimestamp: new Date().toISOString(),
          }),
        }
      );
      setNotice(`Session ended (${ended.durationMinutes ?? 0} min) · ${ended.attendanceStatus}`);
      await loadData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not end tuition session.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <VsNativeLoadingState label="Loading tuition session controls…" />;
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {pendingUploads.length > 0 ? (
        <VsNativeCard>
          <Text style={styles.title}>Offline Audio Queue ({pendingUploads.length})</Text>
          <Text style={styles.body}>
            Pending local recordings waiting for internet connectivity.
          </Text>
          <View style={{ marginTop: SPACING_TOKENS[3] }}>
            <VsNativeButton
              label="Retry Pending Audio Uploads"
              variant="accent"
              loading={busy}
              onPress={handleRetryPendingUploads}
            />
          </View>
        </VsNativeCard>
      ) : null}

      {activeSession ? (
        <VsNativeCard variant="brand">
          <VsNativeBadge label="ACTIVE TUITION SESSION" tone="accent" />
          <Text style={styles.brandTitle}>
            {activeSession.studentName} ({activeSession.studentId})
          </Text>
          <Text style={styles.brandSub}>
            Started: {new Date(activeSession.startedAt).toLocaleTimeString()} · Start dist:{" "}
            {activeSession.startDistanceMeters}m
          </Text>

          {isRecordingAudio ? (
            <View style={styles.recordingBanner}>
              <Text style={styles.recordingText}>
                ● RECORDING AUDIO LIVE · {recordingSeconds}s
              </Text>
            </View>
          ) : null}

          <View style={{ marginTop: SPACING_TOKENS[4], gap: SPACING_TOKENS[3] }}>
            {activeSessionConsent ? (
              isRecordingAudio ? (
                <VsNativeButton
                  label="Stop Recording"
                  variant="accent"
                  loading={busy}
                  onPress={handleStopAudioRecording}
                />
              ) : (
                <VsNativeButton
                  label="Start Consented Audio Recording"
                  variant="secondary"
                  disabled={busy}
                  onPress={handleStartAudioRecording}
                />
              )
            ) : (
              <Text style={styles.brandSub}>
                Audio recording disabled until Teacher, Parent/Guardian, and Student consent is
                active.
              </Text>
            )}

            <VsNativeButton
              label="END TUITION"
              variant="accent"
              loading={busy}
              onPress={handleEnd}
            />
          </View>
        </VsNativeCard>
      ) : null}

      {students.length === 0 ? (
        <VsNativeEmptyState
          title="No assigned students"
          description="Assigned students will appear here so you can start verified sessions."
        />
      ) : (
        students.map((s) => (
          <VsNativeCard key={s.studentId}>
            <Text style={styles.title}>
              {s.fullName} ({s.studentId})
            </Text>
            <Text style={styles.body}>
              Class {s.classLevel} · {s.subjects.join(", ")}
              {"\n"}
              Address: {s.fullAddress}
              {"\n"}
              Timing: {s.scheduleSummary}
            </Text>
            <View style={{ marginTop: SPACING_TOKENS[3] }}>
              <VsNativeButton
                label="START TUITION"
                variant="primary"
                disabled={Boolean(activeSession)}
                loading={busy}
                onPress={() => handleStart(s.studentId)}
              />
            </View>
          </VsNativeCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACING_TOKENS[5],
    gap: SPACING_TOKENS[4],
  },
  notice: {
    backgroundColor: LIGHT_THEME.surfaceAccentSoft,
    color: LIGHT_THEME.textPrimary,
    padding: SPACING_TOKENS[3],
    fontWeight: "600",
  },
  recordingBanner: {
    marginTop: SPACING_TOKENS[3],
    backgroundColor: BRAND_PALETTE.berry.tint,
    padding: SPACING_TOKENS[3],
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.berry.deep,
  },
  recordingText: {
    color: BRAND_PALETTE.berry.onTint,
    fontWeight: "700",
    textAlign: "center",
  },
  brandTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 20,
    fontWeight: "700",
    color: LIGHT_THEME.textOnBrand,
    marginTop: SPACING_TOKENS[2],
  },
  brandSub: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textOnBrand,
    marginTop: SPACING_TOKENS[1],
  },
  title: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 18,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  body: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textSecondary,
    lineHeight: 20,
    marginTop: SPACING_TOKENS[1],
  },
});
