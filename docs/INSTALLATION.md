# Vidya Sarthi — Installation & Setup Guide

## Prerequisites

- Node.js `>= 20` and npm `>= 10`
- MongoDB Atlas cluster URI
- Firebase project with Email/Password Authentication enabled and a Service Account key
- Cloudinary account (for Phase 2+ profile photos, attendance selfies, and audio recordings)

## 1. Install Dependencies

```bash
npm install
```

## 2. Configure Environment Variables

1. Copy `.env.example` to `.env` at the repository root (and/or `backend/.env`), `apps/web/.env.local`, and `apps/mobile/.env`.
2. Populate:
   - `MONGODB_URI` (MongoDB Atlas connection string)
   - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (Backend only)
   - `NEXT_PUBLIC_FIREBASE_*` and `NEXT_PUBLIC_API_BASE_URL` (Web)
   - `EXPO_PUBLIC_FIREBASE_*` and `EXPO_PUBLIC_API_BASE_URL` (Mobile)

## 3. Build Shared Packages & Run Phase 1

```bash
npm run build:packages
npm run dev:backend
npm run dev:web
npm run dev:mobile
```

## 4. Run Verification Tests

```bash
npm run typecheck
npm test
```
