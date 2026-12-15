# Proposal

## Why

Our user journeys show two gaps: the art-interested visitor cannot see which works hang in a room before walking there, and both personas have no way to keep track of what they want to see and what they have already seen ("Har jeg overset noget?" from SMK's own wayfinding goals).

## What Changes

- When a numbered room is selected on the floor plan (e.g. second floor, room 204), the app fetches the works on display in that room from SMK's open API (`current_location_name = "Sal 204"`) and shows a room summary (number of works, period, artists, types) and an artwork grid with a detail dialog.
- Visitors can save rooms, facilities and single artworks as waypoints, mark them as seen, see them as pins on the plan, and jump back to them.
- A small REST backend (`server/`) stores waypoints in SQL. It stores waypoints in the group's MySQL database `smk_wayfinder` (new file `database/06_smk_waypoints.sql`) and falls back to SQLite during development.
- Waypoints are saved in the browser first, so the app keeps working while the SQL server is not ready, and are synced automatically when it answers.

## Capabilities

### New Capabilities
- `room-artworks`: Show artworks on display in a selected room, using SMK Open API data.
- `visitor-waypoints`: Save, tick off and sync rooms and artworks the visitor wants to see.

## Impact

- New: `src/services/smkApi.js`, `src/services/waypointApi.js`, `src/stores/waypoints.js`, `src/components/RoomArtworks.vue`, `ArtworkDialog.vue`, `WaypointButton.vue`, `WaypointList.vue`, `src/i18n.features.js`, `src/assets/features.css`, `server/`.
- Changed: `src/views/MuseumMapView.vue`, `src/i18n.js` (lookup in the new dictionary), `src/main.js`, `vite.config.js` (dev proxy), `package.json` (`npm run server`).
- New dependency: `mysql2` (backend only).
- Privacy: no login and no tracking; a random id in the browser ties waypoints to one device.
