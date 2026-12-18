# KetabShare Web

Persian RTL web client (React + TypeScript + Vite) for the existing NestJS API.

## Run locally

1. Start the backend and PostgreSQL as described in the repository documentation.
2. Copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`.
3. From this directory run:

```bash
npm install
npm run dev
```

Open the Vite URL (normally http://localhost:5173).

## Current scope

- Username/password sign-in using `POST /api/v1/auth/login`.
- Mandatory first-login password change using `POST /api/v1/auth/change-password`.
- Authenticated session is kept in component memory only; refresh/recovery and role-based administration are not yet implemented.
- Account creation is intentionally not exposed in the browser. The current backend provisioning endpoint uses a server-side shared key and must not be called directly from a public client. A protected administrator role and audited account-management API are required first.

The backend must allow the web origin in `CORS_ORIGINS`.
