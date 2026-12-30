# Vidya Sarthi — Deployment Guide

## 1. Backend (`@vidya-sarthi/backend` on Render)
- Blueprint included in [render.yaml](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/render.yaml).
- **Root Directory**: `.` (repository root)
- **Build Command**: `npm ci --include=dev && npm run build:packages && npm run build:backend`
- **Start Command**: `npm run start --workspace=@vidya-sarthi/backend`
- **Health Check Path**: `/api/v1/health`
- **Required Render Environment Variables**:
  - `NODE_ENV=production`
  - `MONGODB_URI`, `MONGODB_DB_NAME=vidya_sarthi`
  - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app,http://localhost:3000`
  - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - `GEOFENCE_MAX_RADIUS_METERS=250`

## 2. Web App (`@vidya-sarthi/web` on Vercel)
- Monorepo build config included in [vercel.json](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/apps/web/vercel.json).
- **Root Directory**: `apps/web`
- **Install Command**: `cd ../.. && npm ci --include=dev`
- **Build Command**: `cd ../.. && npm run build:packages && npm run build:web`
- **Required Vercel Environment Variables**:
  - `NEXT_PUBLIC_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1`
  - `NEXT_PUBLIC_FIREBASE_API_KEY`
  - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
  - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
  - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
  - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
  - `NEXT_PUBLIC_FIREBASE_APP_ID`
  - `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`
- After Vercel deploys, add your Vercel domain (`https://...vercel.app`) to:
  1. Render's `CORS_ORIGINS` environment variable.
  2. **Firebase Console → Authentication → Settings → Authorized domains**.

## 3. Mobile (`@vidya-sarthi/mobile` — Android & iOS)
- Build profiles are defined in [eas.json](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/apps/mobile/eas.json).
- Android APK preview: `cd apps/mobile && eas build -p android --profile preview`
- Android Play Store AAB: `cd apps/mobile && eas build -p android --profile production`
- iOS App Store / TestFlight: `cd apps/mobile && eas build -p ios --profile production`
