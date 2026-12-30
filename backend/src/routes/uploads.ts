import { Router } from "express";
import { cloudinarySignatureSchema } from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { createCloudinaryUploadSignature } from "../services/cloudinaryService";

export function createUploadsRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.post(
    "/cloudinary-signature",
    requireAuth,
    validateBody(cloudinarySignatureSchema),
    (req, res, next) => {
      try {
        const signature = createCloudinaryUploadSignature(req.body.folder);
        res.json({ success: true, data: signature });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
