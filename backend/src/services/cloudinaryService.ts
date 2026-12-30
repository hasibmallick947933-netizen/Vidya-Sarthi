import crypto from "node:crypto";
import { env } from "../config/env";
import { AppError } from "../middleware/errorHandler";

export interface CloudinarySignaturePayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
}

export function createCloudinaryUploadSignature(
  folder: "profiles" | "attendance" | "recordings"
): CloudinarySignaturePayload {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError(
      503,
      "CLOUDINARY_NOT_CONFIGURED",
      "Cloudinary credentials are not configured on the backend."
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const fullFolder = `vidya-sarthi/${folder}`;

  // Cloudinary SHA-1 signature over alphabetically sorted params
  const paramsToSign = `folder=${fullFolder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
  const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp,
    folder: fullFolder,
    signature,
  };
}

export async function destroyCloudinaryAsset(
  publicId: string,
  resourceType: "image" | "video" | "raw" = "video"
): Promise<{ destroyed: boolean }> {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return { destroyed: false };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
  const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

  const body = new URLSearchParams({
    public_id: publicId,
    api_key: env.CLOUDINARY_API_KEY,
    timestamp: String(timestamp),
    signature,
  });

  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/destroy`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );
    return { destroyed: res.ok };
  } catch {
    return { destroyed: false };
  }
}
