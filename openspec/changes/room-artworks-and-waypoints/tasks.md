# Tasks

## 1. Artworks from SMK's API

- [x] 1.1 Service that fetches works by `current_location_name` ("Sal 204"), double-checks the room client-side, normalises titles, artists, dates, technique, dimensions and images, and caches results for 10 minutes.
- [x] 1.2 Room summary (count, period, artists, types) and artwork grid with loading skeletons, error + retry, empty state and fixed image ratios (no layout jumps).
- [x] 1.3 Artwork dialog (native `<dialog>`, Esc/backdrop to close) with large IIIF image, facts and a link to open.smk.dk.
- [x] 1.4 Cancel the previous request when the visitor switches room, so a slow answer never shows the wrong room.

## 2. Waypoints

- [x] 2.1 Pinia store with optimistic updates, localStorage cache and a queue of unsynced changes.
- [x] 2.2 "Save as waypoint" on rooms, facilities, artwork cards and the dialog; pins on the floor plan.
- [x] 2.3 "My waypoints" list with seen/unseen, progress, show on map, remove and sync status.

## 3. Backend

- [x] 3.1 REST API without dependencies (`node:http`): list, create (deduplicated), update, delete, health.
- [x] 3.2 MySQL: `database/06_smk_waypoints.sql` (Visitor, Waypoint, duplicate trigger, `vw_Waypoint`, `sp_GetWaypoints`). Saving an artwork also upserts Artwork, Artist and ArtworkArtist in one transaction. SQLite fallback for development.
- [x] 3.4 Directions from `DirectionStep` via `sp_GetDirections`, used when the database has steps in the visitor's language.

## 5. App layout

- [x] 5.1 Bottom tab bar (Map, Find, Waypoints with unseen-count badge); top tabs only on large screens.
- [x] 5.2 Floor plan stays pinned at the top on mobile while the place panel scrolls; side by side on desktop.
- [x] 5.3 Place panel with tabs Artworks / Directions right next to the plan; shortcut chips for facilities and collections.
- [x] 5.4 Waypoints on their own page; artwork dialog full screen on phones.
- [x] 3.3 Input validation, size limit, per-visitor access and CORS.

## 4. Remaining

- [ ] 4.1 Run `database/01-06` on the course MySQL server and start the backend with `DB_DRIVER=mysql`.
- [ ] 4.2 Test with visitors at SMK: can they find a work from the room view, and do they use waypoints?
