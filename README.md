# BriefLoop — Team Rasmalai (We Code Coders)

**From a vague client message to a clear brief, and from the brief to live, visible delivery.**

Built by **Team Rasmalai** (Ronak Samal, Krishna Kumar, Arth Rana) — KR Mangalam University.

---

## Local Run & Build

```powershell
npm install
npm run dev
```

Run tests (Vitest unit tests + 20-fixture EN/HI/Hinglish benchmark):
```powershell
npm test
```

Typecheck and production build:
```powershell
npm run build
```

> **Note for Windows Application Control:** `package.json` includes an `overrides` entry mapping `rollup` to `@rollup/wasm-node` so Vite & Vitest run cleanly without native `.node` DLL blocks.

---

## Demo Path (No Backend Required)

1. Open `/` — scroll through the compact landing page and try the live **Brief Engine** with any of the 20 sample requests (English, Hindi, Hinglish).
2. Click **OPEN THE APP** (or go to `/app`).
3. Click **Load Sample Project** to seed **KalaVastra Clothing Store** in IndexedDB.
4. Open the **INDEX** pull-tab on the right edge (or press `I`) to switch between **Builder** and **Client View**, or copy the `/c/:token` link and open it in a second browser tab for live cross-tab sync (`BroadcastChannel` + `storage`).

---

## Architecture & Switching to a Real Backend (`httpAdapter`)

All UI components and the Zustand store (`src/store/useAppStore.ts`) call **only** `src/api/index.ts`. No component accesses IndexedDB directly.

- **Current mode:** `VITE_API_MODE=local` (default) uses `src/api/localAdapter.ts` backed by **Dexie (IndexedDB)** for projects, messages, updates, and compressed media Blobs.
- **Switching to a REST backend later:**
  1. Implement the `BriefLoopApi` methods in `src/api/httpAdapter.ts`.
  2. Set `VITE_API_MODE=http` in `.env`.
  3. Zero UI or store changes required.
