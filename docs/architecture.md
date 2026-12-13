# Architecture

## Overview
Flutter mobile app → NestJS REST API → PostgreSQL (Prisma ORM)

Supporting services:
- Redis — caching and background queues; no SMS/OTP login dependency.
- S3-compatible object storage (MinIO locally) — book covers and verification documents.

## Backend modules
- **auth** — username/password sign-in, access and refresh tokens, and password changes.
- **users** — user profile, location, and account status.
- **books** — canonical book records (ISBN, title, author, publisher).
- **listings** — a user's copy of a book offered as gift, loan, or sale.
- **requests** — requests against listings and their lifecycle.
- **loans** — accepted lending agreements and due/return dates.
- **verification** — optional phone and identity verification, separate from login.
- **database** — shared Prisma client and PostgreSQL access.

## Authentication for the current test phase
- Login uses a manually assigned **username and password**.
- SMS, OTP, and phone-number-based login are not part of the current test flow.
- Passwords are stored as bcrypt hashes, never as plain text.
- The initial password can be changed through the authenticated password-change endpoint.
- Access and refresh JWTs are used for API sessions.
- A protected account-provisioning endpoint is available for controlled test-account creation; its key must be configured outside source control.
- Phone number is optional profile/verification data and is not the login identifier.

## Initial data model
- `User` — unique username, password hash, optional phone, profile, location, and account status.
- `Book` — catalog record with optional ISBN and category.
- `Category` — hierarchical book categories.
- `Listing` — a user's offer for a book (gift, lend, or sale).
- `ListingRequest` — a user's request for a listing.
- `Loan` — lending record created from an accepted request.
- `Verification` — optional phone/identity verification status and provider metadata.

The initial PostgreSQL migration is stored in
`backend/prisma/migrations/20261214000000_init`.

## Local database workflow
1. Start PostgreSQL using `docker compose up -d postgres` from the repository root.
2. Copy `backend/.env.example` to `backend/.env` and adjust `DATABASE_URL` if needed.
3. From `backend/`, run `npm install`.
4. Apply committed migrations with `npm run db:migrate:deploy`.
5. Start the API with `npm run start:dev`.

For a new schema change during development, update `backend/prisma/schema.prisma`
and create a migration with `npm run db:migrate:dev -- --name <migration-name>`.
Commit both the schema and generated migration directory.
