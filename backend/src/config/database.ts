import mongoose from "mongoose";
import { env } from "./env";

export async function connectDatabase(uriOverride?: string): Promise<typeof mongoose> {
  const uri = uriOverride ?? env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not configured. Provide a MongoDB Atlas connection string in .env."
    );
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  mongoose.set("strictQuery", true);

  return mongoose.connect(uri, {
    dbName: env.MONGODB_DB_NAME,
    autoIndex: env.NODE_ENV !== "production",
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
