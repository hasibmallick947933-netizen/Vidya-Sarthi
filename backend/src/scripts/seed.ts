import { connectDatabase, disconnectDatabase } from "../config/database";
import { env } from "../config/env";
import { getFirebaseAdminApp, isFirebaseConfigured } from "../config/firebase";
import {
  AcademicClassModel,
  AssignmentModel,
  AttendanceModel,
  AuditLogModel,
  ComplaintModel,
  ConsentRecordModel,
  CounterModel,
  EnrollmentRequestModel,
  NotificationModel,
  ParentProfileModel,
  PaymentModel,
  RecordingModel,
  StudentProfileModel,
  SubjectModel,
  TeacherProfileModel,
  TuitionSessionModel,
  UserModel,
  getNextSequence,
} from "../models";
import { formatUniqueId, ID_PREFIX } from "@vidya-sarthi/shared";
import { seedAcademicCatalog } from "../services/seedService";

async function runSeed(): Promise<void> {
  await connectDatabase();
  console.log("[Seed] Connected to MongoDB Atlas.");

  await Promise.all([
    UserModel.syncIndexes(),
    TeacherProfileModel.syncIndexes(),
    StudentProfileModel.syncIndexes(),
    ParentProfileModel.syncIndexes(),
    EnrollmentRequestModel.syncIndexes(),
    AssignmentModel.syncIndexes(),
    SubjectModel.syncIndexes(),
    AcademicClassModel.syncIndexes(),
    AttendanceModel.syncIndexes(),
    TuitionSessionModel.syncIndexes(),
    RecordingModel.syncIndexes(),
    NotificationModel.syncIndexes(),
    PaymentModel.syncIndexes(),
    ComplaintModel.syncIndexes(),
    AuditLogModel.syncIndexes(),
    ConsentRecordModel.syncIndexes(),
    CounterModel.syncIndexes(),
  ]);
  console.log("[Seed] All 17 collection indexes synced.");

  const catalog = await seedAcademicCatalog();
  console.log(`[Seed] Academic catalog ready: ${catalog.classes} classes, ${catalog.subjects} subjects.`);

  if (env.ADMIN_SEED_EMAIL && env.ADMIN_SEED_PASSWORD) {
    if (!isFirebaseConfigured()) {
      console.warn(
        "[Seed] Skipping Firebase Admin user creation because FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY are not set in backend/.env."
      );
    } else {
      try {
        const app = getFirebaseAdminApp();
        let fbUser;
        try {
          fbUser = await app.auth().getUserByEmail(env.ADMIN_SEED_EMAIL);
        } catch (lookupErr: unknown) {
          const code = (lookupErr as { errorInfo?: { code?: string } })?.errorInfo?.code;
          if (code === "auth/configuration-not-found") {
            throw lookupErr;
          }
          fbUser = await app.auth().createUser({
            email: env.ADMIN_SEED_EMAIL,
            password: env.ADMIN_SEED_PASSWORD,
            displayName: env.ADMIN_SEED_NAME,
            emailVerified: true,
          });
        }

        const existing = await UserModel.findOne({ email: env.ADMIN_SEED_EMAIL.toLowerCase() });
        if (!existing) {
          const seq = await getNextSequence("ADMIN");
          const uniqueLoginId = formatUniqueId(ID_PREFIX.ADMIN, seq);
          await UserModel.create({
            firebaseUid: fbUser.uid,
            uniqueLoginId,
            email: env.ADMIN_SEED_EMAIL.toLowerCase(),
            fullName: env.ADMIN_SEED_NAME,
            role: "ADMIN",
            status: "ACTIVE",
            mustChangePassword: false,
          });
          console.log(`[Seed] Created Admin user ${uniqueLoginId} (${env.ADMIN_SEED_EMAIL}).`);
        } else {
          console.log(`[Seed] Admin user already exists (${existing.uniqueLoginId}).`);
        }
      } catch (err: unknown) {
        const code = (err as { errorInfo?: { code?: string } })?.errorInfo?.code;
        if (code === "auth/configuration-not-found") {
          console.warn(
            "[Seed] Firebase Authentication is not yet enabled in Firebase Console (Authentication -> Get Started -> Enable Email/Password). Once enabled, re-run `npm run seed --workspace=@vidya-sarthi/backend` to provision ADM0001."
          );
        } else {
          throw err;
        }
      }
    }
  }

  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  console.error("[Seed] Failed:", err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
