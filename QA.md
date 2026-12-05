# BriefLoop Manual QA Checklist

## 1. Landing Page (`/`)
- [ ] Cover 3D crumple unfolds on hover/tap; `TRY THE BRIEF ENGINE` scrolls to `#engine`; `OPEN THE APP` navigates to `/app`.
- [ ] Problem section shows 3 scattered notes; hovering/tapping reveals punched-hole gaps.
- [ ] Live Brief Engine runs offline on all 20 sample fixtures, underlines red-flag words in optic yellow, displays verbatim quotes for Confirmed items, and `Save & Open in App` creates a real IndexedDB project.
- [ ] Pull-Tab `INDEX` opens on click or `I` key; `Calm Mode` disables 3D and heavy motion; `Sound` toggles tactile feedback.

## 2. Dashboard (`/app`) & Intake (`/app/new`)
- [ ] `Load Sample Project` seeds *KalaVastra Clothing Store* with chat history, 3 daily updates, milestones, and 1 pending change request.
- [ ] `/app/new` validates Title, Client Name, Raw Message, and Deadline with `zod` inline errors.
- [ ] `Reset Demo Data` clears IndexedDB after confirmation.

## 3. Auth, Invites & Access Control
- [ ] **Demo Credentials:** `builder@demo.briefloop` / `demo12345` and `client@demo.briefloop` / `demo12345`.
- [ ] New builder signs up at `/signup`, creates a project, clicks **Invite client**, and copies `/invite/:token`.
- [ ] In a second tab, client opens `/invite/:token`, sets a password, and lands in `/client/p/:id` while the builder tab stays logged in.
- [ ] Client opening `/app` sees `"This page is for builders. You are logged in as a client."` with **Go to my projects** and **Log out**.
- [ ] Wrong password 5 times triggers the 30-second rate limit countdown.

## 4. Workspace (`/app/p/:id` & `/client/p/:id`)
- [ ] **Brief tab:** Shows Confirmed (with quote), Assumed, Missing, Definition of Done. `Freeze Brief v1` creates an immutable snapshot; subsequent freezes create `v2`, `v3` with diff banner.
- [ ] **Client Link & Cross-Tab Sync:** Copy `/c/:token` and open in a second tab. Sending a chat message in Tab 2 appears live in Tab 1. Revoking & rotating the token invalidates the old link.
- [ ] **Chat tab:** Clicking `Ask in chat →` on an open item sends the builder question. Client replying with a date/budget/scope answer creates a `Brief Update Proposed` card; `Accept Quote` converts Missing → Confirmed and updates Clarity Score.
- [ ] **Updates tab:** Uploading an image (>5 MB rejected, <=5 MB compressed via canvas) or video (<=30 MB, <=2 min) + note posts 1 proof per date. Missed days automatically render as `NO UPDATE` cards. Client can react `Looks good` or `Suggest a change`.
- [ ] **Milestones tab:** Builder can add, rename, reorder (`↑`/`↓`), delete, and change status. Client can click `Approve Milestone`; approving all milestones stamps the project `CLOSED`.
- [ ] **Feedback tab:** Submitting feedback classifies `tweak` vs `change_request` vs `needs_decision` with confidence & reason. Builder can `Accept`, `Price Add-on`, or `Decline`.
- [ ] **Activity tab:** 3D Fill Tube reflects milestone completion; On-track / At-risk gauge explains its reason; `Copy Brief as Markdown` and `Print / Save PDF` work.
