import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { FirebaseTokenVerifier } from "../config/firebase";
import {
  AttendanceModel,
  AuditLogModel,
  ComplaintModel,
  NotificationModel,
  PaymentModel,
  StudentProfileModel,
  SubjectModel,
  TeacherProfileModel,
  UserModel,
} from "../models";

let mongoServer: MongoMemoryServer;

const mockVerifyToken: FirebaseTokenVerifier = async (token: string) => {
  if (token === "token-admin") return { uid: "fb-admin-1", email: "admin@vidyasarthi.in" };
  if (token === "token-student-1") return { uid: "fb-std-1", email: "s1@vidyasarthi.in" };
  if (token === "token-student-2") return { uid: "fb-std-2", email: "s2@vidyasarthi.in" };
  throw new Error("Invalid token");
};

const app = createApp({ verifyToken: mockVerifyToken });

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri());
  await Promise.all([
    UserModel.syncIndexes(),
    StudentProfileModel.syncIndexes(),
    PaymentModel.syncIndexes(),
    ComplaintModel.syncIndexes(),
    NotificationModel.syncIndexes(),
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

  await UserModel.create({
    firebaseUid: "fb-admin-1",
    uniqueLoginId: "ADM0001",
    email: "admin@vidyasarthi.in",
    fullName: "Admin",
    role: "ADMIN",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  const s1User = await UserModel.create({
    firebaseUid: "fb-std-1",
    uniqueLoginId: "STD0001",
    email: "s1@vidyasarthi.in",
    fullName: "Aarav Sen",
    role: "STUDENT",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  const s2User = await UserModel.create({
    firebaseUid: "fb-std-2",
    uniqueLoginId: "STD0002",
    email: "s2@vidyasarthi.in",
    fullName: "Other Student",
    role: "STUDENT",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  await StudentProfileModel.create([
    {
      userId: s1User._id,
      studentId: "STD0001",
      fullName: "Aarav Sen",
      classLevel: 10,
      subjects: ["Mathematics"],
      parentName: "M. Sen",
      parentPhone: "9830000001",
      residentialArea: "Salt Lake",
      fullAddress: "Address 1",
      location: { type: "Point", coordinates: [88.42, 22.58] },
      preferredTuitionTiming: "Mon 5 PM",
      monthlyFee: 3000,
    },
    {
      userId: s2User._id,
      studentId: "STD0002",
      fullName: "Other Student",
      classLevel: 9,
      subjects: ["English"],
      parentName: "P. Das",
      parentPhone: "9830000002",
      residentialArea: "Garia",
      fullAddress: "Address 2",
      location: { type: "Point", coordinates: [88.39, 22.46] },
      preferredTuitionTiming: "Tue 6 PM",
      monthlyFee: 2500,
    },
  ]);

  await AttendanceModel.create({
    sessionId: new mongoose.Types.ObjectId(),
    teacherProfileId: new mongoose.Types.ObjectId(),
    studentProfileId: new mongoose.Types.ObjectId(),
    dateKey: "2026-12-30",
    status: "PRESENT",
    locationVerified: true,
    totalDurationMinutes: 60,
  });

  // Unused import keep clean
  expect(TeacherProfileModel).toBeDefined();
});

describe("Phase 7: Payments, Receipts, Notifications, Complaints, Subjects & Analytics", () => {
  it("manages monthly fee invoices, prevents unverified Razorpay PAID, generates receipts, and isolates student receipts", async () => {
    const invRes = await request(app)
      .post("/api/v1/admin/payments/generate")
      .set("Authorization", "Bearer token-admin")
      .send({
        studentId: "STD0001",
        billingMonth: "2026-12",
        amount: 3000,
        notes: "December tuition",
      });
    expect(invRes.status).toBe(201);
    const paymentId = invRes.body.data.id;

    // Unverified Razorpay payment without providerPaymentId rejected
    const unverifiedRes = await request(app)
      .patch(`/api/v1/admin/payments/${paymentId}/status`)
      .set("Authorization", "Bearer token-admin")
      .send({ status: "PAID", provider: "RAZORPAY" });
    expect(unverifiedRes.status).toBe(400);
    expect(unverifiedRes.body.error.code).toBe("PAYMENT_NOT_VERIFIED");

    // Receipt unavailable while PENDING
    const pendingReceipt = await request(app)
      .get(`/api/v1/payments/${paymentId}/receipt`)
      .set("Authorization", "Bearer token-student-1");
    expect(pendingReceipt.status).toBe(400);

    // Admin verifies manual payment -> generates VS-RCPT-0001
    const paidRes = await request(app)
      .patch(`/api/v1/admin/payments/${paymentId}/status`)
      .set("Authorization", "Bearer token-admin")
      .send({ status: "PAID", provider: "MANUAL" });
    expect(paidRes.status).toBe(200);
    expect(paidRes.body.data.receiptNumber).toBe("VS-RCPT-0001");

    // Owning student accesses receipt; another student is blocked (403)
    const ownReceipt = await request(app)
      .get(`/api/v1/payments/${paymentId}/receipt`)
      .set("Authorization", "Bearer token-student-1");
    expect(ownReceipt.status).toBe(200);
    expect(ownReceipt.body.data.receiptNumber).toBe("VS-RCPT-0001");

    const otherReceipt = await request(app)
      .get(`/api/v1/payments/${paymentId}/receipt`)
      .set("Authorization", "Bearer token-student-2");
    expect(otherReceipt.status).toBe(403);
  });

  it("handles notifications, FCM token registration, complaints resolution, subjects & analytics", async () => {
    // Register FCM token
    const fcmRes = await request(app)
      .post("/api/v1/notifications/fcm-token")
      .set("Authorization", "Bearer token-student-1")
      .send({ token: "sample_fcm_device_token_12345" });
    expect(fcmRes.status).toBe(200);

    // Student submits complaint -> notifies admin
    const compRes = await request(app)
      .post("/api/v1/complaints")
      .set("Authorization", "Bearer token-student-1")
      .send({
        subject: "Schedule adjustment needed",
        description: "Requesting evening slot shift from 5 PM to 6 PM.",
        priority: "MEDIUM",
      });
    expect(compRes.status).toBe(201);

    // Admin views notifications & marks all read
    const adminNotifs = await request(app)
      .get("/api/v1/notifications?unreadOnly=true")
      .set("Authorization", "Bearer token-admin");
    expect(adminNotifs.body.data.unreadCount).toBeGreaterThanOrEqual(1);

    await request(app)
      .post("/api/v1/notifications/read-all")
      .set("Authorization", "Bearer token-admin");

    // Admin resolves complaint -> notifies student
    const resolveRes = await request(app)
      .patch(`/api/v1/admin/complaints/${compRes.body.data.id}`)
      .set("Authorization", "Bearer token-admin")
      .send({
        status: "RESOLVED",
        resolutionNotes: "Confirmed 6 PM timing with assigned educator.",
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe("RESOLVED");

    // Admin adds a new subject
    const subjRes = await request(app)
      .post("/api/v1/admin/subjects")
      .set("Authorization", "Bearer token-admin")
      .send({
        name: "Computer Science",
        code: "CS",
        classLevels: [9, 10, 11, 12],
        isActive: true,
      });
    expect(subjRes.status).toBe(201);

    // Admin analytics returns attendance breakdown & revenue trend
    const analyticsRes = await request(app)
      .get("/api/v1/admin/analytics")
      .set("Authorization", "Bearer token-admin");
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.attendanceBreakdown).toEqual([
      { status: "PRESENT", count: 1 },
    ]);

    const audit = await AuditLogModel.findOne({ action: "ADMIN_COMPLAINT_UPDATED" });
    expect(audit).toBeTruthy();
  });
});
