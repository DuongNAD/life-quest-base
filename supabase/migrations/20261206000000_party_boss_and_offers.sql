-- =====================================================================
-- LifeQuest · Party Boss Raid & Teammate Quest Assignment
--   - Boss Tổ Đội (mini / weekly): gắn trực tiếp Nghề nghiệp + Trang bị
--     đã mua vào sát thương & nội tại phối hợp (Class Synergy).
--   - Giao Quest cho bạn bè / cả tổ đội (`party_quest_offers`):
--     đồng thuận Nhận/Từ chối, chống spam (tối đa 3/ngày/người, khóa độ khó
--     <= hard), hoàn thành cộng Combo +25% sát thương lên Boss Tổ Đội.
--   - Mở rộng `get_party_board`: hiện trang bị đang mặc (tôn trọng
--     `share_character`) và `allow_quest_assign`.
-- =====================================================================

-- ---------- 1. Mở rộng share_settings & app_events -------------------

alter table public.share_settings
  add column if not exists allow_quest_assign boolean not null default true;

do $$
declare v_con text;
begin
  select c.conname into v_con
  from pg_constraint c
  where c.conrelid = 'public.app_events'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%party_connected%';
  if v_con is not null then
    execute format('alter table public.app_events drop constraint %I', v_con);
  end if;
end $$;

alter table public.app_events
  add constraint app_events_name_check check (name in (
    'app_open', 'party_created', 'party_joined', 'party_connected',
    'board_viewed', 'invite_created', 'cheer_sent', 'nudge_sent',
    'moment_uploaded', 'streak_recovered', 'streak_vouched', 'weekly_badge_earned',
    'boss_attacked', 'boss_defeated', 'quest_offered', 'quest_offer_accepted'
  ));

-- ---------- 2. Bảng Boss Tổ Đội & Nhật ký đánh Boss ------------------

create table if not exists public.party_bosses (
  id                   uuid primary key default gen_random_uuid(),
  party_id             uuid not null references public.parties(id) on delete cascade,
  week_start           date not null,
  boss_key             text not null check (
    boss_key in ('ash_warden', 'mire_hydra', 'iron_colossus', 'storm_drake', 'night_archon')
  ),
  tier                 text not null default 'weekly' check (tier in ('mini', 'weekly')),
  max_hp               int  not null check (max_hp between 100 and 5000),
  current_hp           int  not null check (current_hp >= 0),
  shield_stacks        int  not null default 0 check (shield_stacks >= 0),
  mage_empower_pending boolean not null default false,
  mage_empower_by      uuid references auth.users(id) on delete set null,
  status               text not null default 'active' check (status in ('active', 'defeated')),
  gold_reward          int  not null default 60 check (gold_reward >= 0),
  defeated_at          timestamptz,
  created_at           timestamptz not null default now(),
  unique (party_id, week_start)
);
create index if not exists party_bosses_party_week_idx
  on public.party_bosses (party_id, week_start desc);

create table if not exists public.party_boss_attacks (
  id              bigint generated always as identity primary key,
  boss_id         uuid not null references public.party_bosses(id) on delete cascade,
  party_id        uuid not null references public.parties(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  day             date not null,
  attack_kind     text not null check (attack_kind in ('basic', 'skill')),
  class_id        text,
  weapon_item_id  text,
  damage          int  not null check (damage >= 1),
  is_crit         boolean not null default false,
  synergy_tag     text check (
    synergy_tag is null or synergy_tag in (
      'warrior_guard', 'mage_empower', 'assassin_crit', 'ranger_streak', 'mage_combo'
    )
  ),
  delegated_combo boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists party_boss_attacks_boss_idx
  on public.party_boss_attacks (boss_id, created_at desc);
create index if not exists party_boss_attacks_user_day_idx
  on public.party_boss_attacks (party_id, user_id, day);

-- ---------- 3. Bảng Giao Quest cho đồng đội --------------------------

create table if not exists public.party_quest_offers (
  id                uuid primary key default gen_random_uuid(),
  party_id          uuid not null references public.parties(id) on delete cascade,
  from_user_id      uuid not null references auth.users(id) on delete cascade,
  to_user_id        uuid not null references auth.users(id) on delete cascade,
  title             text not null check (char_length(btrim(title)) between 1 and 80),
  description       text not null default '' check (char_length(description) <= 240),
  category          text not null check (
    category in (
      'health', 'fitness', 'learning', 'work',
      'mindfulness', 'social', 'creative', 'exploration', 'home'
    )
  ),
  difficulty        text not null check (difficulty in ('trivial', 'easy', 'normal', 'hard')),
  due_on            date,
  status            text not null default 'pending' check (
    status in ('pending', 'accepted', 'declined', 'completed')
  ),
  accepted_quest_id uuid references public.quests(id) on delete set null,
  created_at        timestamptz not null default now(),
  responded_at      timestamptz,
  completed_at      timestamptz,
  check (from_user_id <> to_user_id)
);
create index if not exists party_quest_offers_to_idx
  on public.party_quest_offers (party_id, to_user_id, status, created_at desc);
create index if not exists party_quest_offers_from_idx
  on public.party_quest_offers (party_id, from_user_id, created_at desc);
create index if not exists party_quest_offers_quest_idx
  on public.party_quest_offers (accepted_quest_id)
  where accepted_quest_id is not null;

-- ---------- 4. RLS & Thu hồi quyền ghi trực tiếp ---------------------

alter table public.party_bosses       enable row level security;
alter table public.party_boss_attacks enable row level security;
alter table public.party_quest_offers enable row level security;

revoke all on public.party_bosses       from public, anon, authenticated;
revoke all on public.party_boss_attacks from public, anon, authenticated;
revoke all on public.party_quest_offers from public, anon, authenticated;

grant select on public.party_bosses       to authenticated;
grant select on public.party_boss_attacks to authenticated;
grant select on public.party_quest_offers to authenticated;

drop policy if exists party_bosses_select on public.party_bosses;
create policy party_bosses_select on public.party_bosses
  for select using (public.is_party_member(party_id));

drop policy if exists party_boss_attacks_select on public.party_boss_attacks;
create policy party_boss_attacks_select on public.party_boss_attacks
  for select using (public.is_party_member(party_id));

drop policy if exists party_quest_offers_select on public.party_quest_offers;
create policy party_quest_offers_select on public.party_quest_offers
  for select using (
    public.is_party_member(party_id)
    and (from_user_id = auth.uid() or to_user_id = auth.uid())
  );

-- ---------- 5. Trigger khi hoàn thành quest do đồng đội giao ---------

create or replace function public.trg_quest_completion_offer_done()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_offer record;
begin
  for v_offer in
    update public.party_quest_offers
    set status = 'completed',
        completed_at = now()
    where accepted_quest_id = new.quest_id
      and to_user_id = new.player_id
      and status = 'accepted'
    returning party_id
  loop
    insert into public.party_pings (party_id) values (v_offer.party_id);
  end loop;
  return new;
end $$;

drop trigger if exists quest_completion_offer_done_trigger on public.quest_completions;
create trigger quest_completion_offer_done_trigger
  after insert on public.quest_completions
  for each row
  execute function public.trg_quest_completion_offer_done();

-- ---------- 6. Nâng cấp get_party_board (thêm trang bị & allow_quest_assign) --

drop function if exists public.get_party_board(uuid);

create or replace function public.get_party_board(p_party uuid)
returns table (
  user_id             uuid,
  nickname            text,
  is_me               boolean,
  class_id            text,
  level               int,
  today_done          int,
  week_active_days    int,
  week_done           int,
  week_rank           int,
  streak_days         int,
  can_recover_streak  boolean,
  can_be_vouched      boolean,
  today_moment_path   text,
  today_cheer_count   int,
  allow_nudges        boolean,
  nudged_by_me_today  boolean,
  weapon_item_id      text,
  armor_item_id       text,
  accessory_item_id   text,
  allow_quest_assign  boolean
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid    uuid := public._require_uid();
  v_today  date := public.lq_today();
  v_season text := public.lq_active_season_key(v_today);
begin
  if not exists (select 1 from public.party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
  with daily as (
    select l.user_id, l.day,
           least(count(*), 10) as done
    from public.quest_progress_log l
    join public.party_members m on m.user_id = l.user_id and m.party_id = p_party
    where l.party_id = p_party
      and l.day >= public.lq_week_start()
    group by l.user_id, l.day
  ), agg as (
    select m.user_id,
           m.nickname,
           c.class_id,
           c.level,
           eq.weapon_item_id,
           eq.armor_item_id,
           eq.accessory_item_id,
           coalesce(sum(d.done) filter (where d.day = v_today), 0)::int as today_done,
           count(d.day)::int                                            as week_active_days,
           coalesce(sum(d.done), 0)::int                                as week_done
    from public.party_members m
    left join public.characters c on c.player_id = m.user_id
    left join public.equipment eq on eq.player_id = m.user_id
    left join daily d on d.user_id = m.user_id
    where m.party_id = p_party
    group by m.user_id, m.nickname, c.class_id, c.level,
             eq.weapon_item_id, eq.armor_item_id, eq.accessory_item_id
  ), streaks as (
    select st.user_id,
           case
             when st.last_active_day >= v_today - 1 then st.current_streak
             else 0
           end as active_streak,
           case
             when st.season_key = v_season then st.recoveries_left
             else 1
           end as eff_recoveries,
           (st.current_streak > 0 and st.last_active_day = v_today - 2) as missed_yesterday,
           (st.vouched_season is not distinct from v_season) as already_vouched
    from public.party_streaks st
    where st.party_id = p_party
  ), moments as (
    select pm.user_id, pm.storage_path
    from public.party_moments pm
    where pm.party_id = p_party
      and pm.day = v_today
      and pm.expires_at > now()
  ), cheers as (
    select r.to_user_id as user_id, count(*)::int as cnt
    from public.party_reactions r
    where r.party_id = p_party
      and r.day = v_today
      and r.kind = 'cheer'
    group by r.to_user_id
  ), my_nudges as (
    select r.to_user_id as user_id
    from public.party_reactions r
    where r.party_id = p_party
      and r.day = v_today
      and r.kind = 'nudge'
      and r.from_user_id = v_uid
  ), vis as (
    select a.*,
           a.user_id = v_uid                                            as me,
           coalesce(s.share_today, true)                                as s_today,
           coalesce(s.share_week, true)                                 as s_week,
           coalesce(s.share_character, true)                            as s_char,
           coalesce(s.share_streak, true)                               as s_streak,
           coalesce(s.allow_nudges, true)                               as s_nudges,
           coalesce(s.allow_quest_assign, true)                         as s_assign,
           coalesce(s.show_rank, true) and coalesce(s.share_week, true) as in_rank,
           coalesce(st.active_streak, 0)                                as active_streak,
           coalesce(st.missed_yesterday and st.eff_recoveries > 0, false) as can_rec,
           coalesce(st.missed_yesterday and st.eff_recoveries = 0 and not st.already_vouched, false) as can_vouch,
           mo.storage_path                                              as moment_path,
           coalesce(ch.cnt, 0)                                          as cheer_cnt,
           (mn.user_id is not null)                                     as nudged_me
    from agg a
    left join public.share_settings s on s.user_id = a.user_id
    left join streaks st on st.user_id = a.user_id
    left join moments mo on mo.user_id = a.user_id
    left join cheers ch on ch.user_id = a.user_id
    left join my_nudges mn on mn.user_id = a.user_id
  ), ranked as (
    select v.*,
           case when v.in_rank then
             (rank() over (partition by v.in_rank
                           order by v.week_active_days desc, v.week_done desc))::int
           end as r
    from vis v
  )
  select x.user_id,
         x.nickname,
         x.me,
         case when x.me or x.s_char   then x.class_id end,
         case when x.me or x.s_char   then x.level end,
         case when x.me or x.s_today  then x.today_done end,
         case when x.me or x.s_week   then x.week_active_days end,
         case when x.me or x.s_week   then x.week_done end,
         x.r,
         case when x.me or x.s_streak then x.active_streak end,
         case when x.me then x.can_rec else false end,
         case when (not x.me) and x.s_streak then x.can_vouch else false end,
         case when x.me or x.s_today  then x.moment_path end,
         x.cheer_cnt,
         x.s_nudges,
         x.nudged_me,
         case when x.me or x.s_char   then x.weapon_item_id end,
         case when x.me or x.s_char   then x.armor_item_id end,
         case when x.me or x.s_char   then x.accessory_item_id end,
         x.s_assign
  from ranked x
  order by x.r nulls last, x.nickname;
end $$;

-- ---------- 7. RPC Boss Tổ Đội (SECURITY DEFINER) --------------------

create or replace function public._ensure_party_boss(p_party uuid)
returns public.party_bosses language plpgsql security definer set search_path = public as $$
declare
  v_week         date := public.lq_week_start();
  v_boss         public.party_bosses;
  v_member_count int;
  v_boss_keys    text[] := array['ash_warden', 'mire_hydra', 'iron_colossus', 'storm_drake', 'night_archon'];
  v_boss_key     text;
  v_tier         text;
  v_max_hp       int;
  v_gold_reward  int;
begin
  select * into v_boss
  from public.party_bosses
  where party_id = p_party and week_start = v_week;

  if found then
    return v_boss;
  end if;

  select greatest(1, count(*))::int into v_member_count
  from public.party_members
  where party_id = p_party;

  v_boss_key := v_boss_keys[1 + (extract(week from v_week)::int % 5)];
  v_tier := case when v_member_count <= 2 then 'mini' else 'weekly' end;
  v_max_hp := case
    when v_member_count <= 2 then greatest(220, v_member_count * 180)
    else least(5000, greatest(360, v_member_count * 240))
  end;
  v_gold_reward := 50 + v_member_count * 15;

  insert into public.party_bosses (
    party_id, week_start, boss_key, tier, max_hp, current_hp, gold_reward
  ) values (
    p_party, v_week, v_boss_key, v_tier, v_max_hp, v_max_hp, v_gold_reward
  )
  on conflict (party_id, week_start) do nothing;

  select * into v_boss
  from public.party_bosses
  where party_id = p_party and week_start = v_week;

  return v_boss;
end $$;

create or replace function public.get_party_boss_state(p_party uuid)
returns table (
  boss_id                    uuid,
  party_id                   uuid,
  week_start                 date,
  boss_key                   text,
  tier                       text,
  max_hp                     int,
  current_hp                 int,
  shield_stacks              int,
  mage_empower_pending       boolean,
  mage_empower_by            uuid,
  mage_empower_from_nickname text,
  status                     text,
  gold_reward                int,
  defeated_at                timestamptz,
  earned_today               int,
  used_today                 int,
  charges_left               int,
  my_damage_dealt            int,
  my_damage_cap              int,
  has_delegated_combo        boolean
) language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid               uuid := public._require_uid();
  v_today             date := public.lq_today();
  v_boss              public.party_bosses;
  v_earned_today      int;
  v_used_today        int;
  v_my_damage         int;
  v_damage_cap        int;
  v_completed_offers  int;
  v_used_combos       int;
  v_empower_nick      text;
begin
  if not public.is_party_member(p_party) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  v_boss := public._ensure_party_boss(p_party);

  select least(3, count(*))::int into v_earned_today
  from public.quest_progress_log l
  where l.party_id = p_party
    and l.user_id = v_uid
    and l.day = v_today;

  select count(*)::int into v_used_today
  from public.party_boss_attacks a
  where a.boss_id = v_boss.id
    and a.user_id = v_uid
    and a.day = v_today;

  select coalesce(sum(a.damage), 0)::int into v_my_damage
  from public.party_boss_attacks a
  where a.boss_id = v_boss.id
    and a.user_id = v_uid;

  v_damage_cap := ceil(v_boss.max_hp * 0.40)::int;

  select count(*)::int into v_completed_offers
  from public.party_quest_offers o
  where o.party_id = p_party
    and o.to_user_id = v_uid
    and o.status = 'completed'
    and o.completed_at is not null
    and (o.completed_at at time zone 'Asia/Ho_Chi_Minh')::date = v_today;

  select count(*)::int into v_used_combos
  from public.party_boss_attacks a
  where a.boss_id = v_boss.id
    and a.user_id = v_uid
    and a.day = v_today
    and a.delegated_combo = true;

  if v_boss.mage_empower_pending and v_boss.mage_empower_by is not null then
    select pm.nickname into v_empower_nick
    from public.party_members pm
    where pm.party_id = p_party and pm.user_id = v_boss.mage_empower_by;
  end if;

  return query select
    v_boss.id,
    v_boss.party_id,
    v_boss.week_start,
    v_boss.boss_key,
    v_boss.tier,
    v_boss.max_hp,
    v_boss.current_hp,
    v_boss.shield_stacks,
    v_boss.mage_empower_pending,
    v_boss.mage_empower_by,
    v_empower_nick,
    v_boss.status,
    v_boss.gold_reward,
    v_boss.defeated_at,
    v_earned_today,
    v_used_today,
    greatest(0, v_earned_today - v_used_today),
    v_my_damage,
    v_damage_cap,
    (v_completed_offers > v_used_combos);
end $$;

create or replace function public.get_party_boss_attacks(
  p_party uuid,
  p_limit int default 12
) returns table (
  id              bigint,
  user_id         uuid,
  nickname        text,
  attack_kind     text,
  class_id        text,
  weapon_item_id  text,
  damage          int,
  is_crit         boolean,
  synergy_tag     text,
  delegated_combo boolean,
  created_at      timestamptz
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid     uuid := public._require_uid();
  v_week    date := public.lq_week_start();
  v_boss_id uuid;
begin
  if not public.is_party_member(p_party) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  select b.id into v_boss_id
  from public.party_bosses b
  where b.party_id = p_party and b.week_start = v_week;

  if v_boss_id is null then
    return;
  end if;

  return query
  select a.id,
         a.user_id,
         coalesce(pm.nickname, 'Adventurer'),
         a.attack_kind,
         a.class_id,
         a.weapon_item_id,
         a.damage,
         a.is_crit,
         a.synergy_tag,
         a.delegated_combo,
         a.created_at
  from public.party_boss_attacks a
  left join public.party_members pm
    on pm.party_id = a.party_id and pm.user_id = a.user_id
  where a.boss_id = v_boss_id
  order by a.created_at desc, a.id desc
  limit greatest(1, least(coalesce(p_limit, 12), 30));
end $$;

create or replace function public.strike_party_boss(
  p_party       uuid,
  p_attack_kind text default 'basic'
) returns table (
  damage            int,
  is_crit           boolean,
  synergy_tag       text,
  delegated_combo   boolean,
  boss_remaining_hp int,
  boss_defeated     boolean,
  gold_awarded      int
) language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid               uuid := public._require_uid();
  v_today             date := public.lq_today();
  v_boss              public.party_bosses;
  v_earned_today      int;
  v_used_today        int;
  v_my_damage         int;
  v_damage_cap        int;
  v_char              record;
  v_weapon_id         text;
  v_armor_id          text;
  v_accessory_id      text;
  v_str               int := 5;
  v_vit               int := 5;
  v_int               int := 5;
  v_agi               int := 5;
  v_wis               int := 5;
  v_bonus_str         int := 0;
  v_bonus_vit         int := 0;
  v_bonus_int         int := 0;
  v_bonus_agi         int := 0;
  v_bonus_wis         int := 0;
  v_level             int := 1;
  v_class             text := 'warrior';
  v_gear_power        int := 0;
  v_streak            int := 0;
  v_base_damage       numeric;
  v_damage            int;
  v_is_crit           boolean := false;
  v_synergy           text := null;
  v_completed_offers  int := 0;
  v_used_combos       int := 0;
  v_delegated_combo   boolean := false;
  v_next_empower      boolean;
  v_next_empower_by   uuid;
  v_next_shields      int;
  v_remaining_hp      int;
  v_defeated          boolean := false;
  v_gold_awarded      int := 0;
  v_contributor       record;
begin
  if not public.is_party_member(p_party) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  if p_attack_kind not in ('basic', 'skill') then
    raise exception 'invalid_attack_kind' using errcode = '22023';
  end if;

  v_boss := public._ensure_party_boss(p_party);
  select * into v_boss
  from public.party_bosses
  where id = v_boss.id
  for update;

  if v_boss.status <> 'active' or v_boss.current_hp <= 0 then
    raise exception 'boss_already_defeated' using errcode = 'P0001';
  end if;

  select least(3, count(*))::int into v_earned_today
  from public.quest_progress_log l
  where l.party_id = p_party
    and l.user_id = v_uid
    and l.day = v_today;

  select count(*)::int into v_used_today
  from public.party_boss_attacks a
  where a.boss_id = v_boss.id
    and a.user_id = v_uid
    and a.day = v_today;

  if v_used_today >= v_earned_today then
    raise exception 'no_boss_charges' using errcode = 'P0001';
  end if;

  select coalesce(sum(a.damage), 0)::int into v_my_damage
  from public.party_boss_attacks a
  where a.boss_id = v_boss.id
    and a.user_id = v_uid;

  v_damage_cap := ceil(v_boss.max_hp * 0.40)::int;
  if v_my_damage >= v_damage_cap then
    raise exception 'boss_cap_reached' using errcode = 'P0001';
  end if;

  -- Đọc chỉ số nhân vật & trang bị phía máy chủ (client không tự truyền damage)
  select c.class_id, c.level, c.strength, c.vitality, c.intelligence, c.agility, c.wisdom
  into v_char
  from public.characters c
  where c.player_id = v_uid;

  if found then
    v_class := coalesce(v_char.class_id, 'warrior');
    v_level := greatest(1, coalesce(v_char.level, 1));
    v_str   := coalesce(v_char.strength, 5);
    v_vit   := coalesce(v_char.vitality, 5);
    v_int   := coalesce(v_char.intelligence, 5);
    v_agi   := coalesce(v_char.agility, 5);
    v_wis   := coalesce(v_char.wisdom, 5);
  end if;

  select eq.weapon_item_id, eq.armor_item_id, eq.accessory_item_id
  into v_weapon_id, v_armor_id, v_accessory_id
  from public.equipment eq
  where eq.player_id = v_uid;

  select
    coalesce(sum(i.strength_bonus), 0)::int,
    coalesce(sum(i.vitality_bonus), 0)::int,
    coalesce(sum(i.intelligence_bonus), 0)::int,
    coalesce(sum(i.agility_bonus), 0)::int,
    coalesce(sum(i.wisdom_bonus), 0)::int
  into
    v_bonus_str, v_bonus_vit, v_bonus_int, v_bonus_agi, v_bonus_wis
  from public.items i
  where i.id in (v_weapon_id, v_armor_id, v_accessory_id);

  v_str := v_str + coalesce(v_bonus_str, 0);
  v_vit := v_vit + coalesce(v_bonus_vit, 0);
  v_int := v_int + coalesce(v_bonus_int, 0);
  v_agi := v_agi + coalesce(v_bonus_agi, 0);
  v_wis := v_wis + coalesce(v_bonus_wis, 0);
  v_gear_power := coalesce(v_bonus_str, 0) + coalesce(v_bonus_vit, 0)
                + coalesce(v_bonus_int, 0) + coalesce(v_bonus_agi, 0) + coalesce(v_bonus_wis, 0);

  -- Đọc chuỗi hiện tại (cho nội tại Ranger)
  select case when st.last_active_day >= v_today - 1 then st.current_streak else 0 end
  into v_streak
  from public.party_streaks st
  where st.party_id = p_party and st.user_id = v_uid;
  v_streak := coalesce(v_streak, 0);

  if v_class = 'mage' then
    v_base_damage := 18 + v_int * 2 + v_wis + v_gear_power * 2 + v_level * 2;
  elsif v_class = 'assassin' or v_class = 'rogue' then
    v_base_damage := 18 + v_agi * 2 + v_str + v_gear_power * 2 + v_level * 2;
  elsif v_class = 'ranger' then
    v_base_damage := 18 + v_agi * 2 + v_wis + v_gear_power * 2 + v_level * 2;
  else
    v_base_damage := 18 + v_str * 2 + v_vit + v_gear_power * 2 + v_level * 2;
  end if;

  v_next_empower := v_boss.mage_empower_pending;
  v_next_empower_by := v_boss.mage_empower_by;
  v_next_shields := v_boss.shield_stacks;

  -- Tiêu thụ ấn Tụ Năng của đồng đội Mage (+20% sát thương)
  if v_boss.mage_empower_pending and v_boss.mage_empower_by is distinct from v_uid then
    v_base_damage := v_base_damage * 1.20;
    v_next_empower := false;
    v_next_empower_by := null;
    v_synergy := 'mage_combo';
  end if;

  -- Kỹ năng riêng theo Nghề nghiệp
  if p_attack_kind = 'skill' then
    if v_class = 'mage' then
      v_base_damage := v_base_damage * 1.10;
      v_next_empower := true;
      v_next_empower_by := v_uid;
      v_synergy := 'mage_empower';
    elsif v_class = 'assassin' or v_class = 'rogue' then
      v_base_damage := v_base_damage * 1.50;
      v_is_crit := true;
      v_synergy := 'assassin_crit';
    elsif v_class = 'ranger' then
      v_base_damage := v_base_damage * (1.0 + least(30, v_streak * 10) / 100.0);
      v_synergy := 'ranger_streak';
    else
      v_base_damage := v_base_damage * 1.15;
      v_next_shields := v_next_shields + 1;
      v_synergy := 'warrior_guard';
    end if;
  end if;

  -- Combo +25% nếu người chơi vừa hoàn thành quest do đồng đội giao hôm nay
  select count(*)::int into v_completed_offers
  from public.party_quest_offers o
  where o.party_id = p_party
    and o.to_user_id = v_uid
    and o.status = 'completed'
    and o.completed_at is not null
    and (o.completed_at at time zone 'Asia/Ho_Chi_Minh')::date = v_today;

  select count(*)::int into v_used_combos
  from public.party_boss_attacks a
  where a.boss_id = v_boss.id
    and a.user_id = v_uid
    and a.day = v_today
    and a.delegated_combo = true;

  if v_completed_offers > v_used_combos then
    v_base_damage := v_base_damage * 1.25;
    v_delegated_combo := true;
  end if;

  v_damage := greatest(1, least(round(v_base_damage)::int, v_damage_cap - v_my_damage, v_boss.current_hp));
  v_remaining_hp := greatest(0, v_boss.current_hp - v_damage);
  v_defeated := (v_remaining_hp = 0);

  insert into public.party_boss_attacks (
    boss_id, party_id, user_id, day, attack_kind, class_id, weapon_item_id,
    damage, is_crit, synergy_tag, delegated_combo
  ) values (
    v_boss.id, p_party, v_uid, v_today, p_attack_kind, v_class, v_weapon_id,
    v_damage, v_is_crit, v_synergy, v_delegated_combo
  );

  update public.party_bosses
  set current_hp = v_remaining_hp,
      shield_stacks = v_next_shields,
      mage_empower_pending = v_next_empower,
      mage_empower_by = v_next_empower_by,
      status = case when v_defeated then 'defeated' else 'active' end,
      defeated_at = case when v_defeated then now() else defeated_at end
  where id = v_boss.id;

  insert into public.app_events (user_id, name) values (v_uid, 'boss_attacked');

  if v_defeated then
    v_gold_awarded := v_boss.gold_reward;
    for v_contributor in
      select distinct a.user_id
      from public.party_boss_attacks a
      where a.boss_id = v_boss.id
    loop
      update public.players
      set gold = gold + v_boss.gold_reward,
          lifetime_gold_earned = lifetime_gold_earned + v_boss.gold_reward,
          updated_at = now()
      where id = v_contributor.user_id;

      perform public._award_seasonal_item(v_contributor.user_id, p_party, v_today, 'weekly');
      insert into public.app_events (user_id, name) values (v_contributor.user_id, 'boss_defeated');
    end loop;
  end if;

  insert into public.party_pings (party_id) values (p_party);

  return query select
    v_damage,
    v_is_crit,
    v_synergy,
    v_delegated_combo,
    v_remaining_hp,
    v_defeated,
    v_gold_awarded;
end $$;

-- ---------- 8. RPC Giao Quest cho đồng đội (SECURITY DEFINER) --------

create or replace function public.send_party_quest_offer(
  p_party       uuid,
  p_to_user     uuid,
  p_title       text,
  p_description text default '',
  p_category    text default 'learning',
  p_difficulty  text default 'normal',
  p_due_on      date default null
) returns int language plpgsql security definer set search_path = public as $$
declare
  v_uid        uuid := public._require_uid();
  v_today      date := public.lq_today();
  v_title      text := btrim(coalesce(p_title, ''));
  v_desc       text := btrim(coalesce(p_description, ''));
  v_allow      boolean;
  v_sent_today int;
  v_created    int := 0;
  v_member     record;
begin
  if not public.is_party_member(p_party) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  if char_length(v_title) < 1 or char_length(v_title) > 80 then
    raise exception 'offer_title_invalid' using errcode = '22023';
  end if;

  if char_length(v_desc) > 240 then
    v_desc := left(v_desc, 240);
  end if;

  if p_category not in (
    'health', 'fitness', 'learning', 'work',
    'mindfulness', 'social', 'creative', 'exploration', 'home'
  ) then
    raise exception 'category_invalid' using errcode = '22023';
  end if;

  if p_difficulty not in ('trivial', 'easy', 'normal', 'hard') then
    raise exception 'offer_difficulty_invalid' using errcode = '22023';
  end if;

  if p_to_user is not null then
    if p_to_user = v_uid then
      raise exception 'cannot_self_interact' using errcode = '22023';
    end if;

    if not exists (
      select 1 from public.party_members m
      where m.party_id = p_party and m.user_id = p_to_user
    ) then
      raise exception 'not_a_member' using errcode = '42501';
    end if;

    select coalesce(s.allow_quest_assign, true) into v_allow
    from public.share_settings s
    where s.user_id = p_to_user;
    if coalesce(v_allow, true) = false then
      raise exception 'quest_assign_disabled' using errcode = '42501';
    end if;

    select count(*)::int into v_sent_today
    from public.party_quest_offers o
    where o.party_id = p_party
      and o.from_user_id = v_uid
      and o.to_user_id = p_to_user
      and (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date = v_today;

    if v_sent_today >= 3 then
      raise exception 'offer_limit_reached' using errcode = 'P0001';
    end if;

    insert into public.party_quest_offers (
      party_id, from_user_id, to_user_id, title, description, category, difficulty, due_on
    ) values (
      p_party, v_uid, p_to_user, v_title, v_desc, p_category, p_difficulty, p_due_on
    );
    v_created := 1;
  else
    for v_member in
      select m.user_id
      from public.party_members m
      left join public.share_settings s on s.user_id = m.user_id
      where m.party_id = p_party
        and m.user_id <> v_uid
        and coalesce(s.allow_quest_assign, true) = true
    loop
      select count(*)::int into v_sent_today
      from public.party_quest_offers o
      where o.party_id = p_party
        and o.from_user_id = v_uid
        and o.to_user_id = v_member.user_id
        and (o.created_at at time zone 'Asia/Ho_Chi_Minh')::date = v_today;

      if v_sent_today < 3 then
        insert into public.party_quest_offers (
          party_id, from_user_id, to_user_id, title, description, category, difficulty, due_on
        ) values (
          p_party, v_uid, v_member.user_id, v_title, v_desc, p_category, p_difficulty, p_due_on
        );
        v_created := v_created + 1;
      end if;
    end loop;

    if v_created = 0 then
      raise exception 'no_eligible_teammates' using errcode = 'P0001';
    end if;
  end if;

  insert into public.app_events (user_id, name) values (v_uid, 'quest_offered');
  insert into public.party_pings (party_id) values (p_party);
  return v_created;
end $$;

create or replace function public.list_party_quest_offers(p_party uuid)
returns table (
  id                uuid,
  party_id          uuid,
  from_user_id      uuid,
  from_nickname     text,
  to_user_id        uuid,
  to_nickname       text,
  is_incoming       boolean,
  title             text,
  description       text,
  category          text,
  difficulty        text,
  due_on            date,
  status            text,
  accepted_quest_id uuid,
  created_at        timestamptz,
  responded_at      timestamptz,
  completed_at      timestamptz
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid uuid := public._require_uid();
begin
  if not public.is_party_member(p_party) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  return query
  select o.id,
         o.party_id,
         o.from_user_id,
         coalesce(fm.nickname, 'Adventurer'),
         o.to_user_id,
         coalesce(tm.nickname, 'Adventurer'),
         (o.to_user_id = v_uid),
         o.title,
         o.description,
         o.category,
         o.difficulty,
         o.due_on,
         o.status,
         o.accepted_quest_id,
         o.created_at,
         o.responded_at,
         o.completed_at
  from public.party_quest_offers o
  left join public.party_members fm
    on fm.party_id = o.party_id and fm.user_id = o.from_user_id
  left join public.party_members tm
    on tm.party_id = o.party_id and tm.user_id = o.to_user_id
  where o.party_id = p_party
    and (o.to_user_id = v_uid or o.from_user_id = v_uid)
  order by
    case when o.to_user_id = v_uid and o.status = 'pending' then 0 else 1 end,
    o.created_at desc
  limit 20;
end $$;

create or replace function public.respond_party_quest_offer(
  p_offer_id uuid,
  p_accept   boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid           uuid := public._require_uid();
  v_offer         public.party_quest_offers;
  v_from_nickname text;
  v_exp           int;
  v_gold          int;
  v_quest_id      uuid;
  v_desc          text;
begin
  select * into v_offer
  from public.party_quest_offers
  where id = p_offer_id
  for update;

  if not found or v_offer.to_user_id <> v_uid or v_offer.status <> 'pending' then
    raise exception 'offer_not_found' using errcode = 'P0001';
  end if;

  if not public.is_party_member(v_offer.party_id) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  if not p_accept then
    update public.party_quest_offers
    set status = 'declined',
        responded_at = now()
    where id = p_offer_id;

    insert into public.party_pings (party_id) values (v_offer.party_id);
    return null;
  end if;

  select coalesce(pm.nickname, 'Teammate') into v_from_nickname
  from public.party_members pm
  where pm.party_id = v_offer.party_id and pm.user_id = v_offer.from_user_id;

  if v_offer.difficulty = 'trivial' then
    v_exp := 15; v_gold := 5;
  elsif v_offer.difficulty = 'easy' then
    v_exp := 35; v_gold := 15;
  elsif v_offer.difficulty = 'hard' then
    v_exp := 110; v_gold := 50;
  else
    v_exp := 65; v_gold := 30;
  end if;

  v_desc := case
    when char_length(btrim(v_offer.description)) > 0
      then '[' || v_from_nickname || '] ' || btrim(v_offer.description)
    else '[' || v_from_nickname || ']'
  end;

  insert into public.quests (
    player_id, title, description, category, difficulty, status,
    experience_reward, gold_reward, quest_type, due_on, recurrence,
    is_required, source
  ) values (
    v_uid, v_offer.title, v_desc, v_offer.category, v_offer.difficulty, 'active',
    v_exp, v_gold, 'side', v_offer.due_on, 'none',
    false, 'custom'
  ) returning id into v_quest_id;

  update public.party_quest_offers
  set status = 'accepted',
      accepted_quest_id = v_quest_id,
      responded_at = now()
  where id = p_offer_id;

  insert into public.app_events (user_id, name) values (v_uid, 'quest_offer_accepted');
  insert into public.party_pings (party_id) values (v_offer.party_id);
  return v_quest_id;
end $$;

-- ---------- 9. Phân quyền thực thi hàm -------------------------------

revoke all on function public._ensure_party_boss(uuid) from public, anon, authenticated;
revoke all on function public.trg_quest_completion_offer_done() from public, anon, authenticated;

revoke all on function public.get_party_board(uuid) from public;
revoke all on function public.get_party_boss_state(uuid) from public;
revoke all on function public.get_party_boss_attacks(uuid, int) from public;
revoke all on function public.strike_party_boss(uuid, text) from public;
revoke all on function public.send_party_quest_offer(uuid, uuid, text, text, text, text, date) from public;
revoke all on function public.list_party_quest_offers(uuid) from public;
revoke all on function public.respond_party_quest_offer(uuid, boolean) from public;

grant execute on function public.get_party_board(uuid) to authenticated;
grant execute on function public.get_party_boss_state(uuid) to authenticated;
grant execute on function public.get_party_boss_attacks(uuid, int) to authenticated;
grant execute on function public.strike_party_boss(uuid, text) to authenticated;
grant execute on function public.send_party_quest_offer(uuid, uuid, text, text, text, text, date) to authenticated;
grant execute on function public.list_party_quest_offers(uuid) to authenticated;
grant execute on function public.respond_party_quest_offer(uuid, boolean) to authenticated;
