<div align="center">
  <img src="docs/logo.png" alt="AEROS Logo" width="112" />
  <h1>AEROS — Airport Enterprise Resource & Operations System</h1>
  <p>
    <strong>An Airport Operations Control Center (AOCC) Simulation Platform</strong>
  </p>
  <p>
    Unified flight telemetry, passenger flow, security screening, baggage handling, aircraft maintenance, retail analytics, and live PostgreSQL simulation in a high-contrast command interface.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 5" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Express-4-000000?style=flat-square&logo=express&logoColor=white" alt="Express 4" />
    <img src="https://img.shields.io/badge/PostgreSQL-Simulation-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" />
  </p>
</div>

---

![AEROS Operations Command Dashboard](docs/screenshots/dashboard.png)

## Overview

**AEROS (Airport Enterprise Resource & Operations System)** is a full-stack **Airport Operations Control Center (AOCC) simulation** built for monitoring, modeling, and testing live airport operations across terminal, airside, and commercial domains.

When connected to the Node.js + PostgreSQL backend (`server/`), AEROS runs a continuous simulation engine (`1x` to `120x` speed) that mutates flight schedules, gate assignments, passenger manifests, security queues, baggage handling, maintenance work orders, and retail transactions—streaming incremental updates to the browser over **Server-Sent Events (SSE)**. When the backend is unavailable, the frontend automatically falls back to local CSV datasets in `public/data/`.

---

## Screenshots

| Operations Command Dashboard | Flight Operations |
| :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Flights](docs/screenshots/flights.png) |

| Passenger Operations | Simulation & System Settings |
| :---: | :---: |
| ![Passengers](docs/screenshots/passengers.png) | ![Settings](docs/screenshots/settings.png) |

---

## Core Modules & Capabilities

- **Operations Command (`/dashboard`)** — Live KPI cards, operational alerts, multi-domain telemetry charts, and real-time sync status across flights, passengers, security, gates, baggage, maintenance, and retail.
- **Flight Operations (`/flights`)** — TanStack-powered searchable/sortable flight grid with status badges, delay tracking, terminal/route filters, column visibility toggles, favorite flight pinning, detail drawers, and CSV export.
- **Passenger Operations (`/passengers`)** — Passenger manifest registry with PNR search, cabin/group filtering, VIP & medical-assist tracking, linked baggage context, and CSV export.
- **Security & Gate Control (`/security`)** — Checkpoint throughput monitoring, queue escalation tracking, gate movement events, and CSV export.
- **Maintenance Operations (`/maintenance`)** — Aircraft engineering defect logs, open/critical work order tracking, and CSV export.
- **Retail Analytics (`/retail`)** — Concourse sales telemetry, category breakdowns, transaction logs, and daily revenue tracking.
- **Modules (`/modules`)** — Extensible shell view for system module management.
- **Simulation & System Settings (`/settings`)** — Start/pause the PostgreSQL simulation engine, tune simulation speed (`1x`, `10x`, `30x`, `60x`, `120x`), reset and re-seed the database, configure auto-refresh cadence and alert audio, and acknowledge live domain events.
- **Command Center UX** — Collapsible navigation sidebar, pinned page bookmarks, `Ctrl/Cmd + K` command palette, vim-style keyboard shortcuts (`?` to view), animated route transitions, and toast notifications.

---

## Architecture

### System Flow

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                         Frontend (React 19 + Vite)                       │
│  AppProviders ─▶ AirportDataBootstrap ─▶ EventSource (/api/simulation/stream)
│       │                  │                                               │
│       ▼                  ▼                                               │
│  TanStack Query     Zustand Stores (AirportData, SimulationSettings, UI) │
│       │                                                                  │
│       ├── Backend Online  ──▶ GET /api/airport-data + live SSE patches   │
│       └── Backend Offline ──▶ Fallback to public/data/*.csv (Papaparse)  │
└──────────────────────────────────┬───────────────────────────────────────┘
                                   │ Vite /api proxy → http://localhost:4000
                                   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                     Backend (Node.js + Express + tsx)                    │
│  REST & SSE Router (server/src/routes/api.ts)                            │
│       │                                                                  │
│       ├── Simulation Engine (tick loop, liveOps generator, EventBus)     │
│       └── PostgreSQL Pool + Auto-Migration & CSV Seed + Audit Log        │
└──────────────────────────────────────────────────────────────────────────┘
```

### Repository Structure

```text
airport-operations-control-center/
├── Dataset/                      # Source CSV datasets & data_dictionary.md
├── docs/
│   ├── logo.png                  # AEROS navbar & sidebar brand emblem
│   └── screenshots/              # UI captures (dashboard, flights, passengers, settings)
├── public/data/                  # Static CSV datasets served for offline fallback
├── server/                       # Express + PostgreSQL live simulation backend
│   ├── src/
│   │   ├── db/                   # Pool, schema.sql, auto-migrate, seed, baseline, validators
│   │   ├── routes/               # REST API + SSE stream + DB row mappers
│   │   ├── simulation/           # Simulation engine, liveOps generator, eventBus
│   │   └── index.ts              # Express server bootstrap
│   ├── .env.example              # Backend environment template
│   └── package.json
├── src/                          # React 19 + TypeScript frontend
│   ├── components/               # Layout (Navbar, Sidebar), providers, UI primitives
│   ├── constants/                # App metadata, navigation routes, CSV file paths
│   ├── hooks/                    # Domain data hooks, query bootstrap, keyboard shortcuts
│   ├── layouts/                  # AppLayout wrapper
│   ├── pages/                    # Dashboard, Flights, Passengers, Security, Maintenance, Retail, Modules, Settings
│   ├── services/                 # CSV loader, simulation API client, React Query client
│   ├── store/                    # Zustand stores (data, preferences, simulation, UI, toasts)
│   ├── types/                    # Domain models & navigation types
│   └── utils/                    # Classname helper & Web Audio notification tones
├── index.html
├── package.json
├── tailwind.config.cjs
├── tsconfig.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites

- **Node.js** `18+` (recommended `20+`)
- **npm** `9+`
- **PostgreSQL** `14+` *(optional — required only for live backend simulation; the frontend runs standalone via CSV fallback without it)*

### 1. Clone & Install Frontend Dependencies

```bash
git clone https://github.com/r00t-byte/AEROS.git
cd AEROS
npm install
```

### 2. Frontend-Only Quick Start (CSV Fallback Mode)

```bash
npm run dev
```

Open `http://localhost:5173`. If the backend on port `4000` is not running, AEROS automatically loads the static CSV files from `public/data/`.

### 3. Full-Stack Setup (Live PostgreSQL Simulation)

1. Configure backend environment variables:

```bash
cd server
cp .env.example .env
```

Edit `server/.env` if your PostgreSQL credentials differ:

```env
PORT=4000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/aeros
CORS_ORIGIN=http://localhost:5173
DATASET_DIR=../Dataset
SIMULATION_DEFAULT_SPEED=1
# SIMULATION_ANCHOR_DATE=2026-12-08
```

2. Install backend dependencies and start the server (auto-creates the `aeros` database, applies `schema.sql`, and seeds baseline data on startup):

```bash
npm install
npm run dev
```

Optional explicit DB commands inside `server/`:

```bash
npm run migrate   # Apply schema.sql and ensure target database exists
npm run seed      # Seed baseline operational dataset
```

3. In a second terminal from the project root, start the frontend:

```bash
npm run dev
```

Vite proxies `/api/*` requests to `http://localhost:4000`.

### Production Build

```bash
# Frontend type-check + Vite bundle (outputs to dist/)
npm run build
npm run preview

# Backend TypeScript build (outputs to server/dist/)
cd server
npm run build
npm start
```

---

## API Reference

All backend endpoints are mounted under `/api`:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Database connectivity check and current simulation state |
| `GET` | `/api/airport-data` | Full operational snapshot across all 8 domains |
| `GET` | `/api/flights` | Flights list ordered by scheduled departure |
| `GET` | `/api/passengers` | Passenger records |
| `GET` | `/api/baggage` | Baggage handling records |
| `GET` | `/api/gate` | Gate movement events |
| `GET` | `/api/security` | Security screening records |
| `GET` | `/api/maintenance` | Aircraft maintenance logs |
| `GET` | `/api/retail` | Retail transaction records |
| `GET` | `/api/staff` | Staff shift assignments |
| `GET` | `/api/audit` | CSV migration validation audit log |
| `GET` | `/api/simulation/status` | Simulation clock/speed/running state & recent domain events |
| `POST` | `/api/simulation/toggle` | Pause or resume the live simulation |
| `POST` | `/api/simulation/speed` | Update speed multiplier (`1`–`240`) |
| `POST` | `/api/simulation/reset` | Reset simulation state and baseline data |
| `GET` | `/api/simulation/stream` | SSE stream emitting `status`, `tick`, `domain_event`, and `heartbeat` |
| `POST` | `/api/events/:id/acknowledge` | Acknowledge a single domain event |
| `POST` | `/api/events/acknowledge-all` | Acknowledge all unread domain events |

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl / Cmd + K` | Open command palette |
| `G` then `D` | Go to Dashboard |
| `G` then `F` | Go to Flights |
| `G` then `P` | Go to Passengers |
| `G` then `S` | Go to Security |
| `G` then `M` | Go to Maintenance |
| `G` then `R` | Go to Retail |
| `G` then `O` | Go to Modules |
| `G` then `T` | Go to Settings |
| `/` | Toggle sidebar |
| `B` | Bookmark current page |
| `?` | Open keyboard shortcuts dialog |
| `Esc` | Close active dialog or overlay |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.6, Vite 5, Tailwind CSS 3 |
| **Routing & State** | React Router 7, Zustand 5, TanStack Query 5 |
| **Data & UI** | TanStack Table 8, Recharts 2, Framer Motion 11, Papaparse 5, Lucide React |
| **Backend** | Node.js, Express 4, TypeScript 5.7, Zod, dotenv, tsx |
| **Database & Streaming** | PostgreSQL (`pg`), Server-Sent Events (SSE) |

---

## License

MIT License.
