"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CLASS_LEVELS,
  PublicTeacherSummary,
  SUBJECTS_CLASSES_11_TO_12,
  SUBJECTS_CLASSES_1_TO_10,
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
} from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";
import { ScheduleSlotPicker } from "@/components/ScheduleSlotPicker";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const ALL_SUBJECTS = Array.from(
  new Set([...SUBJECTS_CLASSES_1_TO_10, ...SUBJECTS_CLASSES_11_TO_12])
);

export default function DiscoverTeachersPage() {
  const { user, getIdToken } = useAuth();

  const [teachers, setTeachers] = useState<PublicTeacherSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [successNotice, setSuccessNotice] = useState<string | undefined>();

  // Filters
  const [search, setSearch] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [area, setArea] = useState("");
  const [maxMonthlyFee, setMaxMonthlyFee] = useState("");
  const [minExperienceYears, setMinExperienceYears] = useState("");
  const [sortBy, setSortBy] = useState<"distance" | "fee_asc" | "fee_desc" | "experience_desc">(
    "distance"
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [maxDistanceKm, setMaxDistanceKm] = useState("25");

  // Profile & tuition request modal
  const [selectedTeacher, setSelectedTeacher] = useState<PublicTeacherSummary | null>(null);
  const [reqClass, setReqClass] = useState("9");
  const [reqSubjects, setReqSubjects] = useState<string[]>(["Mathematics"]);
  const [reqTiming, setReqTiming] = useState("Mon/Wed/Fri 5:30 PM");
  const [reqNotes, setReqNotes] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "9",
        sortBy,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(classLevel ? { classLevel } : {}),
        ...(subject ? { subject } : {}),
        ...(area.trim() ? { area: area.trim() } : {}),
        ...(maxMonthlyFee.trim() ? { maxMonthlyFee: maxMonthlyFee.trim() } : {}),
        ...(minExperienceYears.trim()
          ? { minExperienceYears: minExperienceYears.trim() }
          : {}),
        ...(coords
          ? {
              lat: String(coords.lat),
              lng: String(coords.lng),
              ...(maxDistanceKm.trim() ? { maxDistanceKm: maxDistanceKm.trim() } : {}),
            }
          : {}),
      });

      const data = await apiRequest<{ items: PublicTeacherSummary[]; total: number }>(
        `/discovery/teachers?${qs.toString()}`
      );
      setTeachers(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load educators.");
    } finally {
      setLoading(false);
    }
  }, [
    area,
    classLevel,
    coords,
    maxDistanceKm,
    maxMonthlyFee,
    minExperienceYears,
    page,
    search,
    sortBy,
    subject,
  ]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  function handleUseMyLocation() {
    setError(undefined);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy("distance");
        setPage(1);
      },
      (geoErr) => {
        setError(`Unable to access location: ${geoErr.message}`);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  async function handleSubmitTuitionRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeacher) return;
    setSubmittingReq(true);
    setError(undefined);
    setSuccessNotice(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Sign in as a student or parent to submit a tuition request.");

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
      setSuccessNotice(
        `Tuition request sent for ${selectedTeacher.fullName} (${selectedTeacher.teacherId}). Administration will review it shortly.`
      );
      setSelectedTeacher(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit tuition request.");
    } finally {
      setSubmittingReq(false);
    }
  }

  return (
    <AppShell>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Find Verified Home Tutors</h1>
          <p style={{ color: "var(--vs-text-secondary)", margin: "0.25rem 0 0" }}>
            Search verified educators by subject, class, experience, fee, and area proximity.
          </p>
        </div>
        <VsButton variant="accent" onClick={handleUseMyLocation}>
          {coords ? "Location Active · Re-check" : "Use My Location for Distance"}
        </VsButton>
      </div>

      {error ? (
        <VsAlert tone="danger" title="Discovery notice">
          {error}
        </VsAlert>
      ) : null}

      {successNotice ? (
        <VsAlert tone="success" title="Request submitted">
          {successNotice}
        </VsAlert>
      ) : null}

      <div style={{ marginBottom: "1.75rem" }}>
        <VsCard>
          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                loadTeachers();
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                gap: "0.9rem",
                alignItems: "end",
              }}
            >
              <VsInput
                label="Search"
                name="search"
                type="search"
                hint="Name, qualification, subject"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <div className="vs-field">
                <label className="vs-label" htmlFor="filter-class">
                  Class
                </label>
                <select
                  id="filter-class"
                  className="vs-input"
                  value={classLevel}
                  onChange={(e) => {
                    setClassLevel(e.target.value);
                    setPage(1);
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
                <label className="vs-label" htmlFor="filter-subject">
                  Subject
                </label>
                <select
                  id="filter-subject"
                  className="vs-input"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setPage(1);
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
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />

              <VsInput
                label="Max Monthly Fee (INR)"
                inputMode="numeric"
                value={maxMonthlyFee}
                onChange={(e) => setMaxMonthlyFee(e.target.value)}
              />

              <VsInput
                label="Min Experience (Yrs)"
                inputMode="numeric"
                value={minExperienceYears}
                onChange={(e) => setMinExperienceYears(e.target.value)}
              />

              {coords ? (
                <VsInput
                  label="Max Distance (km)"
                  inputMode="numeric"
                  value={maxDistanceKm}
                  onChange={(e) => setMaxDistanceKm(e.target.value)}
                />
              ) : null}

              <div className="vs-field">
                <label className="vs-label" htmlFor="sort-by">
                  Sort By
                </label>
                <select
                  id="sort-by"
                  className="vs-input"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as "distance" | "fee_asc" | "fee_desc" | "experience_desc"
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
                  Search Tutors
                </VsButton>
              </div>
            </form>
          </search>
        </VsCard>
      </div>

      {loading ? (
        <VsLoadingState label="Searching verified educators…" />
      ) : teachers.length === 0 ? (
        <VsEmptyState
          title="No matching educators found"
          description="Try broadening your area, class, fee budget, or distance filter."
        />
      ) : (
        <>
          <div className="vs-grid">
            {teachers.map((t) => (
              <VsCard key={t.teacherId}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  <VsBadge tone="success">
                    {t.identityVerificationStatus === "VERIFIED" ? "Verified" : "Approved"}
                  </VsBadge>
                  {typeof t.distanceKm === "number" ? (
                    <VsBadge tone="accent">{t.distanceKm} km away</VsBadge>
                  ) : (
                    <VsBadge tone="brand">{t.residentialArea}</VsBadge>
                  )}
                </div>

                <h2 style={{ marginBlock: "0.75rem 0.25rem", fontSize: "1.3rem" }}>
                  {t.fullName}
                </h2>
                <p style={{ margin: "0 0 0.75rem", color: "var(--vs-text-secondary)" }}>
                  {t.qualification} · {t.institution}
                </p>

                <p style={{ fontSize: "0.95rem", margin: "0 0 1rem" }}>
                  <strong>Subjects:</strong> {t.subjects.join(", ")}
                  <br />
                  <strong>Classes:</strong> {t.classesTaught.join(", ")}
                  <br />
                  <strong>Experience:</strong> {t.teachingExperienceYears} yrs
                  <br />
                  <strong>Expected Fee:</strong> ₹{t.expectedMonthlyFee}/month
                </p>

                <VsButton
                  variant="primary"
                  onClick={() => {
                    setSelectedTeacher(t);
                    setReqSubjects(t.subjects.slice(0, 1));
                    setReqClass(String(t.classesTaught[0] ?? 9));
                  }}
                >
                  View Profile & Request
                </VsButton>
              </VsCard>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "1.5rem",
            }}
          >
            <span>
              Page {page} · {teachers.length} of {total} educators
            </span>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <VsButton
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </VsButton>
              <VsButton
                variant="secondary"
                disabled={page * 9 >= total}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </VsButton>
            </div>
          </div>
        </>
      )}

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

            {user && (user.role === "STUDENT" || user.role === "PARENT") ? (
              <form onSubmit={handleSubmitTuitionRequest}>
                <div className="vs-field">
                  <label className="vs-label" htmlFor="req-class">
                    Class
                  </label>
                  <select
                    id="req-class"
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
                      <label key={subj} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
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
                    Close
                  </VsButton>
                  <VsButton type="submit" variant="primary" isLoading={submittingReq}>
                    Submit Tuition Request
                  </VsButton>
                </div>
              </form>
            ) : (
              <VsAlert tone="warning" title="Student / Parent Sign In Required">
                Please <Link href="/login">sign in with a Student or Parent account</Link> to
                submit a tuition request for this educator.
              </VsAlert>
            )}
          </div>
        ) : null}
      </VsDialog>
    </AppShell>
  );
}
