-- Patch, 15 Dec 2026: run once in the Supabase SQL editor (project secretsanta2026).
-- Safe to run more than once. It only replaces one function: no data changes, and
-- existing permissions on it are kept.
--
-- Seal the draw now makes sure nobody is Santa for someone they reported on as an
-- informant. It shuffles until the loop avoids every informant pair.
--
-- This does not change a draw that is already sealed. Press "Reseal draw" in
-- HQ -> Game afterwards (only possible while no dossier has been opened).

-- One random loop through everyone, so nobody can draw themselves.
-- Nobody is Santa for someone they reported on as an informant: we shuffle
-- until a loop avoids every informant pair. About 1 in 10 random loops
-- qualifies with 11 agents, so 2,000 tries is plenty.
create or replace function public.hq_seal_draw(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ids uuid[]; n int; i int; tries int := 0; ok boolean := false;
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  if exists (select 1 from draws where opened_at is not null) then
    return jsonb_build_object('error', 'Someone has already opened their dossier, so the draw can''t be redone.');
  end if;
  select count(*) into n from participants;
  if n < 2 then return jsonb_build_object('error', 'Add at least two agents before sealing the draw.'); end if;
  while not ok and tries < 2000 loop
    tries := tries + 1;
    select array_agg(id order by random()) into ids from participants;
    ok := not exists (
      select 1 from generate_series(1, n) g
      join informant_targets t on t.informant_id = ids[g] and t.target_id = ids[(g % n) + 1]
    );
  end loop;
  if not ok then
    return jsonb_build_object('error', 'Couldn''t find a draw where nobody is Santa for someone they reported on. Try again.');
  end if;
  delete from draws where true;
  for i in 1..n loop
    insert into draws(santa_id, recipient_id) values (ids[i], ids[(i % n) + 1]);
  end loop;
  return hq_game(p_pin);
end $$;
