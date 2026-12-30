export const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];
export type Meridiem = "AM" | "PM";

export interface DayTimeSlot {
  days: DayOfWeek[];
  startHour: number;
  startMinute: number;
  startMeridiem: Meridiem;
  endHour: number;
  endMinute: number;
  endMeridiem: Meridiem;
}

export function formatTime12h(hour: number, minute: number, meridiem: Meridiem): string {
  const mm = String(minute).padStart(2, "0");
  return `${hour}:${mm} ${meridiem}`;
}

export function toMinutes24h(hour: number, minute: number, meridiem: Meridiem): number {
  const normalizedHour = hour % 12 + (meridiem === "PM" ? 12 : 0);
  return normalizedHour * 60 + minute;
}

export function isValidDayTimeSlot(slot: DayTimeSlot): string | null {
  if (slot.days.length === 0) {
    return "Select at least one day of the week.";
  }
  const start = toMinutes24h(slot.startHour, slot.startMinute, slot.startMeridiem);
  const end = toMinutes24h(slot.endHour, slot.endMinute, slot.endMeridiem);
  if (end <= start) {
    return "End time must be after start time.";
  }
  return null;
}

export function formatSingleSlot(slot: DayTimeSlot): string {
  const dayStr = slot.days.join("/");
  const startStr = formatTime12h(slot.startHour, slot.startMinute, slot.startMeridiem);
  const endStr = formatTime12h(slot.endHour, slot.endMinute, slot.endMeridiem);
  return `${dayStr} ${startStr}–${endStr}`;
}

export function formatDayTimeSlots(slots: DayTimeSlot[]): string {
  if (slots.length === 0) return "";
  const joined = slots.map(formatSingleSlot).join("; ");
  return joined.length <= 120 ? joined : `${joined.slice(0, 117)}...`;
}
