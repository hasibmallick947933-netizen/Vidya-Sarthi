import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { LIGHT_THEME, SPACING_TOKENS, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import { ComplaintDTO, PaymentSummary } from "@vidya-sarthi/shared";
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

export function FeesAndSupportScreen() {
  const [payments, setPayments] = useState<PaymentSummary[]>([]);
  const [complaints, setComplaints] = useState<ComplaintDTO[]>([]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) return;
      const [payRes, compRes] = await Promise.all([
        mobileApiRequest<{ items: PaymentSummary[] }>("/student/payments", { token }),
        mobileApiRequest<{ items: ComplaintDTO[] }>("/complaints/mine", { token }),
      ]);
      setPayments(payRes.items);
      setComplaints(compRes.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submitSupport() {
    if (subject.trim().length < 3 || description.trim().length < 8) {
      setNotice("Enter a subject and description for your support request.");
      return;
    }
    setSubmitting(true);
    setNotice(undefined);
    try {
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) return;
      await mobileApiRequest("/complaints", {
        method: "POST",
        token,
        body: JSON.stringify({ subject, description, priority: "MEDIUM" }),
      });
      setSubject("");
      setDescription("");
      setNotice("Support request submitted to administration.");
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not submit request.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <VsNativeLoadingState label="Loading fees and support…" />;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      <Text style={styles.sectionTitle}>Tuition Fees ({payments.length})</Text>
      {payments.length === 0 ? (
        <VsNativeEmptyState
          title="No fee invoices"
          description="Monthly fee invoices and verified receipts will appear here."
        />
      ) : (
        payments.map((p) => (
          <VsNativeCard key={p.id}>
            <VsNativeBadge
              label={`${p.billingMonth} · ${p.status}`}
              tone={p.status === "PAID" ? "success" : "warning"}
            />
            <Text style={styles.cardTitle}>₹{p.amount}</Text>
            <Text style={styles.cardBody}>
              {p.receiptNumber ? `Receipt: ${p.receiptNumber}` : "Awaiting verification"}
            </Text>
          </VsNativeCard>
        ))
      )}

      <VsNativeCard>
        <Text style={styles.sectionTitle}>Submit Complaint / Support Request</Text>
        <VsNativeInput label="Subject" value={subject} onChangeText={setSubject} />
        <VsNativeInput
          label="Description"
          multiline
          value={description}
          onChangeText={setDescription}
        />
        <VsNativeButton label="Submit Request" loading={submitting} onPress={submitSupport} />
      </VsNativeCard>

      {complaints.map((c) => (
        <VsNativeCard key={c.id}>
          <VsNativeBadge label={`${c.priority} · ${c.status}`} tone="accent" />
          <Text style={styles.cardTitle}>{c.subject}</Text>
          <Text style={styles.cardBody}>{c.resolutionNotes ?? c.description}</Text>
        </VsNativeCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: SPACING_TOKENS[5], gap: SPACING_TOKENS[4] },
  notice: {
    backgroundColor: LIGHT_THEME.surfaceAccentSoft,
    color: LIGHT_THEME.textPrimary,
    padding: SPACING_TOKENS[3],
    fontWeight: "600",
  },
  sectionTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 20,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  cardTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 17,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
    marginTop: SPACING_TOKENS[2],
  },
  cardBody: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textSecondary,
    marginTop: SPACING_TOKENS[1],
  },
});
