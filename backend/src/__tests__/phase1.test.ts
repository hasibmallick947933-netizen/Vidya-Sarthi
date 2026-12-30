import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { FirebaseTokenVerifier } from "../config/firebase";
import {
  AuditLogModel,
  AcademicClassModel,
  SubjectModel,
  TeacherProfileModel,
  TuitionSessionModel,
  UserModel,
} from "../models";
import { seedAcademicCatalog } from "../services/seedService";

let mongoServer: MongoMemoryServer;

const mockVerifyToken: FirebaseTokenVerifier = async (token: string) => {
  if (token === "token-admin") return { uid: "fb-admin-1", email: "admin@vidyasarthi.in" };
  if (token === "token-teacher") return { uid: "fb-tch-1", email: "teacher@vidyasarthi.in" };
  if (token === "token-teacher-first")
    return { uid: "fb-tch-first", email: "first@vidyasarthi.in" };
  if (token === "token-student") return { uid: "fb-std-1", email: "student@vidyasarthi.in" };
  if (token === "token-suspended")
    return { uid: "fb-susp-1", email: "suspended@vidyasarthi.in" };
  throw new Error("Invalid token");
};

const app = createApp({ verifyToken: mockVerifyToken });

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri());
  await Promise.all([
    UserModel.syncIndexes(),
    TeacherProfileModel.syncIndexes(),
    TuitionSessionModel.syncIndexes(),
    AcademicClassModel.syncIndexes(),
    SubjectModel.syncIndexes(),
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
  await seedAcademicCatalog();

  await UserModel.create([
    {
      firebaseUid: "fb-admin-1",
      uniqueLoginId: "ADM0001",
      email: "admin@vidyasarthi.in",
      fullName: "Platform Administrator",
      role: "ADMIN",
      status: "ACTIVE",
      mustChangePassword: false,
    },
    {
      firebaseUid: "fb-tch-1",
      uniqueLoginId: "TCH0001",
      email: "teacher@vidyasarthi.in",
      fullName: "Ananya Sen",
      role: "TEACHER",
      status: "ACTIVE",
      mustChangePassword: false,
    },
    {
      firebaseUid: "fb-tch-first",
      uniqueLoginId: "TCH0002",
      email: "first@vidyasarthi.in",
      fullName: "Rohit Verma",
      role: "TEACHER",
      status: "ACTIVE",
      mustChangePassword: true,
    },
    {
      firebaseUid: "fb-std-1",
      uniqueLoginId: "STD0001",
      email: "student@vidyasarthi.in",
      fullName: "Aarav Das",
      role: "STUDENT",
      status: "ACTIVE",
      mustChangePassword: false,
    },
    {
      firebaseUid: "fb-susp-1",
      uniqueLoginId: "TCH0099",
      email: "suspended@vidyasarthi.in",
      fullName: "Suspended Educator",
      role: "TEACHER",
      status: "SUSPENDED",
      mustChangePassword: false,
    },
  ]);
});

describe("Phase 1 Backend Integration: Health, Auth, DB Constraints & RBAC", () => {
  it("reports healthy MongoDB readiness on /api/v1/health", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe("CONNECTED");
  });

  it("seeds classes 1-12 and exact subject catalog", async () => {
    const res = await request(app)
      .get("/api/v1/academics/catalog")
      .set("Authorization", "Bearer token-admin");

    expect(res.status).toBe(200);
    expect(res.body.data.classes).toHaveLength(12);
    expect(res.body.data.subjects.map((s: { name: string }) => s.name)).toEqual(
      expect.arrayContaining([
        "Mathematics",
        "Science",
        "English",
        "Social Studies",
        "Bengali",
        "Hindi",
        "Physics",
        "Chemistry",
        "Biology",
      ])
    );
  });

  it("resolves unique teacher and student IDs to Firebase email without exposing secrets", async () => {
    const res = await request(app)
      .post("/api/v1/auth/resolve-identifier")
      .send({ identifier: "tch0001" });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      email: "teacher@vidyasarthi.in",
      uniqueLoginId: "TCH0001",
      role: "TEACHER",
      mustChangePassword: false,
    });
  });

  it("blocks suspended accounts at identifier lookup and token auth", async () => {
    const lookupRes = await request(app)
      .post("/api/v1/auth/resolve-identifier")
      .send({ identifier: "TCH0099" });
    expect(lookupRes.status).toBe(403);
    expect(lookupRes.body.error.code).toBe("ACCOUNT_INACTIVE");

    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer token-suspended");
    expect(meRes.status).toBe(403);
    expect(meRes.body.error.code).toBe("ACCOUNT_INACTIVE");
  });

  it("forces password change on first login before accessing protected workspaces", async () => {
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer token-teacher-first");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.mustChangePassword).toBe(true);

    const blockedRes = await request(app)
      .get("/api/v1/teacher/workspace")
      .set("Authorization", "Bearer token-teacher-first");
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    const completeRes = await request(app)
      .post("/api/v1/auth/change-password-complete")
      .set("Authorization", "Bearer token-teacher-first")
      .send({ confirmed: true });
    expect(completeRes.status).toBe(200);

    const allowedRes = await request(app)
      .get("/api/v1/teacher/workspace")
      .set("Authorization", "Bearer token-teacher-first");
    expect(allowedRes.status).toBe(200);
  });

  it("enforces strict RBAC across Admin, Teacher, and Student routes and writes audit logs", async () => {
    // Admin can access admin overview, denied teacher-only session route
    const adminOk = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", "Bearer token-admin");
    expect(adminOk.status).toBe(200);

    const teacherDeniedAdmin = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", "Bearer token-teacher");
    expect(teacherDeniedAdmin.status).toBe(403);

    const studentDeniedTeacher = await request(app)
      .get("/api/v1/teacher/workspace")
      .set("Authorization", "Bearer token-student");
    expect(studentDeniedTeacher.status).toBe(403);

    const studentOk = await request(app)
      .get("/api/v1/student/workspace")
      .set("Authorization", "Bearer token-student");
    expect(studentOk.status).toBe(200);

    // Check /me creates audit log entry
    await request(app).get("/api/v1/auth/me").set("Authorization", "Bearer token-admin");
    const logs = await AuditLogModel.find({ action: "AUTH_SESSION_HYDRATED" });
    expect(logs.length).toBeGreaterThanOrEqual(1);
  });

  it("protects restricted fullAddress by default in TeacherProfile queries", async () => {
    const teacherUser = await UserModel.findOne({ uniqueLoginId: "TCH0001" });
    await TeacherProfileModel.create({
      userId: teacherUser!._id,
      teacherId: "TCH0001",
      fullName: "Ananya Sen",
      phone: "9876543210",
      email: "teacher@vidyasarthi.in",
      residentialArea: "Salt Lake Sector V",
      fullAddress: "Plot 42, Secret Street, Kolkata",
      location: { type: "Point", coordinates: [88.4312, 22.5726] },
      qualification: "M.Sc. Mathematics",
      institution: "University of Calcutta",
      teachingExperienceYears: 6,
      subjects: ["Mathematics"],
      classesTaught: [9, 10],
      preferredTeachingLocations: ["Salt Lake"],
      expectedMonthlyFee: 3500,
    });

    const publicQuery = await TeacherProfileModel.findOne({ teacherId: "TCH0001" }).lean();
    expect(publicQuery).toBeTruthy();
    expect((publicQuery as Record<string, unknown>).fullAddress).toBeUndefined();
  });

  it("prevents duplicate active tuition sessions at the database index level", async () => {
    const teacherId = new mongoose.Types.ObjectId();
    const assignmentId = new mongoose.Types.ObjectId();
    const studentId = new mongoose.Types.ObjectId();

    await TuitionSessionModel.create({
      assignmentId,
      teacherProfileId: teacherId,
      studentProfileId: studentId,
      status: "STARTED",
      startLocation: { type: "Point", coordinates: [88.3639, 22.5726] },
      startDistanceMeters: 25,
      startSelfieUrl: "https://res.cloudinary.com/demo/image/upload/start1.jpg",
    });

    await expect(
      TuitionSessionModel.create({
        assignmentId,
        teacherProfileId: teacherId,
        studentProfileId: new mongoose.Types.ObjectId(),
        status: "STARTED",
        startLocation: { type: "Point", coordinates: [88.3639, 22.5726] },
        startDistanceMeters: 15,
        startSelfieUrl: "https://res.cloudinary.com/demo/image/upload/start2.jpg",
      })
    ).rejects.toThrow();
  });
});
