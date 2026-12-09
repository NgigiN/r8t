-- Screen time on the day, typed in from the phone's own screen-time page.
SET lock_timeout = '5s';

ALTER TABLE days ADD COLUMN screen_minutes smallint CHECK (screen_minutes BETWEEN 0 AND 1440);
