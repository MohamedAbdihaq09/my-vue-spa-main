-- TRIN 3: Indsæt data
USE smk_wayfinder;


INSERT INTO Floor (LevelCode, FloorNumber, Name) VALUES
  ('ground', 0, 'Kælderetage'),   -- samme navne som i appen (i18n.js)
  ('first',  1, 'Stueetage'),
  ('second', 2, '1. sal'),
  ('third',  3, '2. sal');

INSERT INTO Collection (CollectionCode, Name) VALUES
  ('european-art',      'Europæisk kunst 1300-1800'),
  ('danish-golden-age', 'Dansk Guldalder'),
  ('modern-art',        'Moderne kunst');

INSERT INTO Language (LanguageCode, Name) VALUES
  ('da','Dansk'), ('en','English'), ('de','Deutsch'), ('it','Italiano'),
  ('sv','Svenska'), ('es','Español'), ('ru','Русский');

-- Faciliteter og områder
INSERT INTO Place (PlaceCode, Kind, FloorID)
SELECT p.code, p.kind, f.FloorID
FROM (
  SELECT 'restrooms' code, 'facility' kind, 'ground' lvl UNION ALL
  SELECT 'lockers',      'facility', 'ground' UNION ALL
  SELECT 'biograf',      'facility', 'ground' UNION ALL
  SELECT 'cafe',         'facility', 'first'  UNION ALL
  SELECT 'shop',         'facility', 'first'  UNION ALL
  SELECT 'forhal',       'area',     'first'  UNION ALL
  SELECT 'skulpturgaden','area',     'first'  UNION ALL
  SELECT 'scene',        'area',     'first'  UNION ALL
  SELECT 'auditorium',   'area',     'first'
) p JOIN Floor f ON f.LevelCode = p.lvl;

-- Nummererede sale (samme numre som på plantegningerne i appen)
INSERT INTO Place (PlaceCode, Kind, RoomNumber, FloorID)
SELECT CONCAT('room-', LOWER(r.num)), 'room', r.num, f.FloorID
FROM (
  SELECT '114' num, 'first' lvl UNION ALL SELECT '117','first' UNION ALL SELECT '110','first' UNION ALL
  SELECT '109','first' UNION ALL SELECT '112','first' UNION ALL SELECT '103','first' UNION ALL
  SELECT '105','first' UNION ALL SELECT '107','first' UNION ALL SELECT '108','first' UNION ALL
  SELECT '101','first' UNION ALL
  SELECT '260','second' UNION ALL SELECT '261','second' UNION ALL SELECT '262','second' UNION ALL
  SELECT '272','second' UNION ALL SELECT '270B','second' UNION ALL SELECT '263B','second' UNION ALL
  SELECT '263C','second' UNION ALL SELECT '269A','second' UNION ALL SELECT '269B','second' UNION ALL
  SELECT '264','second' UNION ALL SELECT '265','second' UNION ALL SELECT '266','second' UNION ALL
  SELECT '220','second' UNION ALL SELECT '219','second' UNION ALL SELECT '218A','second' UNION ALL
  SELECT '214','second' UNION ALL SELECT '211B','second' UNION ALL SELECT '210A','second' UNION ALL
  SELECT '208B','second' UNION ALL SELECT '223','second' UNION ALL SELECT '224','second' UNION ALL
  SELECT '226','second' UNION ALL SELECT '217F','second' UNION ALL SELECT '217A','second' UNION ALL
  SELECT '227','second' UNION ALL SELECT '228','second' UNION ALL SELECT '229','second' UNION ALL
  SELECT '201B','second' UNION ALL SELECT '201E','second' UNION ALL SELECT '202','second' UNION ALL
  SELECT '203','second' UNION ALL SELECT '204','second' UNION ALL SELECT '207','second' UNION ALL
  SELECT '206','second' UNION ALL
  SELECT '300A','third' UNION ALL SELECT '301','third' UNION ALL SELECT '301D','third' UNION ALL
  SELECT '302','third'
) r JOIN Floor f ON f.LevelCode = r.lvl;

-- TESTDATA: hvilke sale hører til hvilken samling (skal tjekkes mod SMK)
UPDATE Place SET CollectionID = (SELECT CollectionID FROM Collection WHERE CollectionCode = 'european-art')
  WHERE PlaceCode IN ('room-201b','room-202','room-203');
UPDATE Place SET CollectionID = (SELECT CollectionID FROM Collection WHERE CollectionCode = 'danish-golden-age')
  WHERE PlaceCode IN ('room-217a','room-217f','room-218a');
UPDATE Place SET CollectionID = (SELECT CollectionID FROM Collection WHERE CollectionCode = 'modern-art')
  WHERE PlaceCode IN ('room-260','room-261','room-262');

-- Tekster til faciliteter og områder (dansk og engelsk, fra appens i18n.js)
INSERT INTO PlaceText (PlaceID, LanguageCode, Name, Description)
SELECT p.PlaceID, t.lang, t.name, t.descr
FROM (
  SELECT 'lockers' code, 'da' lang, 'Garderobe' name, 'Læg overtøj og tasker i garderoben, én etage under indgangen.' descr UNION ALL
  SELECT 'lockers', 'en', 'Cloakroom', 'Leave coats and bags in the cloakroom, one floor below the entrance.' UNION ALL
  SELECT 'restrooms', 'da', 'Toiletter', 'Følg museets skilte til nærmeste toilet.' UNION ALL
  SELECT 'restrooms', 'en', 'Restrooms', 'Use the museum signs to find the nearest restroom.' UNION ALL
  SELECT 'biograf', 'da', 'Biograf', 'Museets biograf, én etage under indgangen.' UNION ALL
  SELECT 'biograf', 'en', 'Cinema', 'The museum cinema, one floor below the entrance.' UNION ALL
  SELECT 'cafe', 'da', 'Café MAGNOLIA', 'Museets café ved forhallen.' UNION ALL
  SELECT 'cafe', 'en', 'Café MAGNOLIA', 'The museum café next to the foyer.' UNION ALL
  SELECT 'shop', 'da', 'SMK Butik', 'Museumsbutikken ved forhallen.' UNION ALL
  SELECT 'shop', 'en', 'SMK Shop', 'The museum shop, next to the foyer by the main entrance.' UNION ALL
  SELECT 'forhal', 'da', 'Forhal', 'Indgangshallen lige inden for hovedindgangen.' UNION ALL
  SELECT 'forhal', 'en', 'Foyer (Forhal)', 'The entrance hall, just inside the main entrance.' UNION ALL
  SELECT 'skulpturgaden', 'da', 'Skulpturgaden', 'Den lange hal bag forhallen med skulpturer.' UNION ALL
  SELECT 'skulpturgaden', 'en', 'Sculpture Street', 'The long hall behind the foyer where sculpture is on display.' UNION ALL
  SELECT 'scene', 'da', 'Scene', 'Sceneområdet ved Skulpturgaden.' UNION ALL
  SELECT 'scene', 'en', 'Stage', 'The stage area by Skulpturgaden, used for events.' UNION ALL
  SELECT 'auditorium', 'da', 'Auditorium', 'Museets auditorium til foredrag og arrangementer.' UNION ALL
  SELECT 'auditorium', 'en', 'Auditorium', 'The museum auditorium, used for talks and events.'
) t JOIN Place p ON p.PlaceCode = t.code;

-- Sale: navnet er salens nummer på alle sprog
INSERT INTO PlaceText (PlaceID, LanguageCode, Name)
SELECT p.PlaceID, l.LanguageCode, CONCAT(IF(l.LanguageCode = 'da', 'Sal ', 'Room '), p.RoomNumber)
FROM Place p CROSS JOIN Language l
WHERE p.Kind = 'room' AND l.LanguageCode IN ('da','en');

-- Trin-for-trin-vejledning (TESTDATA, dansk og engelsk)
INSERT INTO DirectionStep (PlaceID, LanguageCode, StepNo, Instruction)
SELECT p.PlaceID, s.lang, s.no, s.txt
FROM (
  SELECT 'lockers' code, 'da' lang, 1 no, 'Gå ind ad hovedindgangen til forhallen.' txt UNION ALL
  SELECT 'lockers', 'da', 2, 'Tag trappen ned til kælderplanet.' UNION ALL
  SELECT 'lockers', 'da', 3, 'Garderoben ligger lige for, når du kommer ned.' UNION ALL
  SELECT 'lockers', 'en', 1, 'Enter the foyer through the main entrance.' UNION ALL
  SELECT 'lockers', 'en', 2, 'Take the stairs down one floor.' UNION ALL
  SELECT 'lockers', 'en', 3, 'The cloakroom is straight ahead at the bottom of the stairs.' UNION ALL
  SELECT 'cafe', 'da', 1, 'Gå ind ad hovedindgangen til forhallen.' UNION ALL
  SELECT 'cafe', 'da', 2, 'Drej til højre. Caféen ligger ved siden af forhallen.' UNION ALL
  SELECT 'cafe', 'en', 1, 'Enter the foyer through the main entrance.' UNION ALL
  SELECT 'cafe', 'en', 2, 'Turn right. The café is next to the foyer.' UNION ALL
  SELECT 'room-217a', 'en', 1, 'Enter the foyer and walk into Sculpture Street.' UNION ALL
  SELECT 'room-217a', 'en', 2, 'Take the stairs up one floor.' UNION ALL
  SELECT 'room-217a', 'en', 3, 'Follow the signs to the Danish Golden Age galleries.'
) s JOIN Place p ON p.PlaceCode = s.code;

-- Kunstnere og værker (TESTDATA: placering i sale er antaget, objektnumre hentes fra SMK's API)
INSERT INTO Artist (Name, Nationality, BirthYear, DeathYear) VALUES
  ('Andrea Mantegna',            'italiensk', 1431, 1506),
  ('Christen Købke',             'dansk',     1810, 1848),
  ('C.W. Eckersberg',            'dansk',     1783, 1853),
  ('Henri Matisse',              'fransk',    1869, 1954),
  ('Rembrandt van Rijn',         'hollandsk', 1606, 1669);

INSERT INTO Artwork (Title, ProductionYear, CollectionID, PlaceID)
SELECT a.title, a.yr, c.CollectionID, p.PlaceID
FROM (
  SELECT 'Kristus som den lidende frelser' title, 1495 yr, 'european-art' col, 'room-201b' plc UNION ALL
  SELECT 'Udsigt fra Dosseringen ved Sortedamssøen', 1838, 'danish-golden-age', 'room-217a' UNION ALL
  SELECT 'Udsigt gennem tre af Colosseums buer', 1816, 'danish-golden-age', 'room-217f' UNION ALL
  SELECT 'Portræt af Madame Matisse. Den grønne stribe', 1905, 'modern-art', 'room-260' UNION ALL
  SELECT 'Kristus i Emmaus', 1648, 'european-art', NULL
) a
JOIN Collection c ON c.CollectionCode = a.col
LEFT JOIN Place p ON p.PlaceCode = a.plc;

INSERT INTO ArtworkArtist (ArtworkID, ArtistID)
SELECT aw.ArtworkID, ar.ArtistID
FROM (
  SELECT 'Kristus som den lidende frelser' title, 'Andrea Mantegna' artist UNION ALL
  SELECT 'Udsigt fra Dosseringen ved Sortedamssøen', 'Christen Købke' UNION ALL
  SELECT 'Udsigt gennem tre af Colosseums buer', 'C.W. Eckersberg' UNION ALL
  SELECT 'Portræt af Madame Matisse. Den grønne stribe', 'Henri Matisse' UNION ALL
  SELECT 'Kristus i Emmaus', 'Rembrandt van Rijn'
) x
JOIN Artwork aw ON aw.Title = x.title
JOIN Artist  ar ON ar.Name  = x.artist;

