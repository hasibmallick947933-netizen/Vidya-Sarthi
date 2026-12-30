# Vidya Sarthi — System Architecture

## 1. Monorepo Layout

```text
/apps
  /mobile         React Native + Expo (Android & iOS)
  /web            Next.js App Router web application
/packages
  /config         Centralized Design Tokens (Oxblood #5A010E, Oat #F2E6D4, Sun #F5C542, Fraunces)
  /shared         Shared TypeScript types, academic constants, RBAC matrix, Zod validation
  /ui             Platform-separated UI primitives (@vidya-sarthi/ui/web & @vidya-sarthi/ui/native)
/backend          Express + TypeScript + Mongoose + Firebase Admin API server
/docs             Architecture, Database, API, Installation, Deployment & Phase Testing docs
```

## 2. Design System (60 / 30 / 10 + Fraunces)

All visual tokens live in [tokens.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/packages/config/src/tokens.ts) and [css-variables.ts](file:///Users/hasibmallick/DemoC/Vidya%20Sarthi/packages/config/src/css-variables.ts):

- **60% Main**: Oxblood (`#5A010E`)
- **30% Second**: Oat (`#F2E6D4`)
- **10% Loud Accent**: Sun (`#F5C542`)
- **Typography**: `Fraunces` (Google Fonts), loaded via `next/font/google` on Web and `@expo-google-fonts/fraunces` on Android/iOS.

## 3. Authentication & Identity Lookup Flow

1. User enters their **Teacher ID** (`TCH0001`), **Student ID** (`STD0001`), **Admin ID** (`ADM0001`), or **Email** on Web or Mobile.
2. Client calls `POST /api/v1/auth/resolve-identifier` (rate-limited).
3. Backend resolves the unique ID in MongoDB `users` (checking `status === "ACTIVE"`), returning the mapped Firebase email and `mustChangePassword` flag.
4. Client signs in directly with Firebase Authentication (`signInWithEmailAndPassword`). No passwords are stored in MongoDB.
5. Client attaches the Firebase ID token (`Authorization: Bearer <idToken>`) to `GET /api/v1/auth/me`.
6. Backend verifies the token via Firebase Admin SDK (`verifyIdToken(token, true)`), checks account status, enforces `mustChangePassword` gating, hydrates permissions, and records an immutable entry in `audit_logs`.

## 4. Role-Based Access Control (RBAC)

- **ADMIN**: Full platform control (teacher creation/approval/suspension, student enrolment approval, assignments, subjects/classes, attendance review/correction, fees, analytics, complaints, account management).
- **TEACHER**: Self-profile editing, assigned student viewing, submitting student enrolment requests (approval remains Admin-only), starting/ending GPS + selfie tuition sessions, consent-gated audio recording.
- **STUDENT / PARENT**: Self-scoped viewing of assigned teacher, schedule, attendance, fees, permitted recordings, teacher discovery, and support complaints.
