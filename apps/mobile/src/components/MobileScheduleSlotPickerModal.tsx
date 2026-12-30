import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  BRAND_PALETTE,
  LIGHT_THEME,
  RADIUS_TOKENS,
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@vidya-sarthi/config";
import {
  DAYS_OF_WEEK,
  DayOfWeek,
  DayTimeSlot,
  Meridiem,
  formatDayTimeSlots,
  formatSingleSlot,
  isValidDayTimeSlot,
} from "@vidya-sarthi/shared";
import { VsNativeButton } from "@vidya-sarthi/ui/native";

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

const DEFAULT_SLOT: DayTimeSlot = {
  days: ["Mon", "Wed", "Fri"],
  startHour: 5,
  startMinute: 30,
  startMeridiem: "PM",
  endHour: 7,
  endMinute: 0,
  endMeridiem: "PM",
};

export function MobileScheduleSlotPickerModal({
  visible,
  teacherName,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  teacherName?: string;
  onClose: () => void;
  onConfirm: (formattedTiming: string) => void;
}) {
  const [builder, setBuilder] = useState<DayTimeSlot>(DEFAULT_SLOT);
  const [slots, setSlots] = useState<DayTimeSlot[]>([]);
  const [error, setError] = useState<string | undefined>();

  function toggleDay(day: DayOfWeek) {
    setError(undefined);
    setBuilder((prev) => {
      const exists = prev.days.includes(day);
      const nextDays = exists
        ? prev.days.filter((d) => d !== day)
        : DAYS_OF_WEEK.filter((d) => d === day || prev.days.includes(d));
      return { ...prev, days: nextDays };
    });
  }

  function handleAddSlot() {
    const err = isValidDayTimeSlot(builder);
    if (err) {
      setError(err);
      return;
    }
    setError(undefined);
    setSlots((prev) => [...prev, { ...builder, days: [...builder.days] }]);
  }

  function handleConfirm() {
    let nextSlots = [...slots];
    if (nextSlots.length === 0) {
      const err = isValidDayTimeSlot(builder);
      if (err) {
        setError(err);
        return;
      }
      nextSlots = [{ ...builder, days: [...builder.days] }];
    }
    const formatted = formatDayTimeSlots(nextSlots);
    setSlots([]);
    setError(undefined);
    onConfirm(formatted);
  }

  function stepValue<T>(list: T[], current: T, delta: number): T {
    const idx = list.indexOf(current);
    const nextIdx = (idx + delta + list.length) % list.length;
    return list[nextIdx]!;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Text style={styles.title}>Preferred Days &amp; Time Slots</Text>
            {teacherName ? (
              <Text style={styles.subtitle}>For tuition request to {teacherName}</Text>
            ) : null}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Text style={styles.sectionLabel}>1. Select Days</Text>
            <View style={styles.dayGrid}>
              {DAYS_OF_WEEK.map((day) => {
                const selected = builder.days.includes(day);
                return (
                  <Pressable
                    key={day}
                    onPress={() => toggleDay(day)}
                    style={[styles.dayPill, selected && styles.dayPillSelected]}
                  >
                    <Text style={[styles.dayText, selected && styles.dayTextSelected]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Starting Time */}
            <View style={styles.timeBox}>
              <Text style={styles.sectionLabel}>2. Starting Time</Text>
              <View style={styles.timeRow}>
                <View style={styles.stepper}>
                  <Text style={styles.unitLabel}>Hr</Text>
                  <View style={styles.stepControls}>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          startHour: stepValue(HOURS, p.startHour, -1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>-</Text>
                    </Pressable>
                    <Text style={styles.stepVal}>{String(builder.startHour).padStart(2, "0")}</Text>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          startHour: stepValue(HOURS, p.startHour, 1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.stepper}>
                  <Text style={styles.unitLabel}>Min</Text>
                  <View style={styles.stepControls}>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          startMinute: stepValue(MINUTES, p.startMinute, -1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>-</Text>
                    </Pressable>
                    <Text style={styles.stepVal}>{String(builder.startMinute).padStart(2, "0")}</Text>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          startMinute: stepValue(MINUTES, p.startMinute, 1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.ampmWrap}>
                  {(["AM", "PM"] as Meridiem[]).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setBuilder((p) => ({ ...p, startMeridiem: m }))}
                      style={[styles.ampmBtn, builder.startMeridiem === m && styles.ampmBtnActive]}
                    >
                      <Text
                        style={[
                          styles.ampmText,
                          builder.startMeridiem === m && styles.ampmTextActive,
                        ]}
                      >
                        {m}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            {/* Ending Time */}
            <View style={styles.timeBox}>
              <Text style={styles.sectionLabel}>3. Ending Time</Text>
              <View style={styles.timeRow}>
                <View style={styles.stepper}>
                  <Text style={styles.unitLabel}>Hr</Text>
                  <View style={styles.stepControls}>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          endHour: stepValue(HOURS, p.endHour, -1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>-</Text>
                    </Pressable>
                    <Text style={styles.stepVal}>{String(builder.endHour).padStart(2, "0")}</Text>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          endHour: stepValue(HOURS, p.endHour, 1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.stepper}>
                  <Text style={styles.unitLabel}>Min</Text>
                  <View style={styles.stepControls}>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          endMinute: stepValue(MINUTES, p.endMinute, -1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>-</Text>
                    </Pressable>
                    <Text style={styles.stepVal}>{String(builder.endMinute).padStart(2, "0")}</Text>
                    <Pressable
                      onPress={() =>
                        setBuilder((p) => ({
                          ...p,
                          endMinute: stepValue(MINUTES, p.endMinute, 1),
                        }))
                      }
                      style={styles.stepBtn}
                    >
                      <Text style={styles.stepBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.ampmWrap}>
                  {(["AM", "PM"] as Meridiem[]).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setBuilder((p) => ({ ...p, endMeridiem: m }))}
                      style={[styles.ampmBtn, builder.endMeridiem === m && styles.ampmBtnActive]}
                    >
                      <Text
                        style={[styles.ampmText, builder.endMeridiem === m && styles.ampmTextActive]}
                      >
                        {m}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.previewRow}>
              <Text style={styles.previewText}>{formatSingleSlot(builder)}</Text>
              <VsNativeButton label="+ Add Slot" variant="secondary" onPress={handleAddSlot} />
            </View>

            {slots.length > 0 ? (
              <View style={styles.slotsList}>
                {slots.map((s, idx) => (
                  <View key={`${formatSingleSlot(s)}-${idx}`} style={styles.slotChip}>
                    <Text style={styles.slotChipText}>{formatSingleSlot(s)}</Text>
                    <Pressable onPress={() => setSlots((prev) => prev.filter((_, i) => i !== idx))}>
                      <Text style={styles.slotRemove}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.footerRow}>
              <VsNativeButton label="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
              <VsNativeButton
                label="Confirm & Send"
                variant="primary"
                onPress={handleConfirm}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(13, 28, 46, 0.55)",
    justifyContent: "center",
    padding: SPACING_TOKENS[4],
  },
  card: {
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS_TOKENS.xl,
    padding: SPACING_TOKENS[4],
    maxHeight: "88%",
  },
  scrollBody: {
    gap: SPACING_TOKENS[3],
  },
  title: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.display,
    fontSize: 20,
    fontWeight: "600",
    color: LIGHT_THEME.surfaceBrand,
  },
  subtitle: {
    fontSize: 13,
    color: LIGHT_THEME.textSecondary,
  },
  errorText: {
    backgroundColor: BRAND_PALETTE.berry.tint,
    color: BRAND_PALETTE.berry.onTint,
    padding: SPACING_TOKENS[2],
    borderRadius: RADIUS_TOKENS.sm,
    fontSize: 12,
    fontWeight: "600",
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: LIGHT_THEME.textPrimary,
  },
  dayGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  dayPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS_TOKENS.pill,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    backgroundColor: LIGHT_THEME.surfaceElevated,
  },
  dayPillSelected: {
    backgroundColor: LIGHT_THEME.surfaceBrand,
    borderColor: LIGHT_THEME.surfaceBrand,
  },
  dayText: {
    fontSize: 12,
    fontWeight: "600",
    color: LIGHT_THEME.textPrimary,
  },
  dayTextSelected: {
    color: LIGHT_THEME.textOnBrand,
  },
  timeBox: {
    backgroundColor: LIGHT_THEME.backgroundSecondary,
    borderRadius: RADIUS_TOKENS.md,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    padding: SPACING_TOKENS[3],
    gap: SPACING_TOKENS[2],
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
  },
  stepper: {
    flex: 1,
    gap: 4,
  },
  unitLabel: {
    fontSize: 11,
    color: LIGHT_THEME.textSecondary,
    fontWeight: "600",
  },
  stepControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS_TOKENS.sm,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    paddingHorizontal: 6,
    height: 38,
  },
  stepBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepBtnText: {
    fontSize: 16,
    fontWeight: "700",
    color: LIGHT_THEME.surfaceBrand,
  },
  stepVal: {
    fontSize: 14,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  ampmWrap: {
    flexDirection: "row",
    borderRadius: RADIUS_TOKENS.sm,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    overflow: "hidden",
    backgroundColor: LIGHT_THEME.surfaceElevated,
    height: 38,
  },
  ampmBtn: {
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  ampmBtnActive: {
    backgroundColor: LIGHT_THEME.surfaceBrand,
  },
  ampmText: {
    fontSize: 12,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  ampmTextActive: {
    color: LIGHT_THEME.textOnBrand,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  previewText: {
    flex: 1,
    fontSize: 12,
    color: LIGHT_THEME.textSecondary,
    fontWeight: "600",
  },
  slotsList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  slotChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: LIGHT_THEME.surfaceAccent,
    borderRadius: RADIUS_TOKENS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  slotChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: LIGHT_THEME.textOnAccent,
  },
  slotRemove: {
    fontSize: 15,
    fontWeight: "700",
    color: LIGHT_THEME.textOnAccent,
  },
  footerRow: {
    flexDirection: "row",
    gap: SPACING_TOKENS[2],
    marginTop: SPACING_TOKENS[2],
  },
});
