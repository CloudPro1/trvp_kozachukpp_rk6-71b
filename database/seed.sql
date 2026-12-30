USE trvp_013;

SET SQL_SAFE_UPDATES = 0;

DELETE FROM route_stops;
DELETE FROM routes;
DELETE FROM stop_connections;
DELETE FROM stop_catalog;

SET SQL_SAFE_UPDATES = 1;

INSERT INTO stop_catalog (code, name, pos_x, pos_y) VALUES
  ('S01', 'Вокзал',        90,  210),
  ('S02', 'Площадь Мира',  220, 110),
  ('S03', 'Центр',         380, 140),
  ('S04', 'Университет',   540, 110),
  ('S05', 'Парк Победы',   670, 200),
  ('S06', 'Заводская',     630, 330),
  ('S07', 'Стадион',       470, 340),
  ('S08', 'Театр',         310, 300),
  ('S09', 'Больница',      150, 320),
  ('S10', 'Депо',          90,  390),
  ('S11', 'Рынок',         380, 225),
  ('S12', 'Набережная',    540, 230);

INSERT INTO stop_connections (from_stop_code, to_stop_code) VALUES
  ('S01', 'S02'), ('S01', 'S09'),
  ('S02', 'S03'), ('S02', 'S01'), ('S02', 'S08'),
  ('S03', 'S04'), ('S03', 'S11'), ('S03', 'S02'),
  ('S04', 'S05'), ('S04', 'S12'), ('S04', 'S03'),
  ('S05', 'S06'), ('S05', 'S04'),
  ('S06', 'S07'), ('S06', 'S12'),
  ('S07', 'S08'), ('S07', 'S11'), ('S07', 'S06'),
  ('S08', 'S09'), ('S08', 'S03'), ('S08', 'S07'), ('S08', 'S11'),
  ('S09', 'S01'), ('S09', 'S10'), ('S09', 'S08'),
  ('S10', 'S09'),
  ('S11', 'S03'), ('S11', 'S12'), ('S11', 'S08'),
  ('S12', 'S05'), ('S12', 'S04'), ('S12', 'S11');

INSERT INTO routes (id, number) VALUES
  ('route-101', 1),
  ('route-102', 7),
  ('route-103', 14);

INSERT INTO route_stops (id, route_id, stop_code, position) VALUES
  ('rs-1001', 'route-101', 'S01', 0),
  ('rs-1002', 'route-101', 'S02', 1),
  ('rs-1003', 'route-101', 'S03', 2),
  ('rs-1004', 'route-101', 'S04', 3),
  ('rs-1005', 'route-101', 'S05', 4);

INSERT INTO route_stops (id, route_id, stop_code, position) VALUES
  ('rs-2001', 'route-102', 'S03', 0),
  ('rs-2002', 'route-102', 'S11', 1),
  ('rs-2003', 'route-102', 'S12', 2),
  ('rs-2004', 'route-102', 'S04', 3),
  ('rs-2005', 'route-102', 'S03', 4);

INSERT INTO route_stops (id, route_id, stop_code, position) VALUES
  ('rs-3001', 'route-103', 'S10', 0),
  ('rs-3002', 'route-103', 'S09', 1),
  ('rs-3003', 'route-103', 'S08', 2),
  ('rs-3004', 'route-103', 'S07', 3),
  ('rs-3005', 'route-103', 'S06', 4);
