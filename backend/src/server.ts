import { createApp } from "./app";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { env } from "./config/env";
import { seedAcademicCatalog } from "./services/seedService";

async function bootstrap(): Promise<void> {
  await connectDatabase();
  const seeded = await seedAcademicCatalog();
  console.log(
    `[Vidya Sarthi] MongoDB connected. Academic catalog ready (${seeded.classes} classes, ${seeded.subjects} subjects).`
  );

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[Vidya Sarthi] Backend API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async () => {
    console.log("[Vidya Sarthi] Shutting down backend gracefully...");
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootstrap().catch((err) => {
  console.error("[Vidya Sarthi] Fatal startup failure:", err);
  process.exit(1);
});
