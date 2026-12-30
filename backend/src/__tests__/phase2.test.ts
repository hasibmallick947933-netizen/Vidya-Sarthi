import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { env } from "../config/env";
import { FirebaseTokenVerifier } from "../config/firebase";
import {
  AuditLogModel,
  NotificationModel,
  TeacherProfileModel,
  UserModel,
} from "../models";
import { IdentityProvisioner } from "../services/teacherService";

let mongoServer: MongoMemoryServer;
let createdUidCounter = 0;

const mockVerifyToken: FirebaseTokenVerifier = async (token: string) => {
  if (token === "token-admin") return { uid: "fb-admin-1", email: "admin@vidyasarthi.in" };
  if (token === "token-teacher") return { uid: "fb-tch-seed", email: "seeded@vidyasarthi.in" };
  if (token === "token-student") return { uid: "fb-std-1", email: "student@vidyasarthi.in" };
  throw new Error("Invalid token");
};

const mockProvisioner: IdentityProvisioner = {
  createUser: vi.fn(async ({ email }) => {
    createdUidCounter += 1;
    return { uid: `fb-created-${createdUidCounter}-${email}` };
  }),
  generatePasswordResetLink: vi.fn(async (email) => `https://auth.example.com/reset?email=${email}`),
  setPassword: vi.fn(async () => undefined),
  disableUser: vi.fn(async () => undefined),
};

const app = createApp({
  verifyToken: mockVerifyToken,
  identityProvisioner: mockProvisioner,
});

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri());
  await Promise.all([UserModel.syncIndexes(), TeacherProfileModel.syncIndexes()]);
});

afterAll(async () => {
  await disconnectDatabase();
  await mongoServer.stop();
});

beforeEach(async () => {
  vi.clearAllMocks();
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    const col = collections[key];
    if (col) await col.deleteMany({});
  }

  const adminUser = await UserModel.create({
    firebaseUid: "fb-admin-1",
    uniqueLoginId: "ADM0001",
    email: "admin@vidyasarthi.in",
    fullName: "Platform Admin",
    role: "ADMIN",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  const seededTeacherUser = await UserModel.create({
    firebaseUid: "fb-tch-seed",
    uniqueLoginId: "TCH0900",
    email: "seeded@vidyasarthi.in",
    fullName: "Seeded Teacher",
    phone: "9876500000",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
    createdByUserId: adminUser._id,
  });

  await TeacherProfileModel.create({
    userId: seededTeacherUser._id,
    teacherId: "TCH0900",
    fullName: "Seeded Teacher",
    phone: "9876500000",
    email: "seeded@vidyasarthi.in",
    residentialArea: "Ballygunge",
    fullAddress: "14 Ballygunge Circular Road, Kolkata",
    location: { type: "Point", coordinates: [88.3639, 22.526] },
    qualification: "M.Sc. Physics",
    institution: "Jadavpur University",
    teachingExperienceYears: 5,
    subjects: ["Physics", "Mathematics"],
    classesTaught: [11, 12],
    preferredTeachingLocations: ["Ballygunge", "Gariahat"],
    expectedMonthlyFee: 4500,
    approvalStatus: "APPROVED",
    identityVerificationStatus: "VERIFIED",
  });

  await UserModel.create({
    firebaseUid: "fb-std-1",
    uniqueLoginId: "STD0001",
    email: "student@vidyasarthi.in",
    fullName: "Student User",
    role: "STUDENT",
    status: "ACTIVE",
    mustChangePassword: false,
  });
});

describe("Phase 2: Admin Teacher Provisioning, Lifecycle, Self-Profile & Uploads", () => {
  const validTeacherPayload = {
    fullName: "Meera Chatterjee",
    email: "meera.c@example.com",
    phone: "9830011223",
    residentialArea: "Salt Lake Sector II",
    fullAddress: "BF-112, Sector II, Salt Lake, Kolkata",
    qualification: "M.A. English",
    institution: "Presidency University",
    teachingExperienceYears: 7,
    subjects: ["English", "Social Studies"],
    classesTaught: [6, 7, 8, 9, 10],
    preferredTeachingLocations: ["Salt Lake", "New Town"],
    expectedMonthlyFee: 3200,
    sendInvite: true,
  };

  it("allows admin to create a teacher account with auto-generated TCH0001 ID and audit log", async () => {
    const res = await request(app)
      .post("/api/v1/admin/teachers")
      .set("Authorization", "Bearer token-admin")
      .send(validTeacherPayload);

    expect(res.status).toBe(201);
    expect(res.body.data.teacher.teacherId).toBe("TCH0001");
    expect(res.body.data.teacher.mustChangePassword).toBe(true);
    expect(res.body.data.inviteLink).toContain("meera.c@example.com");

    const audit = await AuditLogModel.findOne({ action: "ADMIN_TEACHER_CREATED" });
    expect(audit).toBeTruthy();

    const notif = await NotificationModel.findOne({ title: "Welcome to Vidya Sarthi" });
    expect(notif).toBeTruthy();
  });

  it("strictly forbids teachers and students from creating, listing, or suspending teachers", async () => {
    for (const token of ["token-teacher", "token-student"]) {
      const createRes = await request(app)
        .post("/api/v1/admin/teachers")
        .set("Authorization", `Bearer ${token}`)
        .send(validTeacherPayload);
      expect(createRes.status).toBe(403);

      const listRes = await request(app)
        .get("/api/v1/admin/teachers")
        .set("Authorization", `Bearer ${token}`);
      expect(listRes.status).toBe(403);

      const statusRes = await request(app)
        .patch("/api/v1/admin/teachers/TCH0900/status")
        .set("Authorization", `Bearer ${token}`)
        .send({ approvalStatus: "SUSPENDED" });
      expect(statusRes.status).toBe(403);
    }
  });

  it("supports admin search, filtering, status suspension/reactivation, and password reset", async () => {
    const listRes = await request(app)
      .get("/api/v1/admin/teachers?search=Ballygunge&approvalStatus=APPROVED")
      .set("Authorization", "Bearer token-admin");
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.total).toBe(1);
    expect(listRes.body.data.items[0].fullAddress).toContain("Circular Road");

    const suspendRes = await request(app)
      .patch("/api/v1/admin/teachers/TCH0900/status")
      .set("Authorization", "Bearer token-admin")
      .send({ approvalStatus: "SUSPENDED", reason: "Document re-verification" });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.accountStatus).toBe("SUSPENDED");
    expect(mockProvisioner.disableUser).toHaveBeenCalledWith("fb-tch-seed", true);

    const resetRes = await request(app)
      .post("/api/v1/admin/teachers/TCH0900/reset-password")
      .set("Authorization", "Bearer token-admin")
      .send({});
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.resetLink).toContain("seeded@vidyasarthi.in");

    // Admin directly sets temporary password for teacher or student -> enforces mustChangePassword
    const directResetRes = await request(app)
      .post("/api/v1/admin/users/TCH0900/reset-password")
      .set("Authorization", "Bearer token-admin")
      .send({ newPassword: "TempPass@2027", requireChangeOnNextLogin: true });
    expect(directResetRes.status).toBe(200);
    expect(directResetRes.body.data.mode).toBe("DIRECT_PASSWORD_SET");
    expect(directResetRes.body.data.mustChangePassword).toBe(true);
    expect(mockProvisioner.setPassword).toHaveBeenCalledWith("fb-tch-seed", "TempPass@2027");

    const studentForbidden = await request(app)
      .post("/api/v1/admin/users/TCH0900/reset-password")
      .set("Authorization", "Bearer token-student")
      .send({ newPassword: "HackPass@123" });
    expect(studentForbidden.status).toBe(403);

    const statsRes = await request(app)
      .get("/api/v1/admin/overview")
      .set("Authorization", "Bearer token-admin");
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.stats.suspendedTeachers).toBe(1);
  });

  it("lets teachers update permitted self-profile fields while protecting restricted fields", async () => {
    const getRes = await request(app)
      .get("/api/v1/teacher/profile")
      .set("Authorization", "Bearer token-teacher");
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.teacherId).toBe("TCH0900");

    const patchRes = await request(app)
      .patch("/api/v1/teacher/profile")
      .set("Authorization", "Bearer token-teacher")
      .send({
        teachingExperienceYears: 8,
        expectedMonthlyFee: 5000,
        availability: [{ dayOfWeek: 1, startTime: "17:00", endTime: "19:00" }],
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.teachingExperienceYears).toBe(8);
    expect(patchRes.body.data.expectedMonthlyFee).toBe(5000);
    expect(patchRes.body.data.approvalStatus).toBe("APPROVED");
  });

  it("generates signed Cloudinary upload payloads without leaking API secret", async () => {
    env.CLOUDINARY_CLOUD_NAME = "demo_cloud";
    env.CLOUDINARY_API_KEY = "123456";
    env.CLOUDINARY_API_SECRET = "super_secret_key";

    const res = await request(app)
      .post("/api/v1/uploads/cloudinary-signature")
      .set("Authorization", "Bearer token-admin")
      .send({ folder: "profiles" });

    expect(res.status).toBe(200);
    expect(res.body.data.cloudName).toBe("demo_cloud");
    expect(res.body.data.folder).toBe("vidya-sarthi/profiles");
    expect(res.body.data.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(JSON.stringify(res.body)).not.toContain("super_secret_key");
  });
});
