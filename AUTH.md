# BriefLoop Auth & Access Control

## Overview
BriefLoop supports separate **Builder** and **Client** accounts behind a single auth interface (`src/api/auth.ts`).

- **Builders** self-register at `/signup` and log in at `/login`.
- **Clients** do not self-register. A builder clicks **Invite client** inside a project to generate a one-time `/invite/:token` link (valid 14 days). The client sets a password once and logs in normally at `/login` from then on.
- **Concurrent two-tab demo:** Sessions live in `sessionStorage` per tab (and optionally `localStorage` when *"Keep me logged in"* is checked), so a Builder tab and a Client tab can stay logged in simultaneously in one browser.

## Honest Security Note (Local Demo Mode)
`localAuthAdapter` stores salted PBKDF2-SHA256 (`150,000` iterations) password hashes and SHA-256 invite token hashes in IndexedDB (`BriefLoopDB`). Because IndexedDB runs inside the browser, anyone with DevTools on that machine can inspect local storage. **Real security arrives when switching to Supabase Auth + server-side Row Level Security.**

## Switching to Supabase Auth Later
1. Set `VITE_API_MODE=http` in `.env` (and `VITE_DEMO_MODE=false` for production).
2. Implement `httpAuthAdapter` in `src/api/auth.ts` using `@supabase/supabase-js` (`supabase.auth.signUp`, `signInWithPassword`, `signOut`, `getSession`, plus Edge Functions or RLS for `invites` and `project_members`).
3. Implement `httpAdapter` in `src/api/httpAdapter.ts` passing the Supabase JWT. Zero UI components need to change.
