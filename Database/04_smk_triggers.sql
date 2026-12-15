-- TRIN 4: Triggers
USE smk_wayfinder;

DELIMITER $$

-- BEFORE INSERT: et trin skal have et nummer på 1 eller derover
CREATE TRIGGER trg_directionstep_before_insert
BEFORE INSERT ON DirectionStep
FOR EACH ROW
BEGIN
  IF NEW.StepNo < 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'StepNo skal være 1 eller højere';
  END IF;
END$$

-- AFTER UPDATE: log automatisk, når et værk flyttes til en anden sal
CREATE TRIGGER trg_artwork_after_update
AFTER UPDATE ON Artwork
FOR EACH ROW
BEGIN
  IF NOT (OLD.PlaceID <=> NEW.PlaceID) THEN
    INSERT INTO ArtworkLocationLog (ArtworkID, OldPlaceID, NewPlaceID)
    VALUES (NEW.ArtworkID, OLD.PlaceID, NEW.PlaceID);
  END IF;
END$$

DELIMITER ;
