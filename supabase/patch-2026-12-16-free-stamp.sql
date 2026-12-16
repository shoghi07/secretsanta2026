-- Patch, 16 Dec 2026 (second of the day): run once in the Supabase SQL editor
-- (project secretsanta2026). Safe to run more than once. It only replaces one
-- function: no data changes, and existing permissions on it are kept.
--
-- Includes the first-guess bonus from patch-2026-12-16.sql, so this one alone is enough.
-- Adds HQ's free stamp for everyone. Nothing happens until "Free stamp for everyone"
-- is switched on in HQ -> Game -> Signals.

-- Credits: one per approved mission, plus a bonus for naming the target on the first guess,
-- minus times caught, and a wrong second guess costs one. HQ's free stamp (the free_stamp
-- signal) is added after the penalties, so they can't cancel it. Capped at three, one per wish.
create or replace function public._credits(p_santa uuid)
returns jsonb language sql security definer set search_path = public as $$
  with s as (
    select
      (select count(*) from mission_submissions where santa_id = p_santa and status = 'approved') as earned,
      coalesce((select caught from penalties where santa_id = p_santa), 0) as caught,
      (select count(*) from guesses where santa_id = p_santa and not correct) >= 2 as missed,
      case when exists (select 1 from guesses where santa_id = p_santa and correct)
            and not exists (select 1 from guesses where santa_id = p_santa and not correct)
           then 1 else 0 end as bonus,
      case when exists (select 1 from settings where key = 'free_stamp' and value = 'true') then 1 else 0 end as free,
      (select count(*) from unlocks where santa_id = p_santa) as used
  )
  select jsonb_build_object('earned', earned, 'bonus', bonus, 'free', free, 'caught', caught, 'missed', missed, 'used', used,
    'available', greatest(0, least(3, greatest(0, earned + bonus - caught - (case when missed then 1 else 0 end)) + free) - used))
  from s;
$$;
