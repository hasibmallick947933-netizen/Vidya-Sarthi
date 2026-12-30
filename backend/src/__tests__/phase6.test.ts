import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { FirebaseTokenVerifier } from "../config/firebase";
import {
  AssignmentModel,
  AuditLogModel,
  ConsentRecordModel,
  RecordingModel,
  StudentProfileModel,
  TeacherProfileModel,
  TuitionSessionModel,
  UserModel,
} from "../models";

let mongoServer: MongoMemoryServer;
let sessionId = "";

const mockVerifyToken: FirebaseTokenVerifier = async (token: string) => {
  if (token === "token-admin") return { uid: "fb-admin-1", email: "admin@vidyasarthi.in" };
  if (token === "token-teacher") return { uid: "fb-tch-1", email: "t1@vidyasarthi.in" };
  if (token === "token-student") return { uid: "fb-std-1", email: "s1@vidyasarthi.in" };
  throw new Error("Invalid token");
};

const app = createApp({ verifyToken: mockVerifyToken });

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri());
  await Promise.all([
    UserModel.syncIndexes(),
    TeacherProfileModel.syncIndexes(),
    StudentProfileModel.syncIndexes(),
    AssignmentModel.syncIndexes(),
    TuitionSessionModel.syncIndexes(),
    ConsentRecordModel.syncIndexes(),
    RecordingModel.syncIndexes(),
  ]);
});

afterAll(async () => {
  await disconnectDatabase();
  await mongoServer.stop();
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    const col = collections[key];
    if (col) await col.deleteMany({});
  }

  const adminUser = await UserModel.create({
    firebaseUid: "fb-admin-1",
    uniqueLoginId: "ADM0001",
    email: "admin@vidyasarthi.in",
    fullName: "Admin",
    role: "ADMIN",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  const tUser = await UserModel.create({
    firebaseUid: "fb-tch-1",
    uniqueLoginId: "TCH0001",
    email: "t1@vidyasarthi.in",
    fullName: "Teacher One",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  const tProfile = await TeacherProfileModel.create({
    userId: tUser._id,
    teacherId: "TCH0001",
    fullName: "Teacher One",
    phone: "9800000001",
    email: "t1@vidyasarthi.in",
    residentialArea: "Salt Lake",
    fullAddress: "Street 1",
    location: { type: "Point", coordinates: [88.42, 22.58] },
    qualification: "M.Sc.",
    institution: "CU",
    teachingExperienceYears: 5,
    subjects: ["Mathematics"],
    classesTaught: [10],
    preferredTeachingLocations: ["Salt Lake"],
    expectedMonthlyFee: 3000,
    approvalStatus: "APPROVED",
    identityVerificationStatus: "VERIFIED",
  });

  const sUser = await UserModel.create({
    firebaseUid: "fb-std-1",
    uniqueLoginId: "STD0001",
    email: "s1@vidyasarthi.in",
    fullName: "Aarav Sen",
    role: "STUDENT",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  const sProfile = await StudentProfileModel.create({
    userId: sUser._id,
    studentId: "STD0001",
    fullName: "Aarav Sen",
    classLevel: 10,
    subjects: ["Mathematics"],
    parentName: "M. Sen",
    parentPhone: "9830000001",
    residentialArea: "Salt Lake",
    fullAddress: "Block AE-14, Salt Lake",
    location: { type: "Point", coordinates: [88.42, 22.58] },
    preferredTuitionTiming: "Mon/Wed 5:00 PM",
    monthlyFee: 3000,
  });

  const assignment = await AssignmentModel.create({
    teacherProfileId: tProfile._id,
    studentProfileId: sProfile._id,
    subjects: ["Mathematics"],
    scheduleSummary: "Mon/Wed 5:00 PM",
    monthlyFee: 3000,
    status: "ACTIVE",
    assignedByUserId: adminUser._id,
  });

  const session = await TuitionSessionModel.create({
    assignmentId: assignment._id,
    teacherProfileId: tProfile._id,
    studentProfileId: sProfile._id,
    status: "STARTED",
    startLocation: { type: "Point", coordinates: [88.42, 22.58] },
    startDistanceMeters: 10,
    startSelfieUrl: "https://res.cloudinary.com/demo/image/upload/start.jpg",
  });
  sessionId = String(session._id);
});

describe("Phase 6: Multi-Party Consent-Gated Audio Recording & Retention", () => {
  it("blocks recording without full multi-party consent and prevents teacher from forging guardian consent", async () => {
    const blockedNoConsent = await request(app)
      .post("/api/v1/recordings")
      .set("Authorization", "Bearer token-teacher")
      .send({
        sessionId,
        audioUrl: "https://res.cloudinary.com/demo/video/upload/rec1.m4a",
        cloudinaryPublicId: "vidya-sarthi/recordings/rec1",
        durationSeconds: 300,
      });
    expect(blockedNoConsent.status).toBe(403);
    expect(blockedNoConsent.body.error.code).toBe("RECORDING_CONSENT_REQUIRED");

    // Teacher tries to pass parentGuardianConsented=true -> server ignores guardian flags from teacher role
    const teacherConsentRes = await request(app)
      .post("/api/v1/consents")
      .set("Authorization", "Bearer token-teacher")
      .send({
        teacherId: "TCH0001",
        studentId: "STD0001",
        teacherConsented: true,
        parentGuardianConsented: true,
        studentAssented: true,
        allowParentPlayback: true,
      });
    expect(teacherConsentRes.status).toBe(200);
    expect(teacherConsentRes.body.data.teacherConsented).toBe(true);
    expect(teacherConsentRes.body.data.parentGuardianConsented).toBe(false);
    expect(teacherConsentRes.body.data.allPartiesConsented).toBe(false);
  });

  it("allows recording after all parties consent, enforces student playback permission, and supports admin deletion + revocation", async () => {
    // Teacher affirms consent
    await request(app)
      .post("/api/v1/consents")
      .set("Authorization", "Bearer token-teacher")
      .send({
        teacherId: "TCH0001",
        studentId: "STD0001",
        teacherConsented: true,
        parentGuardianConsented: false,
        studentAssented: false,
        allowParentPlayback: false,
      });

    // Student/Guardian affirms consent with allowParentPlayback=false initially
    const studentConsentRes = await request(app)
      .post("/api/v1/consents")
      .set("Authorization", "Bearer token-student")
      .send({
        teacherId: "TCH0001",
        studentId: "STD0001",
        teacherConsented: false,
        parentGuardianConsented: true,
        studentAssented: true,
        allowParentPlayback: false,
      });
    expect(studentConsentRes.body.data.allPartiesConsented).toBe(true);
    const consentId = studentConsentRes.body.data.id;

    // Now teacher saves recording
    const recRes = await request(app)
      .post("/api/v1/recordings")
      .set("Authorization", "Bearer token-teacher")
      .send({
        sessionId,
        audioUrl: "https://res.cloudinary.com/demo/video/upload/rec_ok.m4a",
        cloudinaryPublicId: "vidya-sarthi/recordings/rec_ok",
        durationSeconds: 600,
        retentionDays: 90,
      });
    expect(recRes.status).toBe(201);
    const recordingId = recRes.body.data.id;

    // Student cannot view when allowStudentParentAccess is false
    const studentListBefore = await request(app)
      .get("/api/v1/recordings")
      .set("Authorization", "Bearer token-student");
    expect(studentListBefore.body.data.items).toHaveLength(0);

    // Admin enables playback for student/parent
    await request(app)
      .patch(`/api/v1/admin/recordings/${recordingId}/retention`)
      .set("Authorization", "Bearer token-admin")
      .send({ allowStudentParentAccess: true, retentionDays: 30 });

    const studentListAfter = await request(app)
      .get("/api/v1/recordings")
      .set("Authorization", "Bearer token-student");
    expect(studentListAfter.body.data.items).toHaveLength(1);

    // Revoking consent prevents future recordings
    await request(app)
      .post(`/api/v1/consents/${consentId}/revoke`)
      .set("Authorization", "Bearer token-student");

    const blockedAfterRevoke = await request(app)
      .post("/api/v1/recordings")
      .set("Authorization", "Bearer token-teacher")
      .send({
        sessionId,
        audioUrl: "https://res.cloudinary.com/demo/video/upload/rec_revoked.m4a",
        cloudinaryPublicId: "vidya-sarthi/recordings/rec_revoked",
        durationSeconds: 120,
      });
    expect(blockedAfterRevoke.status).toBe(403);

    // Admin deletes recording
    const delRes = await request(app)
      .delete(`/api/v1/admin/recordings/${recordingId}`)
      .set("Authorization", "Bearer token-admin");
    expect(delRes.status).toBe(200);

    const adminListAfterDelete = await request(app)
      .get("/api/v1/recordings")
      .set("Authorization", "Bearer token-admin");
    expect(adminListAfterDelete.body.data.items).toHaveLength(0);

    const audit = await AuditLogModel.findOne({ action: "ADMIN_RECORDING_DELETED" });
    expect(audit).toBeTruthy();
  });
});
