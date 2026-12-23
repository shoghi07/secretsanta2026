-- Patch, 23 Dec 2026: run once in the Supabase SQL editor (project secretsanta2026).
-- Safe to run more than once. It adds two tables and six functions for badge voting,
-- and changes nothing that already exists. Nothing shows on agents' pages until
-- "Open voting" is pressed in HQ -> Badges.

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

revoke all on function public._badge_keys(), public.agent_badges(text), public.agent_vote_badge(text, text, text),
  public.hq_badges(text), public.hq_save_badges(text, jsonb), public.hq_clear_badges(text) from public, anon, authenticated;
grant execute on function public.agent_badges(text) to anon, authenticated;
grant execute on function public.agent_vote_badge(text, text, text) to anon, authenticated;
grant execute on function public.hq_badges(text) to anon, authenticated;
grant execute on function public.hq_save_badges(text, jsonb) to anon, authenticated;
grant execute on function public.hq_clear_badges(text) to anon, authenticated;

notify pgrst, 'reload schema';

-- Should return 6 and true.
select
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
     and proname in ('_badge_keys', 'agent_badges', 'agent_vote_badge', 'hq_badges', 'hq_save_badges', 'hq_clear_badges')) as functions,
  has_function_privilege('anon', 'public.agent_vote_badge(text, text, text)', 'execute')
    and not has_table_privilege('anon', 'public.badge_votes', 'select') as locked_down;
