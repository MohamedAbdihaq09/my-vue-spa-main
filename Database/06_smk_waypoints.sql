-- TRIN 6: Gæster og waypoints
-- Gæstens gemte sale og værker. Kør efter 01-05.
USE smk_wayfinder;


-- Anonym gæst: VisitorKey er et tilfældigt id fra browseren (ingen login, ingen persondata)
CREATE TABLE Visitor (
  VisitorID    INT AUTO_INCREMENT PRIMARY KEY,
  VisitorKey   VARCHAR(64) NOT NULL UNIQUE,
  LanguageCode CHAR(2)     NULL,
  CreatedAt    TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  LastSeenAt   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_visitor_lang FOREIGN KEY (LanguageCode) REFERENCES Language(LanguageCode)
    ON DELETE SET NULL
);

-- Et waypoint er enten en hel sal/facilitet (ArtworkID = NULL) eller et bestemt værk i en sal
CREATE TABLE Waypoint (
  WaypointID INT AUTO_INCREMENT PRIMARY KEY,
  VisitorID  INT          NOT NULL,
  PlaceID    INT          NOT NULL,
  ArtworkID  INT          NULL,
  Visited    BOOLEAN      NOT NULL DEFAULT FALSE,
  Note       VARCHAR(500) NULL,
  CreatedAt  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UpdatedAt  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_waypoint UNIQUE (VisitorID, PlaceID, ArtworkID),
  CONSTRAINT fk_wp_visitor FOREIGN KEY (VisitorID) REFERENCES Visitor(VisitorID) ON DELETE CASCADE,
  CONSTRAINT fk_wp_place   FOREIGN KEY (PlaceID)   REFERENCES Place(PlaceID)     ON DELETE CASCADE,
  CONSTRAINT fk_wp_artwork FOREIGN KEY (ArtworkID) REFERENCES Artwork(ArtworkID) ON DELETE CASCADE
);

CREATE INDEX ix_waypoint_visitor ON Waypoint (VisitorID, CreatedAt);


DELIMITER $$

-- BEFORE INSERT: UNIQUE-reglen ovenfor stopper ikke to rækker, hvor ArtworkID er NULL
-- (NULL tæller ikke som ens i MySQL). Triggeren forhindrer, at samme sal gemmes to gange.
CREATE TRIGGER trg_waypoint_before_insert
BEFORE INSERT ON Waypoint
FOR EACH ROW
BEGIN
  IF NEW.ArtworkID IS NULL AND EXISTS (
    SELECT 1 FROM Waypoint
    WHERE VisitorID = NEW.VisitorID AND PlaceID = NEW.PlaceID AND ArtworkID IS NULL
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Waypoint findes allerede';
  END IF;
END$$

DELIMITER ;


-- Alt om et waypoint samlet ét sted: sal, etage, værk og kunstnere
CREATE VIEW vw_Waypoint AS
SELECT w.WaypointID,
       v.VisitorKey,
       w.PlaceID,
       p.PlaceCode,
       p.RoomNumber,
       f.LevelCode,
       aw.SmkObjectNumber,
       aw.Title      AS ArtworkTitle,
       aw.ImageUrl,
       (SELECT GROUP_CONCAT(ar.Name ORDER BY ar.Name SEPARATOR ', ')
          FROM ArtworkArtist aa
          JOIN Artist ar ON ar.ArtistID = aa.ArtistID
         WHERE aa.ArtworkID = w.ArtworkID) AS Artists,
       w.Visited,
       w.Note,
       w.CreatedAt,
       w.UpdatedAt
FROM Waypoint w
JOIN Visitor v      ON v.VisitorID = w.VisitorID
JOIN Place p        ON p.PlaceID   = w.PlaceID
JOIN Floor f        ON f.FloorID   = p.FloorID
LEFT JOIN Artwork aw ON aw.ArtworkID = w.ArtworkID;


DELIMITER $$

-- En gæsts waypoints. Navnet på salen tages på gæstens sprog, ellers engelsk.
CREATE PROCEDURE sp_GetWaypoints(IN pVisitorKey VARCHAR(64), IN pLang CHAR(2))
BEGIN
  SELECT w.WaypointID,
         w.PlaceCode,
         w.RoomNumber,
         w.LevelCode,
         w.SmkObjectNumber,
         COALESCE(w.ArtworkTitle, ptl.Name, pte.Name, w.PlaceCode) AS Title,
         w.Artists,
         w.ImageUrl,
         w.Visited,
         w.Note,
         w.CreatedAt,
         w.UpdatedAt
  FROM vw_Waypoint w
  LEFT JOIN PlaceText ptl ON ptl.PlaceID = w.PlaceID AND ptl.LanguageCode = pLang
  LEFT JOIN PlaceText pte ON pte.PlaceID = w.PlaceID AND pte.LanguageCode = 'en'
  WHERE w.VisitorKey = pVisitorKey
  ORDER BY w.CreatedAt, w.WaypointID;
END$$

-- Statistik til rapporten: hvilke sale og værker gemmer gæsterne oftest?
CREATE PROCEDURE sp_PopularWaypoints(IN pLimit INT)
BEGIN
  SELECT p.PlaceCode,
         p.RoomNumber,
         aw.Title AS ArtworkTitle,
         COUNT(*)                        AS SavedCount,
         SUM(w.Visited)                  AS VisitedCount
  FROM Waypoint w
  JOIN Place p         ON p.PlaceID    = w.PlaceID
  LEFT JOIN Artwork aw ON aw.ArtworkID = w.ArtworkID
  GROUP BY p.PlaceCode, p.RoomNumber, aw.Title
  ORDER BY SavedCount DESC
  LIMIT pLimit;
END$$

DELIMITER ;
