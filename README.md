# TaskFlow — Smart Task Management Application

TaskFlow is a full-stack, responsive white-theme task management application built with React, TypeScript, Tailwind CSS, Node.js (Express), Drizzle ORM, and PostgreSQL.

## Platform Architecture Note

Inside Google AI Studio, managed relational persistence and authentication are provisioned with **Cloud SQL for PostgreSQL** and **Firebase Authentication** (Google Sign-In plus email/password client flows). Every API request verifies the caller's Firebase ID token on the server with `firebase-admin`, and every database query enforces strict per-user `user_id` ownership in PostgreSQL.

A complete standalone **Supabase PostgreSQL schema with Row Level Security (RLS)** is included in [`supabase/schema.sql`](./supabase/schema.sql) for teams migrating or deploying directly on Supabase.

## Key Features

- **Authentication**:
  - Continue with Google (configured out of the box via Firebase Auth).
  - Registration and login forms with email/password validation (requires enabling the Email/Password sign-in provider in Firebase Console).
  - Persistent sessions across browser refreshes and secure logout.
  - Protected dashboard routing that redirects unauthenticated users to `/login`.
- **Dashboard & Analytics**:
  - Live statistics cards backed directly by PostgreSQL aggregates (`Total Tasks`, `Pending`, `In Progress`, `Completed`).
  - Completion progress bar and `Due Soon` (next 7 days) workspace view.
  - Responsive white-theme layout for desktop, tablet, and mobile.
- **Complete Task CRUD**:
  - Create tasks with title, description, priority (`Low`, `Medium`, `High`), status (`Pending`, `In Progress`, `Completed`), and due date.
  - Edit existing tasks via an accessible modal dialog.
  - Change task status inline with immediate PostgreSQL persistence.
  - Delete tasks with an explicit confirmation dialog.
  - Live search by title or description, status filter tabs, priority filter, and sorting (`Newest first`, `Due soonest`, `Highest priority`, `Recently updated`).
- **Account Management**:
  - Update your display name (persisted in the `users` table).

## Project Structure

```text
server.ts                     # Express API server & Vite/static asset host
src/
  App.tsx                     # Root auth gate, client routing, and toast notifications
  index.css                   # Tailwind CSS v4 configuration & base typography
  lib/
    api.ts                    # Typed authenticated API client
    date.ts                   # Date & deadline formatting helpers
    firebase.ts               # Firebase Auth client configuration
    firebase-admin.ts         # Firebase Admin token verifier
  middleware/
    auth.ts                   # Express Bearer token verification middleware
  db/
    schema.ts                 # Drizzle ORM PostgreSQL schema (users, tasks)
    index.ts                  # Lazy pg.Pool connection via SQL_* env vars
    drizzle.config.ts         # Drizzle Kit configuration
    repository.ts             # Parameterized, user-scoped DB queries
  shared/
    validation.ts             # Shared Zod schemas and TypeScript DTOs
  components/
    AuthView.tsx              # Login & registration pages
    Dashboard.tsx             # Main dashboard, stats, filters, and task table
    TaskModal.tsx             # Create / edit task modal
    ConfirmDeleteModal.tsx    # Delete confirmation dialog
    AccountModal.tsx          # Profile editor & logout modal
    Logo.tsx                  # TaskFlow brand mark
    Toast.tsx                 # Accessible toast notifications
supabase/
  schema.sql                  # Standalone Supabase PostgreSQL schema & RLS policies
```

## Database Schema

### `users`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | Primary key, default `gen_random_uuid()` |
| `uid` | `text` | Unique, not null (Firebase Auth UID) |
| `full_name` | `text` | Not null |
| `email` | `text` | Not null (indexed) |
| `created_at` | `timestamptz` | Not null, default `now()` |

### `tasks`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `uuid` | Primary key, default `gen_random_uuid()` |
| `user_id` | `uuid` | Not null, FK → `users(id)` ON DELETE CASCADE |
| `title` | `text` | Not null, trimmed length > 0 |
| `description` | `text` | Not null, default `''` |
| `priority` | `text` | `CHECK (priority IN ('low', 'medium', 'high'))` |
| `status` | `text` | `CHECK (status IN ('pending', 'in_progress', 'completed'))` |
| `due_date` | `text` | Nullable (`YYYY-MM-DD`) |
| `created_at` | `timestamptz` | Not null, default `now()` |
| `updated_at` | `timestamptz` | Not null, default `now()` |

## API Endpoints

All `/api/*` endpoints except `/api/health` require `Authorization: Bearer <Firebase ID Token>`.

- `GET /api/health` — Lightweight server health check.
- `POST /api/auth/sync` — Synchronizes authenticated user profile into `users`.
- `GET /api/me` — Returns current user's profile.
- `PATCH /api/me` — Updates current user's `fullName`.
- `GET /api/tasks` — Lists caller's tasks and real database statistics. Supports `search`, `status`, `priority`, `dueSoon`, `sort`.
- `GET /api/tasks/:id` — Returns a single task owned by the caller.
- `POST /api/tasks` — Creates a task owned by the caller.
- `PATCH /api/tasks/:id` — Updates a task owned by the caller.
- `DELETE /api/tasks/:id` — Deletes a task owned by the caller.

## Security Safeguards

- Server-side cryptographic verification of every Firebase ID token before accessing any database route.
- Strict ownership checks (`WHERE id = :id AND user_id = :currentUserId`) on all reads, updates, and deletions.
- Parameterized Drizzle ORM queries (no raw SQL concatenation).
- Input validation via Zod on both client and server, including UUID parameter validation and date calendar checks.
- Two-layer sanitized error handling so internal database details never leak to API responses.
- Private secrets excluded via `.gitignore`; placeholders documented in `.env.example`.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and populate the PostgreSQL connection variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, and for schema pushes `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`).
3. Ensure `firebase-applet-config.json` points to your Firebase project.
4. Push the schema:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts --force
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```
6. Build and run for production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Deploying to Supabase (Optional)

If you prefer hosting on Supabase instead of Google Cloud SQL:
1. Open your Supabase project's **SQL Editor**.
2. Execute [`supabase/schema.sql`](./supabase/schema.sql) to create `users`, `tasks`, constraints, indexes, triggers, and forced RLS policies.
3. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and server-only `SUPABASE_SERVICE_ROLE_KEY` in your hosting environment.

## Deploying to Vercel

This repository is ready to deploy on **Vercel** using Vite for the static frontend (`dist/`) and a Vercel Function (`api/index.ts`) wrapping the shared Express API (`src/app.ts`).

### 1. Required Vercel Environment Variables
Add these in **Vercel Project Settings → Environment Variables** (no `DATABASE_URL` string required; discrete parameters only):

| Variable | Required | Notes |
| --- | --- | --- |
| `SQL_HOST` | Yes | Public TCP host/IP of your PostgreSQL server (Unix sockets like `/app/cloudsql/...` are not reachable from Vercel) |
| `SQL_PORT` | No | Defaults to `5432` (set to your pooler port if different, e.g., `6543`) |
| `SQL_SSL` | Yes (TCP) | Set to `true` or `require` for TLS-verified connections |
| `SQL_USER` | Yes | PostgreSQL data user |
| `SQL_PASSWORD` | Yes | PostgreSQL user password |
| `SQL_DB_NAME` | Yes | Database name containing `users` and `tasks` |
| `FIREBASE_PROJECT_ID` | Optional | Overrides `projectId` from `firebase-applet-config.json` for server-side token verification |
| `VITE_FIREBASE_*` | Optional | Overrides public client web config from `firebase-applet-config.json` |

### 2. External Database Networking
- AI Studio's managed Cloud SQL host uses a local Unix domain socket (`/app/cloudsql/...`) that **cannot** be reached directly from Vercel Serverless Functions.
- Before deploying, enable a publicly reachable TLS TCP endpoint on your PostgreSQL database (for Cloud SQL: enable Public IP + SSL + authorized networks or connect via a managed pooler/proxy; alternatively point `SQL_*` to any external TLS-enabled PostgreSQL database loaded with the same schema).
- Serverless pooling automatically caps `pg.Pool` to `max: 3`, `idleTimeoutMillis: 10000`, and `allowExitOnIdle: true` when `VERCEL` is detected.

### 3. Firebase Authorized Domains
Add your Vercel production domain (e.g., `your-app.vercel.app`) and custom domain under **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In popups succeed.

### 4. Deploy
1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the repository in Vercel (`vercel.json` configures `framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, and ordered `/api/*` → `/api/index` and SPA → `/index.html` rewrites).
3. Add the environment variables above and deploy.

## Manual Verification Checklist

1. Register or sign in via Google (or Email/Password once enabled in Firebase Console).
2. Create a task and confirm it appears in the list and updates the statistics cards.
3. Edit the task title, description, priority, and due date and verify persistence.
4. Change status inline (`Pending` → `In Progress` → `Completed`) and verify counts update.
5. Delete a task by holding the delete button for 3 seconds and confirm removal.
6. Log out and confirm navigating to `/dashboard` redirects to `/login`.
7. Sign in with a second account and verify neither account can view, edit, or delete the other's tasks.
8. Refresh the browser directly on `/dashboard`, `/login`, and `/register` to confirm SPA fallback routing and session persistence.
