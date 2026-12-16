-- Patch, 16 Dec 2026: run once in the Supabase SQL editor (project secretsanta2026).
-- Safe to run more than once. It only replaces one function: no data changes, and
-- existing permissions on it are kept.
--
-- Naming the target on the first guess now earns one bonus stamp. Run it before
-- Open guessing is switched on, so everyone guesses under the same rules.

-- Credits: one per approved mission, plus a bonus for naming the target on the first guess,
-- minus times caught, and a wrong second guess costs one. Capped at three, one per wish.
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
      (select count(*) from unlocks where santa_id = p_santa) as used
  )
  select jsonb_build_object('earned', earned, 'bonus', bonus, 'caught', caught, 'missed', missed, 'used', used,
    'available', greatest(0, least(3, earned + bonus - caught - (case when missed then 1 else 0 end)) - used))
  from s;
$$;
