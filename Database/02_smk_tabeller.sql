-- TRIN 2: Opret tabellerne
USE smk_wayfinder;


-- Etager. LevelCode matcher levelId i src/data/smkFloorPlans.js
CREATE TABLE Floor (
  FloorID      INT AUTO_INCREMENT PRIMARY KEY,
  LevelCode    VARCHAR(20) NOT NULL UNIQUE,
  FloorNumber  TINYINT     NOT NULL UNIQUE,
  Name         VARCHAR(50) NOT NULL
);

-- Samlinger (zoner i appen), fx Dansk Guldalder
CREATE TABLE Collection (
  CollectionID   INT AUTO_INCREMENT PRIMARY KEY,
  CollectionCode VARCHAR(40)  NOT NULL UNIQUE,
  Name           VARCHAR(100) NOT NULL
);

-- Steder på kortet: sale, områder og faciliteter.
-- PlaceCode matcher placeId i appen, fx 'room-114' eller 'lockers'
CREATE TABLE Place (
  PlaceID      INT AUTO_INCREMENT PRIMARY KEY,
  PlaceCode    VARCHAR(40) NOT NULL UNIQUE,
  Kind         ENUM('room','area','facility') NOT NULL,
  RoomNumber   VARCHAR(10) NULL,
  FloorID      INT NOT NULL,
  CollectionID INT NULL,
  CONSTRAINT fk_place_floor      FOREIGN KEY (FloorID)      REFERENCES Floor(FloorID),
  CONSTRAINT fk_place_collection FOREIGN KEY (CollectionID) REFERENCES Collection(CollectionID)
    ON DELETE SET NULL
);

-- Sprog, som appen understøtter
CREATE TABLE Language (
  LanguageCode CHAR(2)     PRIMARY KEY,
  Name         VARCHAR(40) NOT NULL
);

-- Navn og beskrivelse af et sted på hvert sprog (1 række per sted per sprog)
CREATE TABLE PlaceText (
  PlaceID      INT     NOT NULL,
  LanguageCode CHAR(2) NOT NULL,
  Name         VARCHAR(100) NOT NULL,
  Description  VARCHAR(500) NULL,
  PRIMARY KEY (PlaceID, LanguageCode),
  CONSTRAINT fk_placetext_place FOREIGN KEY (PlaceID)      REFERENCES Place(PlaceID) ON DELETE CASCADE,
  CONSTRAINT fk_placetext_lang  FOREIGN KEY (LanguageCode) REFERENCES Language(LanguageCode)
);

-- Trin-for-trin-vejledning fra indgangen til et sted
CREATE TABLE DirectionStep (
  StepID       INT AUTO_INCREMENT PRIMARY KEY,
  PlaceID      INT     NOT NULL,
  LanguageCode CHAR(2) NOT NULL,
  StepNo       TINYINT NOT NULL,
  Instruction  VARCHAR(300) NOT NULL,
  CONSTRAINT uq_step UNIQUE (PlaceID, LanguageCode, StepNo),
  CONSTRAINT fk_step_place FOREIGN KEY (PlaceID)      REFERENCES Place(PlaceID) ON DELETE CASCADE,
  CONSTRAINT fk_step_lang  FOREIGN KEY (LanguageCode) REFERENCES Language(LanguageCode)
);

-- Kunstnere (data hentes fra SMK's åbne API)
CREATE TABLE Artist (
  ArtistID    INT AUTO_INCREMENT PRIMARY KEY,
  Name        VARCHAR(120) NOT NULL UNIQUE,  -- UNIQUE: samme kunstner gemmes kun én gang, når appen henter fra SMK
  Nationality VARCHAR(60)  NULL,
  BirthYear   SMALLINT     NULL,
  DeathYear   SMALLINT     NULL
);

-- Værker. PlaceID = NULL betyder, at værket ikke er udstillet (magasin/udlån)
CREATE TABLE Artwork (
  ArtworkID       INT AUTO_INCREMENT PRIMARY KEY,
  SmkObjectNumber VARCHAR(30)  NULL UNIQUE,
  Title           VARCHAR(300) NOT NULL,  -- SMK-titler kan være lange
  ProductionYear  SMALLINT     NULL,
  ImageUrl        VARCHAR(500) NULL,      -- miniature fra SMK's API
  CollectionID    INT NULL,
  PlaceID         INT NULL,
  CONSTRAINT fk_artwork_collection FOREIGN KEY (CollectionID) REFERENCES Collection(CollectionID)
    ON DELETE SET NULL,
  CONSTRAINT fk_artwork_place      FOREIGN KEY (PlaceID)      REFERENCES Place(PlaceID)
    ON DELETE SET NULL
);

-- Mange-til-mange: et værk kan have flere kunstnere, en kunstner flere værker
CREATE TABLE ArtworkArtist (
  ArtworkID INT NOT NULL,
  ArtistID  INT NOT NULL,
  PRIMARY KEY (ArtworkID, ArtistID),
  CONSTRAINT fk_aa_artwork FOREIGN KEY (ArtworkID) REFERENCES Artwork(ArtworkID) ON DELETE CASCADE,
  CONSTRAINT fk_aa_artist  FOREIGN KEY (ArtistID)  REFERENCES Artist(ArtistID)   ON DELETE CASCADE
);

-- Log over flytninger af værker (udfyldes automatisk af en trigger)
CREATE TABLE ArtworkLocationLog (
  LogID      INT AUTO_INCREMENT PRIMARY KEY,
  ArtworkID  INT NOT NULL,
  OldPlaceID INT NULL,
  NewPlaceID INT NULL,
  ChangedAt  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_log_artwork  FOREIGN KEY (ArtworkID)  REFERENCES Artwork(ArtworkID) ON DELETE CASCADE,
  CONSTRAINT fk_log_oldplace FOREIGN KEY (OldPlaceID) REFERENCES Place(PlaceID)     ON DELETE SET NULL,
  CONSTRAINT fk_log_newplace FOREIGN KEY (NewPlaceID) REFERENCES Place(PlaceID)     ON DELETE SET NULL
);

