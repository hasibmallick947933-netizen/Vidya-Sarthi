"use client";

import React, { useId, useState } from "react";
import {
  DAYS_OF_WEEK,
  DayOfWeek,
  DayTimeSlot,
  Meridiem,
  formatDayTimeSlots,
  formatSingleSlot,
  isValidDayTimeSlot,
} from "@vidya-sarthi/shared";
import { VsAlert, VsButton, VsDialog } from "@vidya-sarthi/ui/web";

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

const DEFAULT_BUILDER: DayTimeSlot = {
  days: ["Mon", "Wed", "Fri"],
  startHour: 5,
  startMinute: 30,
  startMeridiem: "PM",
  endHour: 7,
  endMinute: 0,
  endMeridiem: "PM",
};

export function ScheduleSlotPicker({
  label = "Preferred Days & Time Slots",
  value,
  onChange,
  required = true,
}: {
  label?: string;
  value: string;
  onChange: (formatted: string) => void;
  required?: boolean;
}) {
  const triggerId = useId();
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState<DayTimeSlot[]>([]);
  const [builder, setBuilder] = useState<DayTimeSlot>(DEFAULT_BUILDER);
  const [slotError, setSlotError] = useState<string | undefined>();

  function openPicker() {
    setSlotError(undefined);
    setOpen(true);
  }

  function toggleDay(day: DayOfWeek) {
    setSlotError(undefined);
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
      setSlotError(err);
      return;
    }
    setSlotError(undefined);
    setSlots((prev) => [...prev, { ...builder, days: [...builder.days] }]);
  }

  function handleSaveSchedule() {
    let nextSlots = [...slots];
    if (nextSlots.length === 0) {
      const err = isValidDayTimeSlot(builder);
      if (err) {
        setSlotError(err);
        return;
      }
      nextSlots = [{ ...builder, days: [...builder.days] }];
      setSlots(nextSlots);
    }

    const formatted = formatDayTimeSlots(nextSlots);
    onChange(formatted);
    setOpen(false);
  }

  return (
    <div className="vs-field">
      <label className="vs-label" htmlFor={triggerId}>
        {label}
        {required ? " *" : ""}
      </label>

      <div className="vs-slot-trigger">
        <button
          id={triggerId}
          type="button"
          className="vs-slot-summary-btn"
          onClick={openPicker}
        >
          <span
            className="material-symbols-outlined"
            style={{ color: "var(--vs-surface-brand)", fontSize: "18px" }}
            aria-hidden="true"
          >
            schedule
          </span>
          <span className="vs-slot-summary-text">
            {value.trim() ? value : "Tap to choose days & time slots"}
          </span>
        </button>

        <VsButton type="button" variant="secondary" className="vs-btn-xs" onClick={openPicker}>
          Edit Slots
        </VsButton>
      </div>

      {/* Hidden native input keeps browser form required validation working */}
      <input
        type="text"
        value={value}
        onChange={() => {}}
        required={required}
        tabIndex={-1}
        aria-hidden="true"
        className="vs-visually-hidden"
      />

      <VsDialog
        open={open}
        title="Select Preferred Days & Time Slots"
        onClose={() => setOpen(false)}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {slotError ? (
            <VsAlert tone="danger" title="Invalid time slot">
              {slotError}
            </VsAlert>
          ) : null}

          {/* Days Selection */}
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.5rem",
                marginBottom: "0.5rem",
                flexWrap: "wrap",
              }}
            >
              <span className="vs-label" style={{ margin: 0 }}>
                1. Choose Days
              </span>
              <div style={{ display: "inline-flex", gap: "0.35rem", flexWrap: "wrap" }}>
                {(
                  [
                    { label: "Mon/Wed/Fri", days: ["Mon", "Wed", "Fri"] },
                    { label: "Tue/Thu/Sat", days: ["Tue", "Thu", "Sat"] },
                    { label: "Daily", days: [...DAYS_OF_WEEK] },
                  ] as Array<{ label: string; days: DayOfWeek[] }>
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="vs-filter-chip"
                    onClick={() => {
                      setSlotError(undefined);
                      setBuilder((prev) => ({ ...prev, days: preset.days }));
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="vs-day-grid" role="group" aria-label="Days of the week">
              {DAYS_OF_WEEK.map((day) => {
                const selected = builder.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    className="vs-day-pill"
                    aria-pressed={selected}
                    onClick={() => toggleDay(day)}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Starting Time */}
          <div className="vs-time-card">
            <span className="vs-label">2. Starting Time</span>
            <div className="vs-time-row">
              <div className="vs-time-unit">
                <label className="vs-hint" htmlFor={`${triggerId}-start-hr`}>
                  Hr
                </label>
                <select
                  id={`${triggerId}-start-hr`}
                  className="vs-input"
                  value={builder.startHour}
                  onChange={(e) => {
                    setSlotError(undefined);
                    setBuilder((p) => ({ ...p, startHour: Number(e.target.value) }));
                  }}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="vs-time-unit">
                <label className="vs-hint" htmlFor={`${triggerId}-start-min`}>
                  Min
                </label>
                <select
                  id={`${triggerId}-start-min`}
                  className="vs-input"
                  value={builder.startMinute}
                  onChange={(e) => {
                    setSlotError(undefined);
                    setBuilder((p) => ({ ...p, startMinute: Number(e.target.value) }));
                  }}
                >
                  {MINUTES.map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, "0")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="vs-time-unit">
                <span className="vs-hint">AM / PM</span>
                <div className="vs-ampm-group" role="group" aria-label="Start AM or PM">
                  {(["AM", "PM"] as Meridiem[]).map((mer) => (
                    <button
                      key={mer}
                      type="button"
                      className="vs-ampm-btn"
                      aria-pressed={builder.startMeridiem === mer}
                      onClick={() => {
                        setSlotError(undefined);
                        setBuilder((p) => ({ ...p, startMeridiem: mer }));
                      }}
                    >
                      {mer}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Ending Time */}
          <div className="vs-time-card">
            <span className="vs-label">3. Ending Time</span>
            <div className="vs-time-row">
              <div className="vs-time-unit">
                <label className="vs-hint" htmlFor={`${triggerId}-end-hr`}>
                  Hr
                </label>
                <select
                  id={`${triggerId}-end-hr`}
                  className="vs-input"
                  value={builder.endHour}
                  onChange={(e) => {
                    setSlotError(undefined);
                    setBuilder((p) => ({ ...p, endHour: Number(e.target.value) }));
                  }}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="vs-time-unit">
                <label className="vs-hint" htmlFor={`${triggerId}-end-min`}>
                  Min
                </label>
                <select
                  id={`${triggerId}-end-min`}
                  className="vs-input"
                  value={builder.endMinute}
                  onChange={(e) => {
                    setSlotError(undefined);
                    setBuilder((p) => ({ ...p, endMinute: Number(e.target.value) }));
                  }}
                >
                  {MINUTES.map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, "0")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="vs-time-unit">
                <span className="vs-hint">AM / PM</span>
                <div className="vs-ampm-group" role="group" aria-label="End AM or PM">
                  {(["AM", "PM"] as Meridiem[]).map((mer) => (
                    <button
                      key={mer}
                      type="button"
                      className="vs-ampm-btn"
                      aria-pressed={builder.endMeridiem === mer}
                      onClick={() => {
                        setSlotError(undefined);
                        setBuilder((p) => ({ ...p, endMeridiem: mer }));
                      }}
                    >
                      {mer}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "0.75rem", color: "var(--vs-text-secondary)" }}>
              Preview: <strong>{formatSingleSlot(builder)}</strong>
            </span>
            <VsButton type="button" variant="secondary" className="vs-btn-xs" onClick={handleAddSlot}>
              <span className="material-symbols-outlined" style={{ fontSize: "15px" }} aria-hidden="true">
                add
              </span>
              <span>Add Time Slot</span>
            </VsButton>
          </div>

          {slots.length > 0 ? (
            <div className="vs-slot-list">
              <span className="vs-hint" style={{ display: "block", marginBottom: "0.35rem" }}>
                Selected Time Slots ({slots.length}):
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                {slots.map((s, idx) => (
                  <span key={`${formatSingleSlot(s)}-${idx}`} className="vs-slot-chip">
                    <span>{formatSingleSlot(s)}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${formatSingleSlot(s)}`}
                      onClick={() => setSlots((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", paddingTop: "0.25rem" }}>
            <VsButton type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </VsButton>
            <VsButton type="button" variant="primary" onClick={handleSaveSchedule}>
              Save Schedule
            </VsButton>
          </div>
        </div>
      </VsDialog>
    </div>
  );
}
