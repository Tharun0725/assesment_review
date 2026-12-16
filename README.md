# OpsPulse — Cloud Incident & Runbook Tracker

**OpsPulse** is a full-stack **MERN (MongoDB, Express.js, React.js, Node.js)** application designed for small engineering and DevOps teams to track production incidents, attach standardized recovery runbooks to cloud services, and maintain an auditable incident timeline from declaration to resolution.

---

## Problem Statement

During production outages, engineering teams often scatter updates across chat threads while keeping diagnostic runbooks in static documents that quickly go stale. Responders lose time figuring out:
- Which team owns an affected service and how critical it is (`tier-1` vs `tier-3`)
- Which diagnostic commands and expected healthy outcomes apply
- What status transitions, checklist steps, and mitigation actions have already occurred

**OpsPulse** centralizes service ownership, reusable recovery runbooks, incident triage workflows, and Mean Time to Resolve (MTTR) metrics in one lightweight operational hub.

---

## Features & Functionality

### 1. Operations Dashboard & Analytics
- Live **KPI summary cards**: Active Incidents, Critical (`SEV1`/`SEV2`) count, Impacted Services (`degraded`/`outage`), and Mean Time to Resolve (MTTR in minutes).
- **Server-side search, filtering, and pagination**: Filter incidents by status (`open`, `investigating`, `mitigated`, `resolved`), severity (`SEV1`–`SEV4`), affected service, or search across incident keys (`INC-1001`), titles, and assignees.
- Live **API & MongoDB health indicator** backed by `/api/health`.

### 2. Incident Triage, Runbook Checklists & Timeline
- **Declare Incident workflow**: Links an incident to a registered service, generates an atomic sequential `INC-<number>` key via a MongoDB counter collection, and snapshots the service's runbook steps into an interactive per-incident checklist.
- **Interactive Runbook Execution**: Responders check off diagnostic steps (displaying the CLI command and expected outcome) and automatically record audit entries in the incident timeline.
- **Status Lifecycle & Postmortem Notes**: Transition incidents (`open` -> `investigating` -> `mitigated` -> `resolved`), automatically track `resolvedAt` timestamps for MTTR calculation, update assignees/severities, and record root-cause notes.

### 3. Services & Runbooks Catalog
- Register, edit, and delete cloud services with owner team, criticality tier, environment (`production`, `staging`, `development`), health status (`healthy`, `degraded`, `outage`), repository link, and reusable runbook steps.
- **Referential Integrity Guard**: Prevents deleting a service while incidents still reference it (`409 Conflict`).

### 4. Validation & Error Handling
- Request payload validation with **Zod** (`400 Bad Request` with structured field errors).
- Centralized Express error middleware translating Mongoose `ValidationError`, `CastError`, duplicate key (`11000` -> `409 Conflict`), malformed JSON, and unmatched routes (`404 Not Found`) into consistent JSON responses.

---

## Technologies Used

- **MongoDB & Mongoose 8**: Document storage, schema validation, indexing, aggregation pipelines, and atomic sequence counters (`Counter`).
- **Node.js & Express.js 4**: RESTful API, layered MVC structure, `helmet`, `cors`, `morgan`, `dotenv`, and `zod` validation.
- **React.js 18 & Vite 6**: Component-based SPA, custom hooks/effects, accessible modals, and `lucide-react` icons.
- **Testing**: `node:test` + `supertest` + `mongodb-memory-server` (backend integration tests), `vitest` + `@testing-library/react` + `jsdom` (frontend component tests).
- **Containerization (optional)**: `docker-compose.yml` for local MongoDB 7.

---

## Application Architecture

```text
+---------------------------+         HTTP / JSON (/api/*)        +-------------------------------+
|   React + Vite Frontend   |  ---------------------------------> |   Express.js REST API         |
|   (client/src)            |                                     |   (server/src)                |
|                           |  <--------------------------------- |                               |
| - KpiBar                  |         JSON { success, data }      | - Routes -> Validators (Zod)  |
| - IncidentList & Filters  |                                     | - Controllers -> Services     |
| - IncidentDetailPanel     |                                     | - Centralized Error Handler   |
| - ServicesView & Modals   |                                     +---------------+---------------+
+---------------------------+                                                     |
                                                                                  | Mongoose ODM
                                                                                  v
                                                                  +-------------------------------+
                                                                  |   MongoDB                     |
                                                                  |   - services                  |
                                                                  |   - incidents                 |
                                                                  |   - counters                  |
                                                                  +-------------------------------+
```

### Project Structure

```text
opspulse-mern/
├── package.json                  # Root orchestration scripts (dev, build, test, seed)
├── docker-compose.yml            # Local MongoDB 7 service definition
├── server/
│   ├── .env.example              # Environment configuration template
│   ├── src/
│   │   ├── app.js                # Express app setup & middleware wiring
│   │   ├── server.js             # Entrypoint, DB connection, graceful shutdown
│   │   ├── config/               # Env parsing & MongoDB connection manager
│   │   ├── models/               # Mongoose schemas (Service, Incident, Counter)
│   │   ├── validators/           # Zod request schemas
│   │   ├── middleware/           # Request validation & centralized error handler
│   │   ├── controllers/          # Health, Service, and Incident business logic
│   │   ├── routes/               # REST API route definitions
│   │   ├── seed/                 # Sample services & incidents seeder
│   │   └── utils/                # AppError & asyncHandler helpers
│   └── tests/
│       └── api.test.js           # API + MongoDB integration test suite
└── client/
    ├── vite.config.js            # Vite dev proxy (/api -> :5000) & Vitest config
    └── src/
        ├── api/client.js         # Typed fetch wrapper & ApiError handling
        ├── components/           # KpiBar, IncidentList, DetailPanel, Modals, ServicesView
        ├── styles/app.css        # Responsive dark-slate DevOps UI theme
        ├── utils/formatters.js   # Severity/status metadata & date helpers
        └── tests/App.test.jsx    # React UI & form validation tests
```

### Key API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | API uptime and MongoDB connection state |
| `GET` | `/api/services` | List services with open incident counts and filters |
| `POST` | `/api/services` | Register a new service with runbook steps |
| `PATCH` | `/api/services/:id` | Update service metadata, health status, or runbook steps |
| `DELETE` | `/api/services/:id` | Delete service (blocked with `409` if incidents exist) |
| `GET` | `/api/incidents/stats` | Aggregated KPIs (active, critical, MTTR, service health) |
| `GET` | `/api/incidents` | Paginated, filterable incident list |
| `POST` | `/api/incidents` | Declare incident with auto `INC-xxxx` key & runbook snapshot |
| `GET` | `/api/incidents/:id` | Full incident details, checklist, and timeline |
| `PATCH` | `/api/incidents/:id` | Update status, severity, assignee, or root cause |
| `POST` | `/api/incidents/:id/timeline` | Append an investigation note to the timeline |
| `PATCH` | `/api/incidents/:id/checklist/:itemId` | Toggle completion of a runbook step |
| `DELETE` | `/api/incidents/:id` | Delete an incident |

---

## Setup & Installation Instructions

### Prerequisites
- **Node.js** >= 20 (tested on v24.14.1) and **npm** >= 10
- **MongoDB**: Local MongoDB (`mongodb://127.0.0.1:27017`), MongoDB Atlas URI, or Docker

### 1. Install Dependencies
```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Configure Environment Variables
```bash
cp server/.env.example server/.env
```
Edit `server/.env` if using MongoDB Atlas or a custom port:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/opspulse
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
USE_IN_MEMORY_DB=false
```
> **Tip (Quick Local Demo without external MongoDB):** Set `USE_IN_MEMORY_DB=true` in `server/.env` to start with an ephemeral in-memory MongoDB server automatically seeded with sample services and incidents.

### 3. Start MongoDB (if using Docker) & Seed Sample Data
```bash
docker compose up -d
npm run seed
```

---

## Running & Testing the Application

### Run Development Servers (API + React UI)
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`

### Run Automated Tests
```bash
# Run both backend integration tests and frontend component tests
npm test

# Or run individually:
npm run test:server
npm run test:client
```

### Build Frontend for Production
```bash
npm run build
```

---

## Known Limitations

- **Single-workspace / No Authentication**: Designed as a focused internal team tool without multi-tenant RBAC or OAuth login; timeline `author` and `assignee` are free-text fields.
- **Polling / Manual Refresh**: Updates reflect immediately on user actions and manual refresh rather than WebSocket push streaming.
- **In-Memory Dev Mode Persistence**: When `USE_IN_MEMORY_DB=true`, data resets on server restart; use a local MongoDB instance, Docker volume, or MongoDB Atlas for persistent storage.

---

## Screenshots & Demonstration

> **[Add before submission]** Run `npm run dev`, open `http://localhost:5173`, and capture screenshots of:
> 1. Operations Dashboard (KPI cards, incident queue, and Incident Command detail panel)
> 2. Declare Incident Modal & Runbook Checklist execution
> 3. Services & Runbooks Catalog view
>
> Save images under `docs/screenshots/` and embed them here.

---

## AI Development Experience (Code0)

> **[REQUIRED BEFORE SUBMISSION]** Open this repository in VS Code with the [Code0 Extension (`frigga.code0`)](https://marketplace.visualstudio.com/items?itemName=frigga.code0), perform **3–5 genuine development/review/testing tasks** using Code0, independently verify each change, and replace the notes below with your actual experience:

1. **Task 1 — Codebase & Schema Review (`server/src/models/`)**
   - *How Code0 helped:* `<Document what you asked Code0 to inspect or explain across Service.js, Incident.js, and Counter.js>`
   - *What I independently verified:* `<Explain how you verified indexes, references, and atomic counter behavior>`
   - *Outcome:* `<Final result>`

2. **Task 2 — API Validation & Edge-Case Debugging (`server/src/controllers/`)**
   - *How Code0 helped:* `<Document how Code0 helped review Zod validation or error responses>`
   - *What I independently verified:* `<Explain the API requests / tests you ran to confirm status codes>`
   - *Outcome:* `<Final result>`

3. **Task 3 — React Component Enhancement / Refactoring (`client/src/components/`)**
   - *How Code0 helped:* `<Document a UI improvement, accessibility fix, or refactor done with Code0>`
   - *What I independently verified:* `<Explain manual browser testing and Vitest component checks>`
   - *Outcome:* `<Final result>`

4. **Task 4 — Test Coverage Expansion (`server/tests/` or `client/src/tests/`)**
   - *How Code0 helped:* `<Document additional test cases drafted/debugged using Code0>`
   - *What I independently verified:* `<Explain running npm test and inspecting assertions>`
   - *Outcome:* `<Final result>`
