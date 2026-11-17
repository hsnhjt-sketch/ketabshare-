# Architecture

## Overview

Mobile (Flutter) → REST API (NestJS) → PostgreSQL
                                   ↘ Redis (OTP, cache, queue)
                                   ↘ S3 (book covers, ID docs)

## Modules

- **auth** — OTP request/verify, JWT issue, refresh
- **users** — profile, province/city, trust flags
- **books** — canonical book entity (title/author/isbn)
- **listings** — user's copy of a book + offer type
- **requests** — request lifecycle for gift/lend/sell
- **verification** — Shahkar + document upload

## Data Model (summary)

User 1—N Listing
Book 1—N Listing
Listing 1—N Request
Request 1—1 Loan (if lend accepted)
User 1—N Verification
