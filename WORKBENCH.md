# BriefLoop Builder Workbench (`/app/p/:id`) — What Moved Where

The builder workbench was simplified from 6 dense tabs to 4 plain-language tabs inside a centered `900px` column on `--sand-100`, guided by a single **Next step** card at the top of every tab.

## Tab Consolidation
| Old Tab / Control | New Location | Notes |
|---|---|---|
| **Brief** + Share Link + Version Switcher + Diff | **Brief** tab | Shows completeness %, Freeze button, Confirmed / Assumed / Missing lists, and `"Ask in chat"`. Versions, diff, shareable link, and freeze override live under **More options**. |
| **Chat** + Pinned Open Items | **Chat** tab | Full-height chat with **Questions to ask** chips (`Must answer` / `Good to know`) above the input. Tapping a chip fills the input. Client answers trigger an inline `"Add this to the brief?"` card. |
| **Updates** (8-field form + 3D Rolodex) | **Daily updates** tab | 3-field form (screenshot, `"What did you do today?"`, **Post update**), `"Mark as day off"` button, collapsed **More options** (date, link step, mark done, `"Message for client"` / `"Write it for me"`, reminder time), and vertical timeline below. 3D rolodex remains on the client view and landing page. |
| **Milestones** | **Progress** &rarr; **Steps** | Drag handle (`::`) to reorder, click name to rename, tap status chip to cycle (`To do` / `Doing` / `Done`), `...` menu for delete, `"+ Add step"` input, and single `"Deadline: ... · X working days left"` line. |
| **Feedback** + `"Simulate client feedback"` | **Progress** &rarr; **Change requests** + Header **Try as client** | Builder reviews classified requests (`New request` / `Small tweak` / `Not sure`) with **Accept**, **Set a price**, **Decline**. Real client feedback is submitted via **Try as client** (`/c/:token`). |
| **Activity** + Progress Tube + Export Pack | **Progress** tab | Plain horizontal progress bar + one-sentence status (`On track` / `At risk`), **Download PDF** & **Copy as text** at top right, and collapsed **History** list at bottom. |
