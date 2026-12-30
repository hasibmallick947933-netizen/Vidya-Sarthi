import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { FirebaseTokenVerifier } from "../config/firebase";
import {
  AssignmentModel,
  AuditLogModel,
  EnrollmentRequestModel,
  NotificationModel,
  StudentProfileModel,
  TeacherProfileModel,
  UserModel,
} from "../models";
import { IdentityProvisioner } from "../services/teacherService";

let mongoServer: MongoMemoryServer;
let uidSeq = 0;
let approvedStudentUid = "";

const mockVerifyToken: FirebaseTokenVerifier = async (token: string) => {
  if (token === "token-admin") return { uid: "fb-admin-1", email: "admin@vidyasarthi.in" };
  if (token === "token-teacher-1") return { uid: "fb-tch-1", email: "t1@vidyasarthi.in" };
  if (token === "token-teacher-2") return { uid: "fb-tch-2", email: "t2@vidyasarthi.in" };
  if (token === "token-student-approved" && approvedStudentUid) {
    return { uid: approvedStudentUid, email: "std0001@students.vidyasarthi.in" };
  }
  throw new Error("Invalid token");
};

const mockProvisioner: IdentityProvisioner = {
  createUser: vi.fn(async ({ email }) => {
    uidSeq += 1;
    const uid = `fb-student-${uidSeq}`;
    if (email.startsWith("std0001")) approvedStudentUid = uid;
    return { uid };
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
  vi.clearAllMocks();
  approvedStudentUid = "";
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
    fullName: "Teacher One",
    phone: "9800000001",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  await TeacherProfileModel.create({
    userId: t1User._id,
    teacherId: "TCH0001",
    fullName: "Teacher One",
    phone: "9800000001",
    email: "t1@vidyasarthi.in",
    residentialArea: "Salt Lake",
    fullAddress: "Secret Address T1",
    location: { type: "Point", coordinates: [88.41, 22.58] },
    qualification: "M.Sc.",
    institution: "CU",
    teachingExperienceYears: 4,
    subjects: ["Mathematics", "Science"],
    classesTaught: [8, 9, 10],
    preferredTeachingLocations: ["Salt Lake"],
    expectedMonthlyFee: 3000,
    approvalStatus: "APPROVED",
    identityVerificationStatus: "VERIFIED",
  });

  const t2User = await UserModel.create({
    firebaseUid: "fb-tch-2",
    uniqueLoginId: "TCH0002",
    email: "t2@vidyasarthi.in",
    fullName: "Teacher Two",
    phone: "9800000002",
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: false,
  });

  await TeacherProfileModel.create({
    userId: t2User._id,
    teacherId: "TCH0002",
    fullName: "Teacher Two",
    phone: "9800000002",
    email: "t2@vidyasarthi.in",
    residentialArea: "New Town",
    fullAddress: "Secret Address T2",
    location: { type: "Point", coordinates: [88.47, 22.59] },
    qualification: "M.Tech",
    institution: "JU",
    teachingExperienceYears: 6,
    subjects: ["Mathematics", "Physics"],
    classesTaught: [9, 10, 11, 12],
    preferredTeachingLocations: ["New Town", "Salt Lake"],
    expectedMonthlyFee: 3500,
    approvalStatus: "APPROVED",
    identityVerificationStatus: "VERIFIED",
  });
});

describe("Phase 3: Student Enrolment Requests, Approval Workflow & Assignments", () => {
  const sampleEnrollment = {
    studentName: "Riya Banerjee",
    classLevel: 9,
    subjects: ["Mathematics", "Science"],
    parentName: "Subrata Banerjee",
    parentPhone: "9831098310",
    studentAddress: "Flat 4B, Lotus Residency, Salt Lake",
    residentialArea: "Salt Lake",
    preferredTuitionTiming: "Mon/Wed/Fri 5:00 PM",
    proposedTeacherId: "TCH0001",
    monthlyFee: 3000,
    notes: "Preparing for Class 10 boards early",
  };

  it("allows teacher to submit PENDING enrolment request, prevents duplicates, and blocks teacher self-approval", async () => {
    const submitRes = await request(app)
      .post("/api/v1/enrollments")
      .set("Authorization", "Bearer token-teacher-1")
      .send(sampleEnrollment);

    expect(submitRes.status).toBe(201);
    expect(submitRes.body.data.status).toBe("PENDING");

    // Duplicate PENDING request must fail
    const dupRes = await request(app)
      .post("/api/v1/enrollments")
      .set("Authorization", "Bearer token-teacher-1")
      .send(sampleEnrollment);
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("DUPLICATE_ENROLLMENT_REQUEST");

    // Admin received a notification
    const adminNotif = await NotificationModel.findOne({ title: "New Student Enrolment Request" });
    expect(adminNotif).toBeTruthy();

    // Teacher CANNOT approve their own enrolment request
    const teacherApproveAttempt = await request(app)
      .post(`/api/v1/admin/enrollments/${submitRes.body.data.id}/review`)
      .set("Authorization", "Bearer token-teacher-1")
      .send({ decision: "APPROVE" });
    expect(teacherApproveAttempt.status).toBe(403);
  });

  it("completes admin approval -> STD0001 account -> active assignment -> teacher & student isolation -> reassignment", async () => {
    const submitRes = await request(app)
      .post("/api/v1/enrollments")
      .set("Authorization", "Bearer token-teacher-1")
      .send(sampleEnrollment);
    const reqId = submitRes.body.data.id;

    // Admin approves
    const approveRes = await request(app)
      .post(`/api/v1/admin/enrollments/${reqId}/review`)
      .set("Authorization", "Bearer token-admin")
      .send({ decision: "APPROVE", sendInvite: true });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.studentId).toBe("STD0001");
    expect(approveRes.body.data.enrollment.status).toBe("APPROVED");

    // Teacher 1 sees assigned student (including student's address)
    const t1Students = await request(app)
      .get("/api/v1/teacher/students")
      .set("Authorization", "Bearer token-teacher-1");
    expect(t1Students.status).toBe(200);
    expect(t1Students.body.data.items).toHaveLength(1);
    expect(t1Students.body.data.items[0].studentId).toBe("STD0001");
    expect(t1Students.body.data.items[0].fullAddress).toContain("Lotus Residency");

    // Teacher 2 is NOT assigned and sees 0 students
    const t2Students = await request(app)
      .get("/api/v1/teacher/students")
      .set("Authorization", "Bearer token-teacher-2");
    expect(t2Students.status).toBe(200);
    expect(t2Students.body.data.items).toHaveLength(0);

    // Clear mustChangePassword for student so they can access portal
    await UserModel.updateOne({ uniqueLoginId: "STD0001" }, { $set: { mustChangePassword: false } });

    // Student portal shows own profile and teacher public info WITHOUT teacher's fullAddress
    const studentPortal = await request(app)
      .get("/api/v1/student/portal")
      .set("Authorization", "Bearer token-student-approved");
    expect(studentPortal.status).toBe(200);
    expect(studentPortal.body.data.student.studentId).toBe("STD0001");
    expect(studentPortal.body.data.assignedTeacher.teacherId).toBe("TCH0001");
    expect(JSON.stringify(studentPortal.body.data.assignedTeacher)).not.toContain(
      "Secret Address T1"
    );

    // Admin reassigns student to TCH0002
    const assignmentsRes = await request(app)
      .get("/api/v1/admin/assignments")
      .set("Authorization", "Bearer token-admin");
    const assignmentId = assignmentsRes.body.data.items[0].id;

    const reassignRes = await request(app)
      .patch(`/api/v1/admin/assignments/${assignmentId}/reassign`)
      .set("Authorization", "Bearer token-admin")
      .send({ newTeacherId: "TCH0002" });
    expect(reassignRes.status).toBe(200);
    expect(reassignRes.body.data.teacherId).toBe("TCH0002");

    // Now Teacher 1 sees 0 and Teacher 2 sees STD0001
    const t1After = await request(app)
      .get("/api/v1/teacher/students")
      .set("Authorization", "Bearer token-teacher-1");
    const t2After = await request(app)
      .get("/api/v1/teacher/students")
      .set("Authorization", "Bearer token-teacher-2");
    expect(t1After.body.data.items).toHaveLength(0);
    expect(t2After.body.data.items).toHaveLength(1);

    const audit = await AuditLogModel.findOne({ action: "ADMIN_ASSIGNMENT_REASSIGNED" });
    expect(audit).toBeTruthy();
  });

  it("handles teacher cancellation of PENDING requests and admin rejection", async () => {
    const req1 = await request(app)
      .post("/api/v1/enrollments")
      .set("Authorization", "Bearer token-teacher-1")
      .send(sampleEnrollment);

    const cancelRes = await request(app)
      .patch(`/api/v1/enrollments/${req1.body.data.id}/cancel`)
      .set("Authorization", "Bearer token-teacher-1");
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe("CANCELLED");

    const req2 = await request(app)
      .post("/api/v1/enrollments")
      .set("Authorization", "Bearer token-teacher-1")
      .send(sampleEnrollment);

    const rejectRes = await request(app)
      .post(`/api/v1/admin/enrollments/${req2.body.data.id}/review`)
      .set("Authorization", "Bearer token-admin")
      .send({ decision: "REJECT", rejectionReason: "Fee mismatch" });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.enrollment.status).toBe("REJECTED");
  });

  it("allows admin to directly enrol a student with STD0001+ ID and blocks teachers from direct student creation", async () => {
    const payload = {
      studentName: "Kabir Sen",
      classLevel: 10,
      subjects: ["Mathematics", "Science"],
      parentName: "Anirban Sen",
      parentPhone: "9831122334",
      studentAddress: "19 Park Street, Kolkata",
      residentialArea: "Park Street",
      preferredTuitionTiming: "Tue/Thu 6:00 PM",
      monthlyFee: 3500,
      teacherId: "TCH0001",
      sendInvite: true,
    };

    const teacherDenied = await request(app)
      .post("/api/v1/admin/students")
      .set("Authorization", "Bearer token-teacher-1")
      .send(payload);
    expect(teacherDenied.status).toBe(403);

    const adminCreate = await request(app)
      .post("/api/v1/admin/students")
      .set("Authorization", "Bearer token-admin")
      .send(payload);
    expect(adminCreate.status).toBe(201);
    expect(adminCreate.body.data.studentId).toBe("STD0001");
    expect(adminCreate.body.data.assignedTeacherId).toBe("TCH0001");
    expect(adminCreate.body.data.inviteLink).toContain("std0001@students.vidyasarthi.in");

    // Duplicate prevention
    const dupRes = await request(app)
      .post("/api/v1/admin/students")
      .set("Authorization", "Bearer token-admin")
      .send(payload);
    expect(dupRes.status).toBe(409);
  });
});
