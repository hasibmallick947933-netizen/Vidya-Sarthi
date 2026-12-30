import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { FirebaseTokenVerifier } from "../config/firebase";
import {
  AssignmentModel,
  AttendanceModel,
  AuditLogModel,
  NotificationModel,
  StudentProfileModel,
  TeacherProfileModel,
  TuitionSessionModel,
  UserModel,
} from "../models";

let mongoServer: MongoMemoryServer;

const mockVerifyToken: FirebaseTokenVerifier = async (token: string) => {
  if (token === "token-admin") return { uid: "fb-admin-1", email: "admin@vidyasarthi.in" };
  if (token === "token-teacher-1") return { uid: "fb-tch-1", email: "t1@vidyasarthi.in" };
  if (token === "token-teacher-2") return { uid: "fb-tch-2", email: "t2@vidyasarthi.in" };
  if (token === "token-student-1") return { uid: "fb-std-1", email: "s1@vidyasarthi.in" };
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
    AttendanceModel.syncIndexes(),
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

  const t1User = await UserModel.create({
    firebaseUid: "fb-tch-1",
    uniqueLoginId: "TCH0001",
    email: "t1@vidyasarthi.in",
    fullName: "Teacher One",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  const t1Profile = await TeacherProfileModel.create({
    userId: t1User._id,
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

  const t2User = await UserModel.create({
    firebaseUid: "fb-tch-2",
    uniqueLoginId: "TCH0002",
    email: "t2@vidyasarthi.in",
    fullName: "Unassigned Teacher",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  await TeacherProfileModel.create({
    userId: t2User._id,
    teacherId: "TCH0002",
    fullName: "Unassigned Teacher",
    phone: "9800000002",
    email: "t2@vidyasarthi.in",
    residentialArea: "Salt Lake",
    fullAddress: "Street 2",
    location: { type: "Point", coordinates: [88.42, 22.58] },
    qualification: "B.Sc.",
    institution: "CU",
    teachingExperienceYears: 3,
    subjects: ["Science"],
    classesTaught: [10],
    preferredTeachingLocations: ["Salt Lake"],
    expectedMonthlyFee: 2500,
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

  await AssignmentModel.create({
    teacherProfileId: t1Profile._id,
    studentProfileId: sProfile._id,
    subjects: ["Mathematics"],
    scheduleSummary: "Mon/Wed 5:00 PM",
    monthlyFee: 3000,
    status: "ACTIVE",
    assignedByUserId: adminUser._id,
  });
});

describe("Phase 5: Tuition Sessions, Geofence, Anti-Abuse & Admin Attendance Review", () => {
  it("completes verified START -> END session inside geofence, prevents duplicate active sessions, and blocks unassigned teacher", async () => {
    // Unassigned teacher cannot start session
    const unassignedRes = await request(app)
      .post("/api/v1/sessions/start")
      .set("Authorization", "Bearer token-teacher-2")
      .send({
        studentId: "STD0001",
        selfieUrl: "https://res.cloudinary.com/demo/image/upload/t2_start.jpg",
        lat: 22.58,
        lng: 88.42,
      });
    expect(unassignedRes.status).toBe(403);

    // Assigned teacher starts session near [22.58, 88.42]
    const startRes = await request(app)
      .post("/api/v1/sessions/start")
      .set("Authorization", "Bearer token-teacher-1")
      .send({
        studentId: "STD0001",
        selfieUrl: "https://res.cloudinary.com/demo/image/upload/start1.jpg",
        lat: 22.5803,
        lng: 88.4202,
        accuracyMeters: 12,
      });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data.status).toBe("STARTED");
    expect(startRes.body.data.startDistanceMeters).toBeLessThan(100);

    // Duplicate active session blocked
    const dupRes = await request(app)
      .post("/api/v1/sessions/start")
      .set("Authorization", "Bearer token-teacher-1")
      .send({
        studentId: "STD0001",
        selfieUrl: "https://res.cloudinary.com/demo/image/upload/start_dup.jpg",
        lat: 22.58,
        lng: 88.42,
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("ACTIVE_SESSION_EXISTS");

    // End session with distinct photo inside geofence
    const sessionId = startRes.body.data.id;
    const endRes = await request(app)
      .post(`/api/v1/sessions/${sessionId}/end`)
      .set("Authorization", "Bearer token-teacher-1")
      .send({
        selfieUrl: "https://res.cloudinary.com/demo/image/upload/end1.jpg",
        lat: 22.5802,
        lng: 88.4201,
        accuracyMeters: 15,
      });
    expect(endRes.status).toBe(200);
    expect(endRes.body.data.status).toBe("COMPLETED");
    expect(endRes.body.data.antiAbuseFlags).toEqual([]);

    // Student can see own attendance
    const studentAtt = await request(app)
      .get("/api/v1/student/attendance")
      .set("Authorization", "Bearer token-student-1");
    expect(studentAtt.status).toBe(200);
    expect(studentAtt.body.data.total).toBe(1);
    expect(studentAtt.body.data.items[0].locationVerified).toBe(true);
  });

  it("flags anti-abuse anomalies (duplicate selfie, mock GPS, outside geofence) and enforces admin-only attendance correction with audit log", async () => {
    const startRes = await request(app)
      .post("/api/v1/sessions/start")
      .set("Authorization", "Bearer token-teacher-1")
      .send({
        studentId: "STD0001",
        selfieUrl: "https://res.cloudinary.com/demo/image/upload/reused.jpg",
        lat: 22.62, // ~4.4 km away -> outside 250m geofence
        lng: 88.42,
        isMockLocation: true,
      });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data.antiAbuseFlags).toEqual(
      expect.arrayContaining(["MOCK_LOCATION_REPORTED", "OUTSIDE_GEOFENCE_START"])
    );

    const endRes = await request(app)
      .post(`/api/v1/sessions/${startRes.body.data.id}/end`)
      .set("Authorization", "Bearer token-teacher-1")
      .send({
        selfieUrl: "https://res.cloudinary.com/demo/image/upload/reused.jpg",
        lat: 22.58,
        lng: 88.42,
      });
    expect(endRes.status).toBe(200);
    expect(endRes.body.data.status).toBe("FLAGGED");
    expect(endRes.body.data.attendanceStatus).toBe("PENDING_VERIFICATION");
    expect(endRes.body.data.antiAbuseFlags).toEqual(
      expect.arrayContaining(["DUPLICATE_SELFIE_URL", "IMPLAUSIBLE_MOVEMENT"])
    );

    const adminNotif = await NotificationModel.findOne({
      title: "Session Flagged for Attendance Review",
    });
    expect(adminNotif).toBeTruthy();

    // Admin fetches flagged attendance
    const adminAttList = await request(app)
      .get("/api/v1/admin/attendance?flaggedOnly=true")
      .set("Authorization", "Bearer token-admin");
    expect(adminAttList.status).toBe(200);
    expect(adminAttList.body.data.total).toBe(1);
    const attendanceId = adminAttList.body.data.items[0].id;

    // Teacher is strictly blocked from modifying attendance
    const teacherModifyAttempt = await request(app)
      .patch(`/api/v1/admin/attendance/${attendanceId}`)
      .set("Authorization", "Bearer token-teacher-1")
      .send({ status: "PRESENT", adjustmentReason: "Trying to self-approve" });
    expect(teacherModifyAttempt.status).toBe(403);

    // Admin reviews and corrects attendance with mandatory reason -> audit log created
    const adminCorrect = await request(app)
      .patch(`/api/v1/admin/attendance/${attendanceId}`)
      .set("Authorization", "Bearer token-admin")
      .send({
        status: "PRESENT",
        adjustmentReason: "Verified with guardian over phone call; GPS drift confirmed.",
      });
    expect(adminCorrect.status).toBe(200);
    expect(adminCorrect.body.data.status).toBe("PRESENT");
    expect(adminCorrect.body.data.adminAdjusted).toBe(true);

    const audit = await AuditLogModel.findOne({ action: "ADMIN_ATTENDANCE_CORRECTED" });
    expect(audit).toBeTruthy();
  });
});
