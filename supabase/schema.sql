-- Operation North Pole · Secret Santa 2026
-- Full database schema, as it runs in the Supabase project `secretsanta2026` (ap-south-1).
-- Run this on an empty project, then run seed.example.sql with your own names and PIN.
--
-- Security model: every table has row level security turned on and no policies, and the
-- anon / authenticated roles have no table access. The app only calls the functions below.
-- Each one checks an agent code or the HQ PIN before reading or writing anything.
--
-- The live project also has three unused helpers from an earlier version (_agent, _check_admin,
-- _throttle). Nothing calls them and no role can execute them; they are left out of this file.

create extension if not exists pgcrypto with schema extensions;

-- ─── Tables ──────────────────────────────────────────────────────────────────

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  team text not null,
  code text not null unique,            -- login code, e.g. SNOW-EFGV
  gift_tag text unique,                 -- label for gifts, e.g. TAG-ZY9R (never the login code)
  informant_optional boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.settings (
  key text primary key,                 -- budget, intake_deadline, mystery_night, intake_open, phase,
  value text not null                   -- level3_released, guess_open, free_stamp, badges_open, reveal_badges, reveal_santas, admin_pin_hash
);

create table public.informant_targets (
  informant_id uuid not null references public.participants(id) on delete cascade,
  target_id uuid not null references public.participants(id) on delete cascade,
  slot int not null check (slot in (1,2)),
  primary key (informant_id, slot),
  unique (informant_id, target_id),
  check (informant_id <> target_id)
);

create table public.intake (
  participant_id uuid primary key references public.participants(id) on delete cascade,
  about jsonb not null default '{}'::jsonb,
  submitted_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.informant_reports (
  informant_id uuid not null references public.participants(id) on delete cascade,
  target_id uuid not null references public.participants(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (informant_id, target_id)
);

create table public.wishes (
  participant_id uuid not null references public.participants(id) on delete cascade,
  idx int not null check (idx between 1 and 3),
  item text not null default '',
  hint text not null default '',
  link text not null default '',
  primary key (participant_id, idx)
);

create table public.login_attempts (
  id bigserial primary key,
  kind text not null,                   -- 'agent' or 'admin'
  ok boolean not null,
  at timestamptz not null default now()
);

create table public.dossiers (
  recipient_id uuid primary key references public.participants(id) on delete cascade,
  level1 text not null default '',
  level2 text not null default '',
  level3 text not null default '',
  herring text not null default '',
  updated_at timestamptz not null default now()
);

create table public.draws (
  santa_id uuid primary key references public.participants(id) on delete cascade,
  recipient_id uuid not null unique references public.participants(id) on delete cascade,
  opened_at timestamptz,
  check (santa_id <> recipient_id)
);

create table public.guesses (
  id bigserial primary key,
  santa_id uuid not null references public.participants(id) on delete cascade,
  guess text not null,
  correct boolean not null,
  at timestamptz not null default now()
);

create table public.missions (
  n int primary key check (n between 1 and 5),
  title text not null default '',
  brief text not null default '',
  active boolean not null default false
);

create table public.mission_submissions (
  id bigserial primary key,
  santa_id uuid not null references public.participants(id) on delete cascade,
  mission_n int not null references public.missions(n) on delete cascade,
  proof text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  at timestamptz not null default now(),
  unique (santa_id, mission_n)
);

create table public.penalties (
  santa_id uuid primary key references public.participants(id) on delete cascade,
  caught int not null default 0
);

create table public.unlocks (
  santa_id uuid not null references public.participants(id) on delete cascade,
  idx int not null check (idx between 1 and 3),
  at timestamptz not null default now(),
  primary key (santa_id, idx)
);

alter table public.participants enable row level security;
alter table public.settings enable row level security;
alter table public.informant_targets enable row level security;
alter table public.intake enable row level security;
alter table public.informant_reports enable row level security;
alter table public.wishes enable row level security;
alter table public.login_attempts enable row level security;
alter table public.dossiers enable row level security;
alter table public.draws enable row level security;
alter table public.guesses enable row level security;
alter table public.missions enable row level security;
alter table public.mission_submissions enable row level security;
alter table public.penalties enable row level security;
alter table public.unlocks enable row level security;

-- ─── Internal helpers ───────────────────────────────────────────────────────
-- Failed logins return an error object instead of raising, so the attempt log is kept.

create or replace function public._throttled(p_kind text)
returns boolean language sql security definer set search_path = public as $$
  select (select count(*) from login_attempts where kind = p_kind and not ok and at > now() - interval '10 minutes') > 30;
$$;

create or replace function public._find_agent(p_code text)
returns participants language plpgsql security definer set search_path = public as $$
declare r participants;
begin
  select * into r from participants where code = upper(trim(coalesce(p_code,'')));
  if r.id is null then insert into login_attempts(kind, ok) values ('agent', false); end if;
  return r;
end $$;

create or replace function public._admin_ok(p_pin text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select value into h from settings where key = 'admin_pin_hash';
  if h is null or crypt(coalesce(p_pin,''), h) <> h then
    insert into login_attempts(kind, ok) values ('admin', false);
    return false;
  end if;
  return true;
end $$;

create or replace function public._public_settings()
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from settings where key <> 'admin_pin_hash';
$$;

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

-- ─── Agent: intake ──────────────────────────────────────────────────────────

create or replace function public.agent_get(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants; res jsonb;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent. Check your envelope.'); end if;
  select jsonb_build_object(
    'agent', jsonb_build_object('name', a.name, 'team', a.team, 'informant_optional', a.informant_optional),
    'settings', _public_settings(),
    'about', coalesce((select about from intake where participant_id = a.id), '{}'::jsonb),
    'submitted_at', (select submitted_at from intake where participant_id = a.id),
    'targets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', t.slot, 'name', p.name,
        'answers', coalesce(r.answers, '{}'::jsonb)) order by t.slot)
      from informant_targets t
      join participants p on p.id = t.target_id
      left join informant_reports r on r.informant_id = a.id and r.target_id = t.target_id
      where t.informant_id = a.id), '[]'::jsonb),
    'wishes', coalesce((
      select jsonb_agg(jsonb_build_object('idx', idx, 'item', item, 'hint', hint, 'link', link) order by idx)
      from wishes where participant_id = a.id), '[]'::jsonb)
  ) into res;
  return res;
end $$;

create or replace function public.agent_save(p_code text, p_about jsonb, p_reports jsonb, p_wishes jsonb, p_submit boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants; r jsonb; w jsonb; tgt uuid;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  if coalesce((select value from settings where key = 'intake_open'), 'true') <> 'true' then
    return jsonb_build_object('error', 'Intake is closed. Talk to HQ if you need to change something.');
  end if;

  insert into intake(participant_id, about, submitted_at, updated_at)
  values (a.id, coalesce(p_about, '{}'::jsonb), case when p_submit then now() end, now())
  on conflict (participant_id) do update
    set about = excluded.about,
        submitted_at = case when p_submit then now() else intake.submitted_at end,
        updated_at = now();

  for r in select * from jsonb_array_elements(coalesce(p_reports, '[]'::jsonb)) loop
    select target_id into tgt from informant_targets where informant_id = a.id and slot = (r->>'slot')::int;
    if tgt is not null then
      insert into informant_reports(informant_id, target_id, answers, updated_at)
      values (a.id, tgt, coalesce(r->'answers', '{}'::jsonb), now())
      on conflict (informant_id, target_id) do update set answers = excluded.answers, updated_at = now();
    end if;
  end loop;

  for w in select * from jsonb_array_elements(coalesce(p_wishes, '[]'::jsonb)) loop
    if (w->>'idx')::int between 1 and 3 then
      insert into wishes(participant_id, idx, item, hint, link)
      values (a.id, (w->>'idx')::int, left(coalesce(w->>'item',''), 300), left(coalesce(w->>'hint',''), 300), left(coalesce(w->>'link',''), 500))
      on conflict (participant_id, idx) do update set item = excluded.item, hint = excluded.hint, link = excluded.link;
    end if;
  end loop;

  return agent_get(p_code);
end $$;

-- ─── Agent: game hub ────────────────────────────────────────────────────────

create or replace function public.agent_game(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants; d draws; r participants; dos dossiers; wrong int; solved boolean; reveal boolean; st jsonb;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  st := _public_settings();
  select * into d from draws where santa_id = a.id;
  select * into r from participants where id = d.recipient_id;
  select * into dos from dossiers where recipient_id = d.recipient_id;
  wrong := (select count(*) from guesses where santa_id = a.id and not correct);
  solved := exists (select 1 from guesses where santa_id = a.id and correct);
  reveal := solved or wrong >= 2;

  return jsonb_build_object(
    'agent', jsonb_build_object('name', a.name, 'gift_tag', a.gift_tag),
    'settings', st,
    'sealed', d.santa_id is not null,
    'opened', d.opened_at is not null,
    'names', (select jsonb_agg(name order by name) from participants where id <> a.id),
    'dossier', case when d.opened_at is null then null else jsonb_build_object(
      'clues', (select jsonb_agg(c order by md5(a.id::text || c)) from unnest(array[dos.level1, dos.level2, dos.herring]) c where coalesce(c,'') <> ''),
      'level3', case when st->>'level3_released' = 'true' or wrong >= 1 then nullif(dos.level3, '') end
    ) end,
    'guess', jsonb_build_object('wrong', wrong, 'solved', solved, 'revealed', reveal, 'left', greatest(0, 2 - wrong),
      'last', (select guess from guesses where santa_id = a.id order by at desc limit 1)),
    'target', case when reveal and r.id is not null then jsonb_build_object(
      'name', r.name,
      'gift_tag', r.gift_tag,
      'hints', (select jsonb_agg(jsonb_build_object('idx', w.idx, 'hint', w.hint,
                  'item', case when u.idx is not null then w.item end,
                  'link', case when u.idx is not null then nullif(w.link,'') end) order by w.idx)
                from wishes w left join unlocks u on u.santa_id = a.id and u.idx = w.idx
                where w.participant_id = r.id and w.item <> '')
    ) end,
    'credits', _credits(a.id),
    'missions', (select jsonb_agg(jsonb_build_object('n', m.n, 'title', m.title, 'brief', m.brief,
                  'status', s.status, 'proof', s.proof) order by m.n)
                 from missions m left join mission_submissions s on s.mission_n = m.n and s.santa_id = a.id
                 where m.active),
    'my_santa', case when st->>'reveal_santas' = 'true' then (select p.name from draws x join participants p on p.id = x.santa_id where x.recipient_id = a.id) end
  );
end $$;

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

create or replace function public.agent_guess(p_code text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants; rname text; wrong int;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  if coalesce((select value from settings where key = 'guess_open'), 'false') <> 'true' then
    return jsonb_build_object('error', 'Guessing isn''t open yet. Watch for HQ''s signal.');
  end if;
  select p.name into rname from draws d join participants p on p.id = d.recipient_id where d.santa_id = a.id and d.opened_at is not null;
  if rname is null then return jsonb_build_object('error', 'Open your dossier first.'); end if;
  if exists (select 1 from guesses where santa_id = a.id and correct) then return agent_game(p_code); end if;
  wrong := (select count(*) from guesses where santa_id = a.id and not correct);
  if wrong >= 2 then return agent_game(p_code); end if;
  insert into guesses(santa_id, guess, correct) values (a.id, left(trim(p_name), 60), lower(trim(p_name)) = lower(rname));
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

-- ─── HQ (organisers, PIN-checked) ───────────────────────────────────────────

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

-- Shuffle everyone into a loop; each person informs on the people 1 and 3 places after them.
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

create or replace function public.hq_set_setting(p_pin text, p_key text, p_value text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  if p_key = 'admin_pin_hash' then return jsonb_build_object('error', 'Not allowed.'); end if;
  insert into settings(key, value) values (p_key, p_value)
  on conflict (key) do update set value = excluded.value;
  return hq_overview(p_pin);
end $$;

create or replace function public.hq_game(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  return jsonb_build_object(
    'sealed', exists (select 1 from draws),
    'dossiers', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'gift_tag', p.gift_tag,
        'level1', coalesce(d.level1,''), 'level2', coalesce(d.level2,''), 'level3', coalesce(d.level3,''), 'herring', coalesce(d.herring,'')) order by p.name)
      from participants p left join dossiers d on d.recipient_id = p.id), '[]'::jsonb),
    'santas', coalesce((select jsonb_agg(jsonb_build_object('name', p.name,
        'opened', d.opened_at is not null,
        'solved', exists (select 1 from guesses g where g.santa_id = p.id and g.correct),
        'wrong', (select count(*) from guesses g where g.santa_id = p.id and not g.correct),
        'credits', _credits(p.id)) order by p.name)
      from participants p left join draws d on d.santa_id = p.id), '[]'::jsonb),
    'missions', coalesce((select jsonb_agg(jsonb_build_object('n', n, 'title', title, 'brief', brief, 'active', active) order by n) from missions), '[]'::jsonb),
    'submissions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'santa', p.name, 'mission_n', s.mission_n,
        'proof', s.proof, 'status', s.status, 'at', s.at) order by s.status = 'pending' desc, s.at desc)
      from mission_submissions s join participants p on p.id = s.santa_id), '[]'::jsonb)
  );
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

-- ─── Badge voting ───────────────────────────────────────────────────────────
-- On Mystery Night everyone votes on the wrapped gifts, one gift per badge. Each gift then
-- wins exactly one badge, which goes to the Santa who gave it. A gift is stored as the agent
-- it is for. HQ sees totals by gift tag, never who voted for what. Voting is open while the
-- badges_open setting is 'true'. reveal_badges shows everyone the results by gift tag, and
-- Santas' names join them only once reveal_santas is on too.

create table if not exists public.badge_votes (
  voter_id uuid not null references public.participants(id) on delete cascade,
  badge text not null,
  gift_id uuid not null references public.participants(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (voter_id, badge)
);

create table if not exists public.badge_awards (
  badge text primary key,
  gift_id uuid not null unique references public.participants(id) on delete cascade
);

alter table public.badge_votes enable row level security;
alter table public.badge_awards enable row level security;
revoke all on public.badge_votes, public.badge_awards from public, anon, authenticated;

-- The same keys as BADGES in lib/badges.js.
create or replace function public._badge_keys()
returns text[] language sql immutable set search_path = public as $$
  select array['golden_fold', 'too_good_to_open', 'bow_down', 'handle_with_care', 'handmade_hero', 'santas_workshop',
               'fort_knox', 'master_of_disguise', 'wildcard', 'main_character', 'the_grin'];
$$;

create or replace function public.agent_badges(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants; is_open boolean; shown boolean; revealed boolean;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  is_open := exists (select 1 from settings where key = 'badges_open' and value = 'true');
  shown := exists (select 1 from settings where key = 'reveal_badges' and value = 'true');
  revealed := exists (select 1 from settings where key = 'reveal_santas' and value = 'true');
  return jsonb_build_object(
    'open', is_open,
    'tags', case when is_open then (select jsonb_agg(gift_tag order by gift_tag) from participants where gift_tag is not null) end,
    'votes', coalesce((select jsonb_object_agg(v.badge, p.gift_tag)
                       from badge_votes v join participants p on p.id = v.gift_id where v.voter_id = a.id), '{}'::jsonb),
    'results', case when shown then coalesce((
      select jsonb_agg(jsonb_build_object('badge', w.badge, 'tag', p.gift_tag, 'santa', case when revealed then s.name end))
      from badge_awards w
      join participants p on p.id = w.gift_id
      left join draws d on d.recipient_id = w.gift_id
      left join participants s on s.id = d.santa_id), '[]'::jsonb) end,
    'my_badge', case when shown and revealed then (select w.badge from badge_awards w join draws d on d.recipient_id = w.gift_id where d.santa_id = a.id) end
  );
end $$;

-- One gift per badge, saved as soon as it's picked. An empty tag clears the vote.
create or replace function public.agent_vote_badge(p_code text, p_badge text, p_tag text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a participants; gift uuid;
begin
  if _throttled('agent') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes and try again.'); end if;
  a := _find_agent(p_code);
  if a.id is null then return jsonb_build_object('error', 'That code doesn''t match any agent.'); end if;
  if not exists (select 1 from settings where key = 'badges_open' and value = 'true') then
    return jsonb_build_object('error', 'Voting is closed.');
  end if;
  if p_badge is null or not (p_badge = any (_badge_keys())) then return jsonb_build_object('error', 'Unknown badge.'); end if;
  if coalesce(p_tag, '') = '' then
    delete from badge_votes where voter_id = a.id and badge = p_badge;
    return agent_badges(p_code);
  end if;
  select id into gift from participants where gift_tag = p_tag;
  if gift is null then return jsonb_build_object('error', 'Unknown gift tag.'); end if;
  if exists (select 1 from draws where santa_id = a.id and recipient_id = gift) then
    return jsonb_build_object('error', 'You can''t vote for the gift you''re giving. Pick another one.');
  end if;
  insert into badge_votes(voter_id, badge, gift_id) values (a.id, p_badge, gift)
  on conflict (voter_id, badge) do update set gift_id = excluded.gift_id, at = now();
  return agent_badges(p_code);
end $$;

-- Totals stay hidden while voting is open, because organisers vote too.
create or replace function public.hq_badges(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare is_open boolean; revealed boolean;
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  is_open := exists (select 1 from settings where key = 'badges_open' and value = 'true');
  revealed := exists (select 1 from settings where key = 'reveal_santas' and value = 'true');
  return jsonb_build_object(
    'open', is_open,
    'tags', coalesce((select jsonb_agg(gift_tag order by gift_tag) from participants where gift_tag is not null), '[]'::jsonb),
    'voted', (select count(distinct voter_id) from badge_votes),
    'waiting', coalesce((select jsonb_agg(name order by name) from participants p
                         where not exists (select 1 from badge_votes v where v.voter_id = p.id)), '[]'::jsonb),
    'tally', case when is_open then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('badge', t.badge, 'tag', t.gift_tag, 'votes', t.votes))
      from (select v.badge, p.gift_tag, count(*) as votes
            from badge_votes v join participants p on p.id = v.gift_id group by v.badge, p.gift_tag) t), '[]'::jsonb) end,
    'awards', coalesce((
      select jsonb_agg(jsonb_build_object('badge', w.badge, 'tag', p.gift_tag, 'santa', case when revealed then s.name end))
      from badge_awards w
      join participants p on p.id = w.gift_id
      left join draws d on d.recipient_id = w.gift_id
      left join participants s on s.id = d.santa_id), '[]'::jsonb)
  );
end $$;

-- Saves the full set of results at once: {"golden_fold": "TAG-...", ...}
create or replace function public.hq_save_badges(p_pin text, p_awards jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare total int; matched int;
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  if exists (select 1 from settings where key = 'badges_open' and value = 'true') then
    return jsonb_build_object('error', 'Close voting before saving the results.');
  end if;
  select count(*) into total from jsonb_each_text(coalesce(p_awards, '{}'::jsonb));
  select count(distinct p.id) into matched
  from jsonb_each_text(coalesce(p_awards, '{}'::jsonb)) e
  join participants p on p.gift_tag = e.value
  where e.key = any (_badge_keys());
  if total = 0 or matched <> total then
    return jsonb_build_object('error', 'Each badge needs its own gift. Check the list and save again.');
  end if;
  delete from badge_awards where true;
  insert into badge_awards(badge, gift_id)
  select e.key, p.id from jsonb_each_text(p_awards) e join participants p on p.gift_tag = e.value;
  return hq_badges(p_pin);
end $$;

-- Wipes every vote and result, for clearing up after a test.
create or replace function public.hq_clear_badges(p_pin text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if _throttled('admin') then return jsonb_build_object('error', 'Too many attempts. Wait a few minutes.'); end if;
  if not _admin_ok(p_pin) then return jsonb_build_object('error', 'Wrong HQ PIN.'); end if;
  delete from badge_votes where true;
  delete from badge_awards where true;
  return hq_badges(p_pin);
end $$;

-- ─── Permissions ─────────────────────────────────────────────────────────────

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;

revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.agent_get(text) to anon, authenticated;
grant execute on function public.agent_save(text, jsonb, jsonb, jsonb, boolean) to anon, authenticated;
grant execute on function public.agent_game(text) to anon, authenticated;
grant execute on function public.agent_open_dossier(text) to anon, authenticated;
grant execute on function public.agent_guess(text, text) to anon, authenticated;
grant execute on function public.agent_submit_mission(text, int, text) to anon, authenticated;
grant execute on function public.agent_unlock(text, int) to anon, authenticated;
grant execute on function public.hq_overview(text) to anon, authenticated;
grant execute on function public.hq_assign_targets(text) to anon, authenticated;
grant execute on function public.hq_set_setting(text, text, text) to anon, authenticated;
grant execute on function public.hq_game(text) to anon, authenticated;
grant execute on function public.hq_save_dossier(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.hq_seal_draw(text) to anon, authenticated;
grant execute on function public.hq_save_mission(text, int, text, text, boolean) to anon, authenticated;
grant execute on function public.hq_review(text, bigint, text) to anon, authenticated;
grant execute on function public.hq_caught(text, text, int) to anon, authenticated;
grant execute on function public.agent_badges(text) to anon, authenticated;
grant execute on function public.agent_vote_badge(text, text, text) to anon, authenticated;
grant execute on function public.hq_badges(text) to anon, authenticated;
grant execute on function public.hq_save_badges(text, jsonb) to anon, authenticated;
grant execute on function public.hq_clear_badges(text) to anon, authenticated;
