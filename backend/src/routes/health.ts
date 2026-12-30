import { Router } from "express";
import { isDatabaseConnected } from "../config/database";
import { isFirebaseConfigured } from "../config/firebase";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const dbConnected = isDatabaseConnected();
  const statusCode = dbConnected ? 200 : 503;

  res.status(statusCode).json({
    success: dbConnected,
    data: {
      service: "vidya-sarthi-backend",
      status: dbConnected ? "READY" : "DEGRADED",
      database: dbConnected ? "CONNECTED" : "DISCONNECTED",
      firebaseAdminConfigured: isFirebaseConfigured(),
      timestamp: new Date().toISOString(),
    },
  });
});
