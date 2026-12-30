import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { FirebaseTokenVerifier } from "../config/firebase";
import {
  AssignmentModel,
  EnrollmentRequestModel,
  StudentProfileModel,
  TeacherProfileModel,
  UserModel,
} from "../models";

let mongoServer: MongoMemoryServer;

const mockVerifyToken: FirebaseTokenVerifier = async (token: string) => {
  if (token === "token-admin") return { uid: "fb-admin-1", email: "admin@vidyasarthi.in" };
  if (token === "token-student") return { uid: "fb-std-1", email: "student@vidyasarthi.in" };
  if (token === "token-teacher") return { uid: "fb-tch-1", email: "t1@vidyasarthi.in" };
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
    EnrollmentRequestModel.syncIndexes(),
    AssignmentModel.syncIndexes(),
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

  const t1User = await UserModel.create({
    firebaseUid: "fb-tch-1",
    uniqueLoginId: "TCH0001",
    email: "t1@vidyasarthi.in",
    fullName: "Near Educator",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  // Near Salt Lake (approx 1.2 km from [88.42, 22.58])
  await TeacherProfileModel.create({
    userId: t1User._id,
    teacherId: "TCH0001",
    fullName: "Near Educator",
    phone: "9800000001",
    email: "t1@vidyasarthi.in",
    residentialArea: "Salt Lake Sector I",
    fullAddress: "Confidential T1 Street 99",
    location: { type: "Point", coordinates: [88.41, 22.58] },
    qualification: "M.Sc. Physics",
    institution: "CU",
    teachingExperienceYears: 7,
    subjects: ["Physics", "Mathematics"],
    classesTaught: [10, 11, 12],
    preferredTeachingLocations: ["Salt Lake"],
    expectedMonthlyFee: 3200,
    approvalStatus: "APPROVED",
    identityVerificationStatus: "VERIFIED",
  });

  const t2User = await UserModel.create({
    firebaseUid: "fb-tch-2",
    uniqueLoginId: "TCH0002",
    email: "t2@vidyasarthi.in",
    fullName: "Far Educator",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  // Farther away (~15 km south)
  await TeacherProfileModel.create({
    userId: t2User._id,
    teacherId: "TCH0002",
    fullName: "Far Educator",
    phone: "9800000002",
    email: "t2@vidyasarthi.in",
    residentialArea: "Garia",
    fullAddress: "Confidential T2 Lane 12",
    location: { type: "Point", coordinates: [88.39, 22.46] },
    qualification: "M.A. Bengali",
    institution: "JU",
    teachingExperienceYears: 4,
    subjects: ["Bengali", "English"],
    classesTaught: [5, 6, 7, 8],
    preferredTeachingLocations: ["Garia"],
    expectedMonthlyFee: 2200,
    approvalStatus: "APPROVED",
    identityVerificationStatus: "VERIFIED",
  });

  const t3User = await UserModel.create({
    firebaseUid: "fb-tch-3",
    uniqueLoginId: "TCH0003",
    email: "t3@vidyasarthi.in",
    fullName: "Suspended Educator",
    role: "TEACHER",
    status: "SUSPENDED",
    mustChangePassword: false,
  });

  await TeacherProfileModel.create({
    userId: t3User._id,
    teacherId: "TCH0003",
    fullName: "Suspended Educator",
    phone: "9800000003",
    email: "t3@vidyasarthi.in",
    residentialArea: "Salt Lake",
    fullAddress: "Hidden T3",
    location: { type: "Point", coordinates: [88.42, 22.58] },
    qualification: "B.Sc.",
    institution: "CU",
    teachingExperienceYears: 2,
    subjects: ["Mathematics"],
    classesTaught: [10],
    preferredTeachingLocations: ["Salt Lake"],
    expectedMonthlyFee: 2000,
    approvalStatus: "SUSPENDED",
    identityVerificationStatus: "UNVERIFIED",
  });

  const sUser = await UserModel.create({
    firebaseUid: "fb-std-1",
    uniqueLoginId: "STD0001",
    email: "student@vidyasarthi.in",
    fullName: "Arjun Roy",
    role: "STUDENT",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  await StudentProfileModel.create({
    userId: sUser._id,
    studentId: "STD0001",
    fullName: "Arjun Roy",
    classLevel: 11,
    subjects: ["Physics"],
    parentName: "S. Roy",
    parentPhone: "9830098300",
    residentialArea: "Salt Lake",
    fullAddress: "123 Student Secret Home",
    location: { type: "Point", coordinates: [88.42, 22.58] },
    preferredTuitionTiming: "Tue/Thu 6:00 PM",
    monthlyFee: 3200,
  });
});

describe("Phase 4: Teacher Discovery, Geospatial Search & Tuition Requests", () => {
  it("lists only APPROVED teachers sorted by geospatial distance and never exposes PII", async () => {
    const res = await request(app).get(
      "/api/v1/discovery/teachers?lat=22.58&lng=88.42&sortBy=distance"
    );

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.items[0].teacherId).toBe("TCH0001");
    expect(res.body.data.items[0].distanceKm).toBeLessThan(3);
    expect(res.body.data.items[1].teacherId).toBe("TCH0002");

    // Ensure confidential PII & exact coordinates are completely stripped
    const rawJson = JSON.stringify(res.body);
    expect(rawJson).not.toContain("Confidential T1 Street");
    expect(rawJson).not.toContain("9800000001");
    expect(rawJson).not.toContain("t1@vidyasarthi.in");
    expect(rawJson).not.toContain("TCH0003");
  });

  it("filters teachers by classLevel, subject, maxDistanceKm, and fee", async () => {
    const res = await request(app).get(
      "/api/v1/discovery/teachers?lat=22.58&lng=88.42&maxDistanceKm=5&classLevel=11&subject=Physics&maxMonthlyFee=3500"
    );
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.items[0].teacherId).toBe("TCH0001");
  });

  it("allows student/parent to submit a tuition request and admin to approve without duplicating STD0001", async () => {
    const reqRes = await request(app)
      .post("/api/v1/discovery/tuition-requests")
      .set("Authorization", "Bearer token-student")
      .send({
        teacherId: "TCH0001",
        classLevel: 11,
        subjects: ["Physics"],
        preferredTuitionTiming: "Tue/Thu 6:00 PM",
        notes: "Need Mechanics focus",
      });
    expect(reqRes.status).toBe(201);
    expect(reqRes.body.data.requestSource).toBe("PARENT_DISCOVERY");

    // Duplicate pending request for same student + teacher blocked
    const dupRes = await request(app)
      .post("/api/v1/discovery/tuition-requests")
      .set("Authorization", "Bearer token-student")
      .send({
        teacherId: "TCH0001",
        classLevel: 11,
        subjects: ["Physics"],
        preferredTuitionTiming: "Tue/Thu 6:00 PM",
      });
    expect(dupRes.status).toBe(409);

    // Teacher role cannot submit parent discovery requests
    const teacherDenied = await request(app)
      .post("/api/v1/discovery/tuition-requests")
      .set("Authorization", "Bearer token-teacher")
      .send({
        teacherId: "TCH0001",
        classLevel: 11,
        subjects: ["Physics"],
        preferredTuitionTiming: "Tue/Thu 6:00 PM",
      });
    expect(teacherDenied.status).toBe(403);

    // Admin approves request -> links existing STD0001 without creating STD0002
    const approveRes = await request(app)
      .post(`/api/v1/admin/enrollments/${reqRes.body.data.id}/review`)
      .set("Authorization", "Bearer token-admin")
      .send({ decision: "APPROVE" });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.studentId).toBe("STD0001");
    expect(await StudentProfileModel.countDocuments({})).toBe(1);
    expect(await AssignmentModel.countDocuments({ status: "ACTIVE" })).toBe(1);
  });
});
