# StartupOps

Production-oriented SaaS starter for startup operations:

- Jira-lite task management
- Notion-lite documentation shell
- Slack-lite activity feed

## Tech Stack

- Frontend: Vite, React 19, React Router, Tailwind CSS, Zustand, TanStack Query, dnd-kit, Socket.io client
- Backend: Node.js, Express, PostgreSQL, Prisma, JWT auth, Socket.io, Bcrypt, Zod
- Infra: Docker, Docker Compose, Nginx, GitHub Actions CI

## Quick Start (Local)

1. Copy env:
   - `cp .env.example backend/.env`
   - `cp .env.example frontend/.env`
2. Start database:
   - `docker compose up -d postgres`
   - Postgres is exposed on host port `5437` (container `5432`)
3. Backend:
   - `cd backend`
   - `npm install`
   - `npx prisma generate`
   - `npx prisma migrate deploy`
   - `npm run seed`
   - `npm run dev`
4. Frontend:
   - `cd frontend`
   - `npm install`
   - `npm run dev`

## Quick Start (Docker Full Stack)

- `docker compose up --build`
- App: `http://localhost:5173`
- API: `http://localhost:4000/api/health`
- Nginx gateway: `http://localhost`

## Seed User

- Email: `owner@startupops.dev`
- Password: `password123`

## Security Features

- JWT access + refresh token flow
- Refresh token in HttpOnly cookie
- Password hashing with bcrypt
- Zod request validation
- Helmet security headers
- CORS allowlist
- Rate limiting
- Workspace-level access control via `x-workspace-id`

## API Routes

- `/api/auth/*`
- `/api/workspaces/*`
- `/api/tasks/*`
- `/api/comments/*`
- `/api/activity`

Detailed endpoints: [`docs/API.md`](docs/API.md)

## Workspace Isolation

All task/comment/activity endpoints require:

- valid bearer token
- `x-workspace-id` header
- active membership in that workspace

## Deliverables Included

1. Complete source code
2. Docker configuration (`docker-compose.yml`, app Dockerfiles)
3. Prisma migration files
4. Seed data script
5. This README
6. API docs (`docs/API.md`)
7. Environment variable template (`.env.example`)
8. Deployment instructions (below)

## Deployment Instructions

### Option A: Docker Compose VM

1. Provision VM with Docker + Compose.
2. Set production secrets in environment.
3. Run `docker compose up -d --build`.
4. Place reverse proxy / TLS in front of `nginx` service.
5. Run `npx prisma migrate deploy` in backend container on release.

### Option B: Split Services

- Frontend: build static assets and serve with CDN/Nginx
- Backend: containerized Express service
- DB: managed PostgreSQL
- Run Prisma migration on deploy job
- Configure `CORS_ORIGIN`, JWT secrets, and DB URL via secret manager

## Useful Scripts

Backend:

- `npm run dev`
- `npm run prisma:generate`
- `npm run prisma:deploy`
- `npm run seed`

Frontend:

- `npm run dev`
- `npm run build`

## Additional Documentation

- API: [`docs/API.md`](docs/API.md)
- ER diagram: [`docs/ERD.md`](docs/ERD.md)
- Folder map: [`docs/FOLDER_STRUCTURE.md`](docs/FOLDER_STRUCTURE.md)
