# BriefLoop — Team Rasmalai (We Code Coders)

**From a vague client message to a clear brief, and from the brief to live, visible delivery.**

Built by **Team Rasmalai** (Ronak Samal, Krishna Kumar, Arth Rana) — KR Mangalam University.

---

## Repository Structure

```text
CodeAstra/
├── client/   # React + Vite + TypeScript + Three.js + Dexie frontend
└── server/   # Express + Prisma + TypeScript backend API
```

---

## Key Features

- **Two-Sided Marketplace & Role Switching:** Separate **Builder Workspace** (`/app`) and **Client Workspace** (`/client`), plus dual-role switching on a single account without duplicate accounts.
- **Fair Builder Discovery & Profiles:** Public Builder (`/builders/:builderId`) and Client (`/clients/:clientId`) profiles, skill/category/experience/availability/budget/rating filters, Saved Builders comparison matrix, and structured Project Requests that convert to active projects upon acceptance.
- **Elo-Inspired Build Rating Engine (`1000 BR` start):** Dynamic rating driven by **Deadline Performance (50%)**, **Daily Client Updates (30%)**, and **Project Weight (20% impact multiplier)** (`Light`, `Medium`, `Heavy`, `Critical`) with transparent per-transaction calculation breakdowns.
- **5-Tab Collaboration Workbench:** Overview, Brief (EN/HI/Hinglish extraction + freeze), Chat, Daily Updates, and Live Preview.

---

## Frontend (`client/`)

```powershell
cd client
npm install
npm run dev
```

Run frontend unit & E2E tests (Vitest + fake-indexeddb + 20-fixture EN/HI/Hinglish benchmark):
```powershell
cd client
npm test
```

Typecheck and production build:
```powershell
cd client
npm run build
```

> **Note for Windows Application Control:** `client/package.json` includes an `overrides` entry mapping `rollup` to `@rollup/wasm-node` so Vite & Vitest run cleanly without native `.node` DLL blocks.

---

## Backend (`server/`)

```powershell
cd server
npm install
cp .env.example .env
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

Run backend tests & typecheck:
```powershell
cd server
npm test
npm run typecheck
npm run build
```

---

## Demo Path & Credentials (Local IndexedDB Mode)

- **Demo Builder:** `builder@demo.briefloop` / `demo12345`
- **Demo Client:** `client@demo.briefloop` / `demo12345`

1. Open `/` — scroll through the landing page and try the live **Brief Engine** with any of the 20 sample requests (English, Hindi, Hinglish).
2. Click **LOG IN** (or go to `/login`) and choose **Continue as Builder** or **Continue as Client** (or sign up at `/signup`).
3. In the Builder Workspace (`/app`), click **Load Sample Project** to seed **KalaVastra Clothing Store**, a completed sample project with an Elo rating transaction, and incoming project requests.
4. In the Client Workspace (`/client`), explore **Discover Builders**, compare **Saved Builders**, or send a structured project request.

---

## Frontend Data Layer (`localAdapter` vs `httpAdapter`)

All UI components and the Zustand store (`client/src/store/useAppStore.ts`) call **only** `client/src/api/index.ts`.

- **Default mode (`VITE_API_MODE=local`):** Uses `client/src/api/localAdapter.ts` backed by **Dexie (IndexedDB)** with live cross-tab sync (`BroadcastChannel` + `storage`).
- **Backend mode (`VITE_API_MODE=http`):** Uses `client/src/api/httpAdapter.ts` against the `server/` REST API.
