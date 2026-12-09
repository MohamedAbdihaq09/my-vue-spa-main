-- TRIN 5: View og stored procedures
USE smk_wayfinder;

CREATE VIEW vw_ArtworkLocation AS
SELECT aw.ArtworkID,
       aw.Title,
       aw.ProductionYear,
       GROUP_CONCAT(ar.Name ORDER BY ar.Name SEPARATOR ', ') AS Artists,
       c.Name        AS CollectionName,
       p.PlaceCode,
       p.RoomNumber,
       f.FloorNumber,
       f.Name        AS FloorName,
       (aw.PlaceID IS NOT NULL) AS OnDisplay
FROM Artwork aw
LEFT JOIN ArtworkArtist aa ON aa.ArtworkID = aw.ArtworkID
LEFT JOIN Artist ar        ON ar.ArtistID  = aa.ArtistID
LEFT JOIN Collection c     ON c.CollectionID = aw.CollectionID
LEFT JOIN Place p          ON p.PlaceID   = aw.PlaceID
LEFT JOIN Floor f          ON f.FloorID   = p.FloorID
GROUP BY aw.ArtworkID, aw.Title, aw.ProductionYear, c.Name, p.PlaceCode, p.RoomNumber, f.FloorNumber, f.Name, aw.PlaceID;

-- ---------------------------------------------------------------------
-- 5. Stored procedures
-- ---------------------------------------------------------------------
DELIMITER $$

-- Vejledning til et sted på gæstens sprog. Findes sproget ikke, bruges engelsk.
CREATE PROCEDURE sp_GetDirections(IN pPlaceCode VARCHAR(40), IN pLang CHAR(2))
BEGIN
  DECLARE vLang CHAR(2) DEFAULT pLang;

  IF NOT EXISTS (
    SELECT 1 FROM DirectionStep d JOIN Place p ON p.PlaceID = d.PlaceID
    WHERE p.PlaceCode = pPlaceCode AND d.LanguageCode = pLang
  ) THEN
    SET vLang = 'en';
  END IF;

  SELECT d.StepNo, d.Instruction, d.LanguageCode
  FROM DirectionStep d
  JOIN Place p ON p.PlaceID = d.PlaceID
  WHERE p.PlaceCode = pPlaceCode AND d.LanguageCode = vLang
  ORDER BY d.StepNo;
END$$

-- Søg et værk på titel eller kunstner og se sal og etage
CREATE PROCEDURE sp_FindArtwork(IN pSearch VARCHAR(100))
BEGIN
  SELECT * FROM vw_ArtworkLocation
  WHERE Title LIKE CONCAT('%', pSearch, '%')
     OR Artists LIKE CONCAT('%', pSearch, '%')
  ORDER BY Title;
END$$

-- Flyt et værk til en anden sal i én transaktion.
-- Findes salen ikke, rulles alt tilbage. Triggeren logger flytningen.
CREATE PROCEDURE sp_MoveArtwork(IN pArtworkID INT, IN pPlaceCode VARCHAR(40))
BEGIN
  DECLARE vPlaceID INT DEFAULT NULL;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT PlaceID INTO vPlaceID FROM Place WHERE PlaceCode = pPlaceCode;

  IF vPlaceID IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Salen findes ikke';
  END IF;

  UPDATE Artwork SET PlaceID = vPlaceID WHERE ArtworkID = pArtworkID;

  IF ROW_COUNT() = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Værket findes ikke';
  END IF;

  COMMIT;
END$$

DELIMITER ;
