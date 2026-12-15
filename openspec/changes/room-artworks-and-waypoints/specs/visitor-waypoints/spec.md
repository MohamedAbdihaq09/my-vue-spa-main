# Spec Delta

## ADDED Requirements

### Requirement: Save waypoints
The application MUST let a visitor save a room, a facility or a single artwork as a waypoint, and remove it again.

#### Scenario: Save an artwork
- **WHEN** a visitor taps "Save as waypoint" on an artwork in room 204
- **THEN** the artwork appears in "My waypoints" and room 204 gets a pin on the floor plan

#### Scenario: Save the same thing twice
- **WHEN** a visitor saves a room or artwork that is already saved
- **THEN** no duplicate is created

### Requirement: Mark waypoints as seen
The application MUST let a visitor mark a waypoint as seen and show progress as "x of y seen".

### Requirement: Store waypoints in SQL with offline fallback
The application MUST store waypoints through the backend API in SQL, and MUST keep them in the browser when the server is unavailable.

#### Scenario: Server not running
- **WHEN** the backend does not answer
- **THEN** the waypoint is saved in the browser, the status shows "Saved on this phone", and the app retries every 30 seconds

#### Scenario: Server comes back
- **WHEN** the backend answers again
- **THEN** unsynced creations, changes and deletions are sent, and the server's list becomes the source of truth
