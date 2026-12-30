# Vidya Sarthi — API Documentation (Phase 1)

Base URL: `http://localhost:4000/api/v1`

All responses follow a consistent envelope:
```json
{ "success": true, "data": { ... } }
```
or
```json
{ "success": false, "error": { "code": "...", "message": "..." } }
```

## Health

### `GET /health`
Returns database readiness and Firebase Admin configuration status (`200` when MongoDB is connected, `503` if degraded).

## Authentication & Identity

### `POST /auth/resolve-identifier`
Rate-limited public endpoint mapping a unique ID (`TCH0001`, `STD0001`, `ADM0001`) or email to the Firebase sign-in email.
- **Body**: `{ "identifier": "TCH0001" }`
- **Errors**: `400 VALIDATION_ERROR`, `403 ACCOUNT_INACTIVE`, `404 IDENTITY_NOT_FOUND`, `429 AUTH_RATE_LIMITED`

### `POST /auth/forgot-password-request`
Rate-limited endpoint verifying an identifier prior to triggering Firebase password reset email and recording an audit event.

### `GET /auth/me`
Requires `Authorization: Bearer <firebaseIdToken>`.
Hydrates the authenticated user from MongoDB, updates `lastLoginAt`, logs `AUTH_SESSION_HYDRATED`, and returns `{ user, permissions }`.

### `POST /auth/change-password-complete`
Requires `Authorization: Bearer <firebaseIdToken>`.
Body: `{ "confirmed": true }`. Clears `mustChangePassword` after the user updates their Firebase password on first login.

### `POST /auth/logout`
Requires `Authorization: Bearer <firebaseIdToken>`. Records `AUTH_LOGOUT` in `audit_logs`.

## RBAC & Academics

### `GET /academics/catalog`
Requires active authenticated user (with `mustChangePassword === false`). Returns seeded classes (1–12) and active subjects.

### `GET /admin/overview`
Requires `ADMIN` role + `analytics:view`.

### `GET /teacher/workspace`
Requires `TEACHER` role + `session:start_end`.

### `GET /student/workspace`
Requires `STUDENT` or `PARENT` role + `student:view_self`.

## Phase 2 — Admin Teacher Provisioning & Profiles

### `GET /admin/teachers`
Admin-only. Supports `search`, `approvalStatus`, `subject`, `page`, and `limit` query params. Returns full teacher details including restricted `fullAddress`.

### `POST /admin/teachers`
Admin-only (`teacher:create`). Creates Firebase Auth user, sequential `TCH0001+` login ID, `users` + `teacher_profiles` documents (`mustChangePassword: true`), optional password-setup invite link, welcome notification, and audit log entry.

### `PATCH /admin/teachers/:teacherId`
Admin-only (`teacher:edit_any`). Updates teacher profile fields and identity verification status.

### `PATCH /admin/teachers/:teacherId/status`
Admin-only (`teacher:approve_or_reject`). Transitions teacher between `PENDING`, `APPROVED`, `REJECTED`, and `SUSPENDED`, syncing `User.status` and Firebase `disabled` state.

### `POST /admin/teachers/:teacherId/reset-password` & `POST /admin/users/:loginId/reset-password`
Admin-only (`account:manage`). Supports either setting a direct temporary password (`newPassword`, enforcing `mustChangePassword: true` on next login) or generating a Firebase password reset link for any Teacher or Student account (`TCH0001`, `STD0001`).

### `PATCH /admin/users/:loginId/status`
Admin-only (`account:manage`). Activates, suspends, or deactivates a user account and syncs Firebase Auth disabled state.

### `GET /teacher/profile` & `PATCH /teacher/profile`
Teacher-only. Reads and updates permitted self-profile fields (`phone`, `residentialArea`, `qualification`, `institution`, `teachingExperienceYears`, `subjects`, `classesTaught`, `preferredTeachingLocations`, `expectedMonthlyFee`, `availability`, `profilePhotoUrl`).

### `POST /uploads/cloudinary-signature`
Authenticated users. Body: `{ "folder": "profiles" | "attendance" | "recordings", "resourceType": "image" | "video" | "raw" }`. Returns signed upload parameters without exposing `CLOUDINARY_API_SECRET`.

## Phase 3 — Student Enrolment & Assignments

### `POST /enrollments`
Teacher or Admin (`enrollment:submit`). Creates a `PENDING` student enrolment request, checks for duplicate student/pending requests, notifies Admins, and writes an audit log.

### `GET /enrollments/mine` & `PATCH /enrollments/:id/cancel`
Teacher views own submitted requests or cancels a `PENDING` request.

### `GET /admin/enrollments` & `POST /admin/enrollments/:id/review`
Admin-only (`enrollment:approve_or_reject`). Approving creates a sequential `STD0001+` Firebase + MongoDB student account (`mustChangePassword: true`), `StudentProfile`, `ParentProfile` linkage, active `Assignment`, and notifications.

### `GET /admin/students`, `POST /admin/students`, `GET /admin/assignments` & `PATCH /admin/assignments/:id/reassign`
Admin-only student directory, direct Admin student enrolment (`STD0001+` with optional immediate teacher assignment), and teacher–student assignment management.

### `GET /teacher/students`
Teacher-only (`student:view_assigned`). Returns only students actively assigned to the authenticated teacher.

### `GET /student/portal`
Student/Parent-only (`student:view_self`). Returns the student's own profile and public summary of their currently assigned teacher (excluding teacher's restricted `fullAddress`).

## Phase 4 — Teacher Discovery & Tuition Requests

### `GET /discovery/teachers`
Public/authenticated discovery endpoint with MongoDB `$geoNear` spherical distance calculation (`lat`, `lng`, `maxDistanceKm`), plus filters for `search`, `classLevel`, `subject`, `area`, `minExperienceYears`, `maxMonthlyFee`, `sortBy` (`distance`, `fee_asc`, `fee_desc`, `experience_desc`), `page`, and `limit`. Strictly excludes `fullAddress`, `phone`, `email`, and raw coordinates.

### `GET /discovery/teachers/:teacherId`
Returns public educator profile for an approved teacher (without PII).

### `POST /discovery/tuition-requests` & `GET /discovery/tuition-requests/mine`
Student/Parent-only endpoints to submit a tuition request for a discovered educator (routed into Admin's approval queue without duplicating `STD` accounts) and view submitted request statuses.

## Phase 5 — Attendance & Tuition Session Management

### `POST /sessions/start`
Teacher-only (`session:start_end`). Requires active assignment with `studentId`, `selfieUrl`, `lat`, `lng`, and optional device telemetry (`accuracyMeters`, `isMockLocation`, `deviceTimestamp`). Prevents duplicate active sessions, checks geofence distance (`GEOFENCE_MAX_RADIUS_METERS`), evaluates anti-abuse flags, and records server timestamp.

### `POST /sessions/:sessionId/end`
Teacher-only (`session:start_end`). Captures end selfie + GPS, verifies distinct selfie URL, checks implausible movement speed and geofence distance, computes actual session duration, updates `TuitionSession` & `Attendance`, and notifies Student/Admin if flagged.

### `GET /sessions/mine` & `GET /sessions/attendance/mine`
Teacher views own active/past tuition sessions and attendance records.

### `GET /student/attendance`
Student/Parent views own attendance history.

### `GET /admin/attendance` & `PATCH /admin/attendance/:attendanceId`
Admin-only attendance monitoring dashboard (`flaggedOnly`, `status`, `dateKey`) and audited attendance status correction (`adminAdjusted: true`, `adjustmentReason`, immutable `ADMIN_ATTENDANCE_CORRECTED` audit log).

## Phase 6 — Consent-Gated Audio Recording System

### `GET /consents`, `POST /consents` & `POST /consents/:id/revoke`
Multi-party consent workflow (`teacherConsented`, `parentGuardianConsented`, `studentAssented`, `allowParentPlayback`). Role checks prevent teachers from forging guardian/student consent.

### `POST /recordings`
Teacher-only (`recording:create_with_consent`). Strictly requires an `ACTIVE` `ConsentRecord` where all three parties have consented (`403 RECORDING_CONSENT_REQUIRED` otherwise).

### `GET /recordings`
Role-scoped playback listing: Admin sees all non-deleted recordings; Teacher sees own recordings; Student/Parent sees ONLY recordings where `allowStudentParentAccess === true`.

### `PATCH /admin/recordings/:id/retention` & `DELETE /admin/recordings/:id`
Admin playback/retention management and audited deletion (soft-delete + Cloudinary destroy).

## Phase 7 — Notifications, Fees, Complaints, Subjects & Analytics

### `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`
In-app notification centre endpoints with unread counts.

### `POST /notifications/fcm-token` & `DELETE /notifications/fcm-token`
Registers or removes device FCM tokens for Firebase Cloud Messaging push delivery.

### `POST /admin/payments/generate`, `PATCH /admin/payments/:id/status`, `GET /admin/payments`, `GET /admin/payments/report`
Admin monthly fee invoice generation, manual/verified payment status updates (with sequential `VS-RCPT-0001+` receipts), and monthly collection reporting. Razorpay payments require verified `providerPaymentId` + HMAC signature verification (`verifyRazorpaySignature`).

### `GET /student/payments` & `GET /payments/:id/receipt`
Role-scoped fee history and verified receipt retrieval.

### `POST /complaints`, `GET /complaints/mine`, `GET /admin/complaints`, `PATCH /admin/complaints/:id`
Support and complaint submission and Admin resolution workflow with notifications and audit logs.

### `GET /admin/subjects`, `POST /admin/subjects` & `GET /admin/analytics`
Academic subject catalog management and Admin analytics (attendance breakdown, 6-month revenue trend, open complaints).






