# KetabShare Web

Persian RTL web client (React + TypeScript + Vite) for the NestJS API.

## Run locally

1. Start PostgreSQL and the backend as described in the repository documentation.
2. Copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`.
3. From this directory run:

```bash
npm install
npm run dev
```

Open the Vite URL (normally http://localhost:5173).

## First administrator setup

Account creation is restricted to authenticated administrators. Do not put bootstrap credentials in the web application's environment or source code.

1. Configure the backend environment, including database and JWT secrets.
2. Apply database migrations from the backend directory:

```bash
npx prisma migrate deploy
```

3. Set `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters), and optionally `BOOTSTRAP_ADMIN_DISPLAY_NAME` in the backend environment.
4. Run the one-time bootstrap command on the backend host:

```bash
npm run admin:bootstrap
```

The command refuses to create another administrator if an admin account already exists. Remove the bootstrap credentials from the host environment after successful setup. The first admin must change the initial password after signing in.

## Current scope

- Username/password sign-in using `POST /api/v1/auth/login`.
- Mandatory first-login password change using `POST /api/v1/auth/change-password`.
- Administrator-only account creation using `POST /api/v1/auth/provision`.
- Administrator-only latest-user list using `GET /api/v1/auth/admin/users`.
- New member accounts are created with the MEMBER role and must change their initial password.
- Account creation is recorded in the audit log.
- The access token is kept in component memory only; reloading the page signs the user out.

The backend must allow the web origin in `CORS_ORIGINS`. The app is source code only; no public hosting or production deployment is configured yet.
