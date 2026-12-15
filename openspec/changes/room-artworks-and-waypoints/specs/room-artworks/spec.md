# Spec Delta

## ADDED Requirements

### Requirement: Show artworks on display in a selected room
The application MUST show the artworks SMK registers as on display in a numbered room when the visitor selects that room.

#### Scenario: Select a room with artworks
- **WHEN** a visitor selects room 204 on the second floor
- **THEN** the application fetches works whose `current_location_name` is "Sal 204" from the SMK API and shows a room summary and a grid of those works

#### Scenario: Room without registered artworks
- **WHEN** the SMK API returns no works for the selected room
- **THEN** the application explains that no works are registered for the room right now

#### Scenario: SMK API unavailable
- **WHEN** the request fails or times out
- **THEN** the application shows an error message with a retry button and keeps the floor plan usable

#### Scenario: Switch room while loading
- **WHEN** a visitor selects another room before the first request has finished
- **THEN** the first request is cancelled and only the newly selected room's works are shown

### Requirement: Artwork details
The application MUST let the visitor open a single artwork and see its image, title, artist, date, technique, dimensions, inventory number and a link to SMK Open.
