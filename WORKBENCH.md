# BriefLoop Shared Builder & Client Workbench — What Moved Where

Both the Builder Workbench (`/app/p/:id`) and Client View (`/c/:token`) now share one unified 5-tab structure (`Overview`, `Brief`, `Chat`, `Updates`, `Preview`) built from shared components taking a `role="builder" | "client"` prop.

## Tab Mapping
| Old Tab / Control | New Location | Notes |
|---|---|---|
| **Activity** (Progress tube) + **Milestones** + **Feedback** | **Overview** (default landing tab) | Segmented progress bar at top (`Approved`, `Done`, `Doing`, `To do`), Next step card, `Left to do` & `Done` step lists, Latest update card, Change requests / Your requests, collapsed History, and Download PDF / Copy as text. |
| **Brief** + Pinned Open Items + Share Link + Versions | **Brief** tab | Builder sees completeness %, **Freeze brief**, **Questions to ask** (`Ask client` pre-fills Chat), Confirmed / Assumed / Missing, and **More options**. Client sees **Questions for you** (answer directly) and **What we agreed** (with **Something is wrong**). |
| **Chat** (with inline question list) | **Chat** tab | Pure chat: scrollable messages + fixed bottom input. Builder has a closed-by-default **Pick a question** slide-over drawer. |
| **Updates** (8-field form + 3D rolodex) | **Updates** tab | 3-field builder form + collapsed **More options**, vertical timeline for both roles with **Looks good** / **Suggest a change** for client. 3D rolodex remains only on the landing page. |
| *(New)* Live site embed | **Preview** tab | Builder saves `https://`/`http://` URL and marks versions (`v1`, `v2`). Both sides toggle Desktop/Phone, Refresh, Open in new tab; client can **Send feedback on this version**. |
