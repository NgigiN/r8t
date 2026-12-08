-- Fills an empty r8t database with ten years of invented entries, for speed
-- checks, screenshots and a staging copy. It refuses a database that already
-- has days or things, so it never mixes into real data. All text is made up.
--
--   docker compose exec -T db psql -U r8t -v ON_ERROR_STOP=1 --single-transaction r8t < scripts/seed.sql

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM days) OR EXISTS (SELECT 1 FROM things) THEN
    RAISE EXCEPTION 'seed: this database already has entries';
  END IF;
END $$;

-- The same data on every run.
SELECT setseed(0.42);

-- A day on about 9 dates in 10; stars mostly 6 to 8 halves; weight drifting
-- between 78 and 84 kg over each year.
INSERT INTO days (date, stars, energy, sleep_minutes, screen_minutes, weight_kg, work_progress, work_setback, best_moment)
SELECT
  d::date,
  greatest(1, least(10, round(7 + (random() + random() + random() - 1.5) * 3)))::smallint,
  CASE WHEN random() < 0.6 THEN 1 + floor(random() * 5)::smallint END,
  (300 + floor(random() * 241))::smallint,
  CASE WHEN random() < 0.7 THEN (60 + floor(random() * 301))::smallint END,
  CASE WHEN random() < 0.3 THEN
    least(84, greatest(78, round((81 + 3 * sin(extract(epoch FROM d) / 31557600 * 2 * pi()) + random() - 0.5)::numeric, 1)))
  END,
  CASE WHEN random() < 0.6 THEN 1 + floor(random() * 5)::smallint END,
  CASE WHEN random() < 0.6 THEN random() < 0.2 END,
  CASE WHEN random() < 0.4 THEN 'Seeded moment' END
FROM generate_series(current_date - 3649, current_date, interval '1 day') AS d
WHERE random() < 0.9;

INSERT INTO workouts (day_id, position, kind, minutes)
SELECT days.id, n, (ARRAY['Run', 'Gym', 'Swim', 'Walk', 'Yoga'])[1 + floor(random() * 5)::int], (20 + floor(random() * 71))::smallint
FROM days CROSS JOIN generate_series(1, 2) AS n
WHERE random() < 0.35;

INSERT INTO tags (name)
SELECT unnest(ARRAY['family', 'outdoors', 'deep work', 'friends', 'travel', 'rain', 'sick', 'alcohol'])
ON CONFLICT (lower(name)) DO NOTHING;

INSERT INTO day_tags (day_id, tag_id)
SELECT days.id, tags.id
FROM days CROSS JOIN tags
WHERE lower(tags.name) IN ('family', 'outdoors', 'deep work', 'friends', 'travel', 'rain', 'sick', 'alcohol')
  AND random() < 0.15;

INSERT INTO good_things (day_id, position, what, why)
SELECT id, 1, 'Seeded good thing', CASE WHEN random() < 0.5 THEN 'Seeded reason' END
FROM days
WHERE random() < 0.2;

-- 2000 things across the four kinds, each with details its kind allows.
INSERT INTO things (kind, name, date, stars, again, cost_minor, currency, details)
SELECT
  kind,
  'Seeded ' || kind || ' ' || n,
  current_date - floor(random() * 3650)::int,
  greatest(1, least(10, round(7 + (random() + random() - 1) * 3)))::smallint,
  CASE WHEN random() < 0.5 THEN random() < 0.7 END,
  CASE WHEN kind IN ('food', 'hotel') THEN (5 + floor(random() * 200))::int * 10000 END,
  CASE WHEN kind IN ('food', 'hotel') THEN 'KES' END,
  CASE kind
    WHEN 'movie' THEN jsonb_build_object(
      'fields', jsonb_build_object(
        'genres', jsonb_build_array((ARRAY['Drama', 'Comedy', 'Thriller', 'Romance'])[1 + floor(random() * 4)::int]),
        'watched', (ARRAY['cinema', 'home', 'other'])[1 + floor(random() * 3)::int]),
      'scores', '{}'::jsonb)
    WHEN 'food' THEN jsonb_build_object(
      'fields', jsonb_build_object('place', 'Nairobi', 'area', 'Westlands'),
      'scores', jsonb_build_object(
        'food', 1 + floor(random() * 5)::int, 'drinks', 1 + floor(random() * 5)::int,
        'ambience', 1 + floor(random() * 5)::int, 'service', 1 + floor(random() * 5)::int,
        'value', 1 + floor(random() * 5)::int))
    WHEN 'hotel' THEN jsonb_build_object(
      'fields', jsonb_build_object('place', 'Mombasa', 'nights', 1 + floor(random() * 7)::int),
      'scores', jsonb_build_object(
        'room', 1 + floor(random() * 5)::int, 'cleanliness', 1 + floor(random() * 5)::int,
        'sleep', 1 + floor(random() * 5)::int, 'service', 1 + floor(random() * 5)::int,
        'location', 1 + floor(random() * 5)::int, 'value', 1 + floor(random() * 5)::int))
    ELSE jsonb_build_object('fields', jsonb_build_object('where', 'Hell''s Gate'), 'scores', '{}'::jsonb)
  END
FROM (
  SELECT n, (ARRAY['movie', 'food', 'hotel', 'experience'])[1 + n % 4] AS kind
  FROM generate_series(1, 2000) AS n
) AS seeded;
