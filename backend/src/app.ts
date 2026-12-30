import cors from "cors";
import express, { Express } from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { FirebaseTokenVerifier } from "./config/firebase";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { apiRateLimiter } from "./middleware/rateLimit";
import { createAdminAttendanceRouter } from "./routes/adminAttendance";
import { createAdminEnrollmentsRouter } from "./routes/adminEnrollments";
import { createAdminTeachersRouter } from "./routes/adminTeachers";
import { createAdminUsersRouter } from "./routes/adminUsers";
import { createAuthRouter } from "./routes/auth";
import { createDiscoveryRouter } from "./routes/discovery";
import { createEnrollmentsRouter } from "./routes/enrollments";
import { healthRouter } from "./routes/health";
import { createNotificationsRouter } from "./routes/notifications";
import { createOperationsRouter } from "./routes/operations";
import { createPaymentsRouter } from "./routes/payments";
import { createRbacRouter } from "./routes/rbacProbe";
import { createRecordingsRouter } from "./routes/recordings";
import { createSessionsRouter } from "./routes/sessions";
import { createStudentPortalRouter } from "./routes/studentPortal";
import { createTeacherProfileRouter } from "./routes/teacherProfile";
import { createUploadsRouter } from "./routes/uploads";
import { IdentityProvisioner } from "./services/teacherService";

export interface CreateAppOptions {
  verifyToken?: FirebaseTokenVerifier;
  identityProvisioner?: IdentityProvisioner;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOriginList,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use("/api", apiRateLimiter);

  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", createAuthRouter(options.verifyToken));
  app.use(
    "/api/v1/admin/teachers",
    createAdminTeachersRouter(options.verifyToken, options.identityProvisioner)
  );
  app.use(
    "/api/v1/admin/users",
    createAdminUsersRouter(options.verifyToken, options.identityProvisioner)
  );
  app.use(
    "/api/v1/admin",
    createAdminEnrollmentsRouter(options.verifyToken, options.identityProvisioner)
  );
  app.use("/api/v1/admin", createAdminAttendanceRouter(options.verifyToken));
  app.use("/api/v1/enrollments", createEnrollmentsRouter(options.verifyToken));
  app.use("/api/v1/sessions", createSessionsRouter(options.verifyToken));
  app.use("/api/v1/discovery", createDiscoveryRouter(options.verifyToken));
  app.use("/api/v1/teacher", createTeacherProfileRouter(options.verifyToken));
  app.use("/api/v1/student", createStudentPortalRouter(options.verifyToken));
  app.use("/api/v1/uploads", createUploadsRouter(options.verifyToken));
  app.use("/api/v1/notifications", createNotificationsRouter(options.verifyToken));
  app.use("/api/v1", createPaymentsRouter(options.verifyToken));
  app.use("/api/v1", createOperationsRouter(options.verifyToken));
  app.use("/api/v1", createRecordingsRouter(options.verifyToken));
  app.use("/api/v1", createRbacRouter(options.verifyToken));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
