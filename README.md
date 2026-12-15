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

Vælg en nummereret sal på kortet, fx **1. sal → 204**. Panellet ved siden af kortet (under kortet på mobil) viser fanerne **Værker** og **Vejvisning**. Værkerne hentes fra SMK:

```
GET https://api.smk.dk/api/v1/art/search/?keys=*&filters=[current_location_name:Sal 204]&rows=100&lang=en
```

- `current_location_name` findes kun på udstillede værker, så listen viser det, der hænger nu.
- Svaret tjekkes igen i browseren, så kun præcis den sal vises.
- Tekster hentes på dansk, når appen står på dansk, ellers på engelsk (API'et har kun de to sprog).
- Svar gemmes i 10 minutter, og en gammel forespørgsel afbrydes, når man skifter sal.

Koden ligger i `src/services/smkApi.js` og `src/components/RoomArtworks.vue`.

## Waypoints og SQL

Gæsten kan gemme sale, faciliteter og enkelte værker som waypoints, markere dem som set på siden "Waypoints" og se dem som nåle på kortet.

```
Vue (Pinia-store) ──fetch──▶ /api/waypoints ──▶ server/index.js ──▶ SQL-database
        │
        └── localStorage (virker, selvom serveren ikke kører)
```

| Metode | Sti | Beskrivelse |
| --- | --- | --- |
| GET | `/api/health` | Status og hvilken database der bruges |
| GET | `/api/waypoints?visitorId=…&lang=da` | Gæstens waypoints (`sp_GetWaypoints`) |
| POST | `/api/waypoints` | Opret (samme sal/værk to gange giver det eksisterende) |
| PATCH | `/api/waypoints/:id?visitorId=…` | Ret `visited` og `note` |
| DELETE | `/api/waypoints/:id?visitorId=…` | Slet |
| GET | `/api/places/:placeCode/directions?lang=da` | Vejvisning fra databasen (`sp_GetDirections`) |

Gæsten er anonym: et tilfældigt id i browseren (`smk-visitor-id`) binder waypoints til én telefon. Ingen login og ingen tracking.

### Database (MySQL)

SQL-filerne ligger i `database/`. Kør dem i rækkefølge i MySQL Workbench:

| Fil | Indhold |
| --- | --- |
| `01_smk_opret_database.sql` | Opretter `smk_wayfinder` |
| `02_smk_tabeller.sql` | Floor, Collection, Place, Language, PlaceText, DirectionStep, Artist, Artwork, ArtworkArtist, ArtworkLocationLog |
| `03_smk_data.sql` | Etager, sale, faciliteter, tekster og testdata |
| `04_smk_triggers.sql` | Tjek af StepNo og log af flyttede værker |
| `05_smk_procedures.sql` | `vw_ArtworkLocation`, `sp_GetDirections`, `sp_FindArtwork`, `sp_MoveArtwork` |
| `06_smk_waypoints.sql` | **Nyt:** Visitor, Waypoint, trigger mod dubletter, `vw_Waypoint`, `sp_GetWaypoints`, `sp_PopularWaypoints` |

Når en gæst gemmer et værk, gemmer backend i én transaktion:

1. gæsten i `Visitor` (anonymt id fra browseren)
2. værket i `Artwork` med SMK-nummer, titel, år, billede og sal. Flytter SMK værket til en anden sal, logger triggeren det i `ArtworkLocationLog`
3. kunstnerne i `Artist` og koblingen i `ArtworkArtist`
4. selve `Waypoint`-rækken

Vejvisningen i appen kommer fra `DirectionStep` via `sp_GetDirections`, når databasen har trin på gæstens sprog. Ellers bruges appens egne tekster.

**Start med MySQL:**

1. Kør `database/01` til `06`.
2. `npm install` (installerer `mysql2`).
3. Kopiér `.env.example` til `.env`, og ret `DB_USER` og `DB_PASSWORD`.
4. `npm run server`. Den skriver `database: mysql`, når forbindelsen virker.

Uden MySQL bruger backend en lille lokal SQLite-fil (`DB_DRIVER=sqlite`), så man stadig kan udvikle.

## Struktur

```
src/
  services/smkApi.js        SMK Open API
  services/waypointApi.js   kald til vores backend (waypoints + vejvisning)
  stores/waypoints.js       Pinia: waypoints + offline-kø
  utils/places.js           navne på sale/etager, data til waypoints
  components/AppTabBar.vue  bundnavigation (Kort, Find, Waypoints)
  components/RoomArtworks.vue, ArtworkDialog.vue, WaypointButton.vue, WaypointList.vue
  views/WaypointsView.vue   siden "Mine waypoints"
  assets/app.css            app-layout: kort der bliver i toppen, stedpanel, faner
  i18n.features.js          tekster på 7 sprog
server/
  index.js                  REST API
  db/                       mysql.js (rigtig database), sqlite.js + memory.js (udvikling/test)
database/                   01-06 SQL-filer til MySQL
```
