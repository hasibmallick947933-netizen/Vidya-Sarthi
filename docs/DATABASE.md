# Vidya Sarthi — MongoDB Database Design

All 16 required collections plus an atomic sequence `counters` collection are defined under `backend/src/models/`:

| # | Collection | Model File | Key Indexes & Constraints |
|---|---|---|---|
| 1 | `users` | [User.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/User.ts) | Unique `firebaseUid`, unique `uniqueLoginId`, unique `email`, `{ role, status }` |
| 2 | `teacher_profiles` | [TeacherProfile.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/TeacherProfile.ts) | Unique `userId`, unique `teacherId`, `2dsphere` on `location`, `fullAddress` (`select: false`) |
| 3 | `student_profiles` | [StudentProfile.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/StudentProfile.ts) | Unique `userId`, unique `studentId`, unique `{ fullName, parentPhone }`, `2dsphere` on `location`, `fullAddress` (`select: false`) |
| 4 | `parent_profiles` | [ParentProfile.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/ParentProfile.ts) | Unique `userId`, unique `phone` |
| 5 | `enrollment_requests` | [EnrollmentRequest.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/EnrollmentRequest.ts) | `{ studentName, parentPhone, status }`, `studentAddress` (`select: false`) |
| 6 | `teacher_student_assignments` | [Assignment.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/Assignment.ts) | Partial unique `{ teacherProfileId, studentProfileId }` where `status: "ACTIVE"` |
| 7 | `subjects` | [Subject.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/Subject.ts) | Unique `code`, `classLevels`, `isActive` |
| 8 | `classes` | [AcademicClass.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/AcademicClass.ts) | Unique `level` (`1` to `12`) |
| 9 | `attendance` | [Attendance.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/Attendance.ts) | Unique `sessionId`, `{ teacherProfileId, dateKey }`, `{ studentProfileId, dateKey }` |
| 10 | `tuition_sessions` | [TuitionSession.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/TuitionSession.ts) | Partial unique `{ teacherProfileId }` where `status: "STARTED"` (prevents duplicate active sessions) |
| 11 | `recordings` | [Recording.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/Recording.ts) | `sessionId`, `teacherProfileId`, `studentProfileId`, `retentionExpiresAt` |
| 12 | `notifications` | [Notification.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/Notification.ts) | `{ recipientUserId, isRead, createdAt: -1 }` |
| 13 | `payments` | [Payment.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/Payment.ts) | Unique `{ studentProfileId, billingMonth }`, sparse unique `receiptNumber` |
| 14 | `complaints` | [Complaint.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/Complaint.ts) | `raisedByUserId`, `status` |
| 15 | `audit_logs` | [AuditLog.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/AuditLog.ts) | `actorUserId`, `action`, `createdAt: -1` |
| 16 | `consent_records` | [ConsentRecord.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/backend/src/models/ConsentRecord.ts) | Partial unique `{ teacherProfileId, studentProfileId, status }` where `status: "ACTIVE"` |

## Privacy & PII Protection

- `fullAddress` on `teacher_profiles`, `student_profiles`, and `studentAddress` on `enrollment_requests` are marked `select: false` at the Mongoose schema level so accidental queries never leak exact street addresses.
- No passwords are ever stored in MongoDB; authentication is delegated to Firebase Authentication.
