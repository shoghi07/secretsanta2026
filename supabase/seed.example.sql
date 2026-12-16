-- Example seed for a fresh project. Run after schema.sql.
-- Replace the PIN and the participant list before running.
-- Codes and gift tags are generated randomly. Read them back in HQ under Agents.

insert into public.settings(key, value) values
  ('admin_pin_hash', extensions.crypt('CHANGE-ME', extensions.gen_salt('bf'))),
  ('budget', 'Rs 2,000'),
  ('intake_deadline', 'Tuesday 15 Dec, 12 PM'),
  ('mystery_night', 'Thu 24 Dec, 6 PM'),
  ('intake_open', 'true'),
  ('phase', 'intake'),
  ('level3_released', 'false'),
  ('guess_open', 'false'),
  ('free_stamp', 'false'),
  ('reveal_santas', 'false');

-- name, team, informant section optional?
with people(name, team, informant_optional) as (values
  ('Agent One', 'Design', false),
  ('Agent Two', 'Founders', true)
  -- …one row per participant
),
words as (
  select w, row_number() over (order by random()) rn
  from unnest(array['SNOW','HOLLY','FROST','JINGLE','COCOA','TINSEL','PINE','BELL','STAR','CANDY','SLEIGH','ELF']) w
),
ppl as (select *, row_number() over (order by random()) rn from people)
insert into public.participants(name, team, informant_optional, code, gift_tag)
select p.name, p.team, p.informant_optional,
  w.w || '-' || (select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random()*31)::int, 1), '') from generate_series(1,4) g where p.rn = p.rn),
  'TAG-'  || (select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random()*31)::int, 1), '') from generate_series(1,4) g where p.rn = p.rn)
from ppl p join words w on w.rn = p.rn;

insert into public.missions(n, title, brief, active) values
  (1, 'The food scout', 'Get your target to recommend a food spot near the office. Send HQ what they said.', false),
  (2, 'Desk recon', 'Photograph something on your target''s desk without getting caught. Send the photo to an organiser and describe it here.', false),
  (3, 'Undercover chai', 'Join your target''s chai, coffee or lunch run without blowing your cover. Tell HQ what you learned.', false);

-- Then, in HQ: Informants → Reshuffle targets to assign informant pairs.
