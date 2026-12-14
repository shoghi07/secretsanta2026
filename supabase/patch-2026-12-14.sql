-- Patch, 14 Dec 2026: run once in the Supabase SQL editor (project secretsanta2026).
-- Safe to run more than once. It only replaces functions: no data changes, and
-- existing permissions on these functions are kept.
--
-- 1. Reshuffle targets failed with "DELETE requires a WHERE clause" (Supabase's
--    safe-update guard). It now deletes with "where true", as the draw already does,
--    and refuses to run with fewer than four agents.
-- 2. Every HQ function now has the same failed-PIN throttle, so the PIN can't be
--    guessed through the ones that lacked it. Same for agent codes.
-- 3. Unlocking checks the wish number and doesn't spend a stamp on a wish
--    that's already unlocked.
-- 4. Marking an unknown name as caught returns a clear error.
-- 5. HQ overview includes each agent's gift tag (HQ Agents and the CSV show it).

create or replace function public.agent_open_dossier(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  if coalesce((select value from settings where key = 'phase'), 'intake') = 'intake' then
    return jsonb_build_object('error', 'The draw hasn''t started yet.');
  end if;
  if not exists (select 1 from draws where santa_id = a.id) then
    return jsonb_build_object('error', 'HQ hasn''t sealed the dossiers yet. Hang tight.');
  end if;
  update draws set opened_at = coalesce(opened_at, now()) where santa_id = a.id;
  return agent_game(p_code);
end $$;

create or replace function public.agent_submit_mission(p_code text, p_n int, p_proof text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  if not exists (select 1 from missions where n = p_n and active) then return jsonb_build_object('error', 'That mission isn''t active.'); end if;
  if coalesce(trim(p_proof), '') = '' then return jsonb_build_object('error', 'Tell HQ what you did.'); end if;
  insert into mission_submissions(santa_id, mission_n, proof, status, at) values (a.id, p_n, left(p_proof, 600), 'pending', now())
  on conflict (santa_id, mission_n) do update
    set proof = excluded.proof, at = now(),
        status = case when mission_submissions.status = 'approved' then 'approved' else 'pending' end;
  return agent_game(p_code);
end $$;

create or replace function public.agent_unlock(p_code text, p_idx int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants; c jsonb;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  if not (exists (select 1 from guesses where santa_id = a.id and correct) or (select count(*) from guesses where santa_id = a.id and not correct) >= 2) then
    return jsonb_build_object('error', 'Identify your target first.');
  end if;
  if p_idx is null or p_idx not between 1 and 3 then return jsonb_build_object('error', 'Pick a wish to unlock.'); end if;
  if exists (select 1 from unlocks where santa_id = a.id and idx = p_idx) then return agent_game(p_code); end if;
  c := _credits(a.id);
  if (c->>'available')::int < 1 then return jsonb_build_object('error', 'No unlocks left. Complete a mission to earn one.'); end if;
  insert into unlocks(santa_id, idx) values (a.id, p_idx) on conflict do nothing;
  return agent_game(p_code);
end $$;

create or replace function public.hq_overview(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  return jsonb_build_object(
    'settings', _public_settings(),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'team', p.team, 'code', p.code, 'gift_tag', p.gift_tag,
        'informant_optional', p.informant_optional,
        'about', i.about, 'submitted_at', i.submitted_at, 'updated_at', i.updated_at,
        'targets', (select jsonb_agg(tp.name order by t.slot) from informant_targets t join participants tp on tp.id = t.target_id where t.informant_id = p.id),
        'wishes', (select jsonb_agg(jsonb_build_object('idx', idx, 'item', item, 'hint', hint, 'link', link) order by idx) from wishes where participant_id = p.id)
      ) order by p.name)
      from participants p left join intake i on i.participant_id = p.id), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object('informant', ip.name, 'target', tp.name, 'answers', r.answers) order by tp.name, ip.name)
      from informant_reports r
      join participants ip on ip.id = r.informant_id
      join participants tp on tp.id = r.target_id), '[]'::jsonb)
  );
end $$;

create or replace function public.hq_assign_targets(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ids uuid[]; n int; i int;
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  if exists (select 1 from informant_reports where answers <> '{}'::jsonb) then
    return jsonb_build_object('error', 'Informant reports have already started. Reshuffling now would mix them up.');
  end if;
  select array_agg(id order by random()) into ids from participants;
  n := coalesce(array_length(ids, 1), 0);
  if n < 4 then return jsonb_build_object('error', 'Add at least four agents before assigning targets.'); end if;
  -- "where true": Supabase refuses a DELETE with no WHERE clause.
  delete from informant_targets where true;
  delete from informant_reports where true;
  for i in 1..n loop
    insert into informant_targets(informant_id, target_id, slot) values
      (ids[i], ids[(i % n) + 1], 1),
      (ids[i], ids[((i + 2) % n) + 1], 2);
  end loop;
  return hq_overview(p_pin);
end $$;

create or replace function public.hq_save_dossier(p_pin text, p_name text, p_l1 text, p_l2 text, p_l3 text, p_herring text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  select id into pid from participants where name = p_name;
  if pid is null then return jsonb_build_object('error', 'Unknown agent.'); end if;
  insert into dossiers(recipient_id, level1, level2, level3, herring, updated_at)
  values (pid, left(coalesce(p_l1,''),500), left(coalesce(p_l2,''),500), left(coalesce(p_l3,''),500), left(coalesce(p_herring,''),500), now())
  on conflict (recipient_id) do update set level1 = excluded.level1, level2 = excluded.level2, level3 = excluded.level3, herring = excluded.herring, updated_at = now();
  return hq_game(p_pin);
end $$;

create or replace function public.hq_seal_draw(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ids uuid[]; n int; i int;
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  if exists (select 1 from draws where opened_at is not null) then
    return jsonb_build_object('error', 'Someone has already opened their dossier, so the draw can''t be redone.');
  end if;
  select array_agg(id order by random()) into ids from participants;
  n := array_length(ids, 1);
  delete from draws where true;
  for i in 1..n loop
    insert into draws(santa_id, recipient_id) values (ids[i], ids[(i % n) + 1]);
  end loop;
  return hq_game(p_pin);
end $$;

create or replace function public.hq_save_mission(p_pin text, p_n int, p_title text, p_brief text, p_active boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  insert into missions(n, title, brief, active) values (p_n, left(p_title,120), left(p_brief,600), p_active)
  on conflict (n) do update set title = excluded.title, brief = excluded.brief, active = excluded.active;
  return hq_game(p_pin);
end $$;

create or replace function public.hq_review(p_pin text, p_id bigint, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  if p_status not in ('pending','approved','rejected') then return jsonb_build_object('error', 'Bad status.'); end if;
  update mission_submissions set status = p_status where id = p_id;
  return hq_game(p_pin);
end $$;

create or replace function public.hq_caught(p_pin text, p_name text, p_delta int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  select id into pid from participants where name = p_name;
  if pid is null then return jsonb_build_object('error', 'Unknown agent.'); end if;
  insert into penalties(santa_id, caught) values (pid, greatest(0, p_delta))
  on conflict (santa_id) do update set caught = greatest(0, penalties.caught + p_delta);
  return hq_game(p_pin);
end $$;
