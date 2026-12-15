# SMK Wayfinder

Vue 3 + Vite-app, der hjælper turister med at finde rundt på Statens Museum for Kunst.

## Kom i gang

```bash
npm install
npm run server   # backend på http://localhost:3001 (terminal 1)
npm run dev      # frontend på http://localhost:5173 (terminal 2)
```

Frontenden virker også uden backend: waypoints gemmes så i browseren og sendes til serveren, når den kører.

## Værker i salene (SMK Open API)

Vælg en nummereret sal på kortet, fx **2. sal → 204**. Appen henter de værker, SMK har registreret som udstillet i salen:

```
GET https://api.smk.dk/api/v1/art/search/?keys=*&filters=[current_location_name:Sal 204]&rows=100&lang=en
```

- `current_location_name` findes kun på udstillede værker, så listen viser det, der hænger nu.
- Svaret tjekkes igen i browseren, så kun præcis den sal vises.
- Tekster hentes på dansk, når appen står på dansk, ellers på engelsk (API'et har kun de to sprog).
- Svar gemmes i 10 minutter, og en gammel forespørgsel afbrydes, når man skifter sal.

Koden ligger i `src/services/smkApi.js` og `src/components/RoomArtworks.vue`.

## Waypoints og SQL

Gæsten kan gemme sale, faciliteter og enkelte værker som waypoints, markere dem som set og se dem som nåle på kortet.

```
Vue (Pinia-store) ──fetch──▶ /api/waypoints ──▶ server/index.js ──▶ SQL-database
        │
        └── localStorage (virker, selvom serveren ikke kører)
```

| Metode | Sti | Beskrivelse |
| --- | --- | --- |
| GET | `/api/health` | Status og hvilken database der bruges |
| GET | `/api/waypoints?visitorId=…` | Gæstens waypoints |
| POST | `/api/waypoints` | Opret (samme sal/værk to gange giver det eksisterende) |
| PATCH | `/api/waypoints/:id?visitorId=…` | Ret `visited` og `note` |
| DELETE | `/api/waypoints/:id?visitorId=…` | Slet |

Gæsten er anonym: et tilfældigt id i browseren (`smk-visitor-id`) binder waypoints til én telefon. Ingen login og ingen tracking.

### Database

Backend vælger database med `DB_DRIVER` (se `.env.example`):

| `DB_DRIVER` | Hvad | Hvornår |
| --- | --- | --- |
| `sqlite` (standard) | SQL-fil i `server/data/waypoints.db` | Nu, mens SQL Server ikke er klar. Kræver Node 22.5+ |
| `mssql` | Microsoft SQL Server | Når jeres database er klar |
| `memory` | Kun i hukommelsen | Test |

**Skift til SQL Server:**

1. `npm install mssql`
2. Kør `server/db/schema.mssql.sql` på databasen.
3. Opret `.env` ud fra `.env.example` med `DB_DRIVER=mssql` og `DB_CONNECTION=…`.
4. `npm run server`

Skal I bruge MySQL eller PostgreSQL i stedet, så lav en ny fil i `server/db/` med de samme seks funktioner som `mssql.js` (`list`, `get`, `find`, `insert`, `update`, `remove`), og tilføj den i `server/db/index.js`.

## Struktur

```
src/
  services/smkApi.js        SMK Open API
  services/waypointApi.js   kald til vores backend
  stores/waypoints.js       Pinia: waypoints + offline-kø
  components/RoomArtworks.vue, ArtworkDialog.vue, WaypointButton.vue, WaypointList.vue
  i18n.features.js          tekster på 7 sprog
server/
  index.js                  REST API (ingen eksterne pakker)
  db/                       sqlite.js, mssql.js, memory.js, schema-filer
```
