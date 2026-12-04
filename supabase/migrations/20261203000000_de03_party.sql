-- =====================================================================
-- LifeQuest · Đề 03 · Tổ đội (party): kết nối nhỏ + tiến độ hạn chế
--                      + xếp hạng tuần, bảo vệ dữ liệu cá nhân
-- Đội 08 AI FUS · AI Spin-off Innovation Hackathon 2026
--
-- Nguyên tắc:
--   1. KHÔNG cấp quyền đọc bảng save/quest gốc cho người khác.
--      Bạn cùng tổ đội chỉ thấy số liệu rút gọn qua RPC get_party_board.
--   2. Client không ghi trực tiếp bảng nào của tính năng này:
--      mọi thao tác ghi đi qua RPC SECURITY DEFINER có kiểm tra auth.uid().
--   3. Mặc định từ chối (RLS bật, chỉ mở SELECT tối thiểu).
--   4. Không đổi công thức EXP/gold gốc: điểm tổ đội là số đếm riêng.
-- =====================================================================

-- ---------- Bảng ----------------------------------------------------

create table public.parties (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  max_members int  not null default 5 check (max_members between 2 and 30),
  weekly_goal int  check (weekly_goal is null or weekly_goal between 1 and 500),
  created_at  timestamptz not null default now()
);

create table public.party_members (
  party_id   uuid not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nickname   text not null check (char_length(btrim(nickname)) between 1 and 24),
  role       text not null default 'member' check (role in ('owner', 'member')),
  invited_by uuid references auth.users(id) on delete set null,
  joined_at  timestamptz not null default now(),
  primary key (party_id, user_id)
);
create index party_members_user_idx on public.party_members (user_id);
create index party_members_invited_by_idx on public.party_members (invited_by);

-- Mã mời 8 ký tự, bỏ I và O để khỏi đọc nhầm với 1 và 0
create table public.party_invites (
  code       text primary key check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  party_id   uuid not null references public.parties(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  max_uses   int  not null default 10 check (max_uses between 1 and 50),
  uses       int  not null default 0,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

-- Người chơi tự chọn trường được chia sẻ (điểm cộng của đề)
create table public.share_settings (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  share_today boolean not null default true,   -- số quest xong hôm nay
  share_week  boolean not null default true,   -- số quest xong / đúng hạn tuần này
  show_rank   boolean not null default true,   -- có mặt trên bảng xếp hạng tuần
  updated_at  timestamptz not null default now()
);

-- Nhật ký hoàn thành rút gọn: không lưu tiêu đề, mô tả hay phần thưởng
create table public.quest_progress_log (
  user_id    uuid not null references auth.users(id) on delete cascade,
  quest_ref  text not null check (char_length(quest_ref) between 1 and 100),
  day        date not null,
  on_time    boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, quest_ref, day)
);

-- Tín hiệu "tổ đội X vừa có thay đổi" cho Realtime: không chứa user_id hay số liệu
create table public.party_pings (
  id         bigint generated always as identity primary key,
  party_id   uuid not null references public.parties(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index party_pings_party_idx on public.party_pings (party_id, created_at);

-- Sự kiện để đo chỉ số thành công
create table public.app_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null check (name in (
               'app_open', 'party_created', 'party_joined', 'party_connected',
               'board_viewed', 'invite_created')),
  created_at timestamptz not null default now()
);
create index app_events_user_idx on public.app_events (user_id, name, created_at);

-- ---------- Hàm tiện ích -------------------------------------------

create or replace function public.lq_today() returns date
language sql stable set search_path = public as $$
  select (now() at time zone 'Asia/Ho_Chi_Minh')::date
$$;

-- Tuần bắt đầu thứ Hai, giờ Việt Nam
create or replace function public.lq_week_start() returns date
language sql stable set search_path = public as $$
  select date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh')::date
$$;

-- SECURITY DEFINER để policy của party_members không tự gọi lại chính nó
create or replace function public.is_party_member(p_party uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.party_members
    where party_id = p_party and user_id = auth.uid()
  )
$$;

create or replace function public._require_uid() returns uuid
language plpgsql stable set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  return v_uid;
end $$;

create or replace function public._mark_connected(p_user uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.app_events (user_id, name)
  select p_user, 'party_connected'
  where not exists (
    select 1 from public.app_events where user_id = p_user and name = 'party_connected'
  )
$$;

-- ---------- RLS ------------------------------------------------------

alter table public.parties            enable row level security;
alter table public.party_members      enable row level security;
alter table public.party_invites      enable row level security;
alter table public.share_settings     enable row level security;
alter table public.quest_progress_log enable row level security;
alter table public.party_pings        enable row level security;
alter table public.app_events         enable row level security;

revoke all on public.parties, public.party_members, public.party_invites,
              public.share_settings, public.quest_progress_log,
              public.party_pings, public.app_events
  from anon, authenticated;

grant select on public.parties, public.party_members, public.party_invites,
                public.party_pings, public.quest_progress_log
  to authenticated;
grant select, insert, update on public.share_settings to authenticated;
grant insert on public.app_events to authenticated;

create policy parties_select on public.parties
  for select to authenticated using (public.is_party_member(id));

create policy party_members_select on public.party_members
  for select to authenticated using (public.is_party_member(party_id));

create policy party_invites_select on public.party_invites
  for select to authenticated using (public.is_party_member(party_id));

create policy party_pings_select on public.party_pings
  for select to authenticated using (public.is_party_member(party_id));

-- Nhật ký chỉ chủ sở hữu đọc được; bạn bè chỉ thấy số đã gộp qua RPC
create policy quest_progress_log_select_own on public.quest_progress_log
  for select to authenticated using (user_id = auth.uid());

create policy share_settings_select_own on public.share_settings
  for select to authenticated using (user_id = auth.uid());
create policy share_settings_insert_own on public.share_settings
  for insert to authenticated with check (user_id = auth.uid());
create policy share_settings_update_own on public.share_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Client chỉ được tự ghi 2 sự kiện; các sự kiện còn lại do RPC ghi
create policy app_events_insert_own on public.app_events
  for insert to authenticated
  with check (user_id = auth.uid() and name in ('app_open', 'board_viewed'));

-- ---------- RPC --------------------------------------------------------

create or replace function public.create_party(p_name text, p_nickname text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := public._require_uid();
  v_id  uuid;
begin
  if (select count(*) from party_members where user_id = v_uid) >= 3 then
    raise exception 'too_many_parties';
  end if;
  insert into parties (name, owner_id) values (btrim(p_name), v_uid) returning id into v_id;
  insert into party_members (party_id, user_id, nickname, role)
    values (v_id, v_uid, btrim(p_nickname), 'owner');
  insert into share_settings (user_id) values (v_uid) on conflict do nothing;
  insert into app_events (user_id, name) values (v_uid, 'party_created');
  return v_id;
end $$;

create or replace function public.create_invite(p_party uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := public._require_uid();
  v_alpha constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- 32 ký tự
  v_bytes bytea;
  v_code  text;
  v_idx   int;
begin
  if not exists (select 1 from party_members where party_id = p_party and user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  loop
    -- gen_random_uuid() là hàm lõi; byte 6 và 8 chứa bit phiên bản nên bỏ qua
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_code := '';
    foreach v_idx in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
      v_code := v_code || substr(v_alpha, 1 + (get_byte(v_bytes, v_idx) % 32), 1);
    end loop;
    begin
      insert into party_invites (code, party_id, created_by) values (v_code, p_party, v_uid);
      exit;
    exception when unique_violation then
      -- trùng mã: sinh lại
    end;
  end loop;
  insert into app_events (user_id, name) values (v_uid, 'invite_created');
  return v_code;
end $$;

create or replace function public.join_party(p_code text, p_nickname text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := public._require_uid();
  v_inv   party_invites%rowtype;
  v_max   int;
  v_count int;
begin
  select * into v_inv from party_invites where code = upper(btrim(p_code)) for update;
  if not found or v_inv.expires_at < now() then
    raise exception 'invite_invalid';
  end if;
  if exists (select 1 from party_members where party_id = v_inv.party_id and user_id = v_uid) then
    return v_inv.party_id;  -- đã ở trong tổ đội: không làm gì thêm
  end if;
  if v_inv.uses >= v_inv.max_uses then
    raise exception 'invite_used_up';
  end if;
  if (select count(*) from party_members where user_id = v_uid) >= 3 then
    raise exception 'too_many_parties';
  end if;
  select max_members into v_max from parties where id = v_inv.party_id for update;
  select count(*) into v_count from party_members where party_id = v_inv.party_id;
  if v_count >= v_max then
    raise exception 'party_full';
  end if;

  insert into party_members (party_id, user_id, nickname, invited_by)
    values (v_inv.party_id, v_uid, btrim(p_nickname), v_inv.created_by);
  update party_invites set uses = uses + 1 where code = v_inv.code;
  insert into share_settings (user_id) values (v_uid) on conflict do nothing;
  insert into app_events (user_id, name) values (v_uid, 'party_joined');
  -- Mốc "có >= 1 bạn" của cả hai phía, dùng để đo mở lại app trong 24h
  perform public._mark_connected(v_uid);
  perform public._mark_connected(v_inv.created_by);
  insert into party_pings (party_id) values (v_inv.party_id);
  return v_inv.party_id;
end $$;

create or replace function public.leave_party(p_party uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := public._require_uid();
  v_new_owner uuid;
begin
  delete from party_members where party_id = p_party and user_id = v_uid;
  if not found then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  select user_id into v_new_owner from party_members
    where party_id = p_party order by joined_at limit 1;
  if v_new_owner is null then
    delete from parties where id = p_party;          -- tổ đội rỗng
    return;
  end if;
  if (select owner_id from parties where id = p_party) = v_uid then
    update parties set owner_id = v_new_owner where id = p_party;
    update party_members set role = 'owner' where party_id = p_party and user_id = v_new_owner;
  end if;
  insert into party_pings (party_id) values (p_party);
end $$;

create or replace function public.set_weekly_goal(p_party uuid, p_goal int)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public._require_uid();
begin
  update parties set weekly_goal = p_goal where id = p_party and owner_id = v_uid;
  if not found then
    raise exception 'only_owner' using errcode = '42501';
  end if;
  insert into party_pings (party_id) values (p_party);
end $$;

-- Ghi một lần hoàn thành quest. Gọi từ lớp repository/command của app
-- ngay sau khi lưu save thành công (hoặc từ trigger, xem cuối file).
create or replace function public.record_quest_completion(
  p_quest_ref    text,
  p_due_at       timestamptz,
  p_completed_at timestamptz default now()
) returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := public._require_uid();
  v_rows int;
begin
  -- Chặn ghi lùi/ghi trước: chỉ nhận thời điểm lệch đồng hồ máy chủ <= 10 phút
  if p_completed_at is null
     or abs(extract(epoch from (now() - p_completed_at))) > 600 then
    raise exception 'completed_at_out_of_range';
  end if;
  insert into quest_progress_log (user_id, quest_ref, day, on_time)
  values (
    v_uid,
    p_quest_ref,
    (p_completed_at at time zone 'Asia/Ho_Chi_Minh')::date,
    p_due_at is not null and p_completed_at <= p_due_at
  )
  on conflict do nothing;                      -- mỗi quest tính 1 lần/ngày
  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    insert into party_pings (party_id)
      select party_id from party_members where user_id = v_uid;
  end if;
  return v_rows > 0;
end $$;

-- Bảng tiến độ của tổ đội. Chỉ thành viên gọi được.
-- Trường bạn bè tắt chia sẻ trả về NULL; người tắt show_rank không có hạng.
-- Mỗi ngày tối đa 10 quest được tính, để tạo quest rác không leo hạng được.
create or replace function public.get_party_board(p_party uuid)
returns table (
  user_id      uuid,
  nickname     text,
  is_me        boolean,
  today_done   int,
  week_on_time int,
  week_done    int,
  week_rank    int
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := public._require_uid();
begin
  if not exists (select 1 from party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
  with daily as (
    select l.user_id, l.day,
           least(count(*), 10)                               as done,
           least(count(*) filter (where l.on_time), 10)      as on_time
    from quest_progress_log l
    join party_members m on m.user_id = l.user_id and m.party_id = p_party
    where l.day >= public.lq_week_start()
    group by l.user_id, l.day
  ), agg as (
    select m.user_id, m.nickname,
           coalesce(sum(d.done) filter (where d.day = public.lq_today()), 0)::int as today_done,
           coalesce(sum(d.on_time), 0)::int                                    as week_on_time,
           coalesce(sum(d.done), 0)::int                                       as week_done
    from party_members m
    left join daily d on d.user_id = m.user_id
    where m.party_id = p_party
    group by m.user_id, m.nickname
  ), vis as (
    select a.*,
           a.user_id = v_uid                                           as me,
           coalesce(s.share_today, true)                               as s_today,
           coalesce(s.share_week, true)                                as s_week,
           coalesce(s.show_rank, true) and coalesce(s.share_week, true) as in_rank
    from agg a
    left join share_settings s on s.user_id = a.user_id
  ), ranked as (
    select v.*,
           case when v.in_rank then
             (rank() over (partition by v.in_rank
                           order by v.week_on_time desc, v.week_done desc))::int
           end as r
    from vis v
  )
  select x.user_id,
         x.nickname,
         x.me,
         case when x.me or x.s_today then x.today_done end,
         case when x.me or x.s_week  then x.week_on_time end,
         case when x.me or x.s_week  then x.week_done end,
         x.r
  from ranked x
  order by x.r nulls last, x.nickname;
end $$;

-- Thông tin chung của tổ đội + mục tiêu tuần + số người mình đã mời
create or replace function public.get_party_overview(p_party uuid)
returns table (
  name              text,
  member_count      int,
  max_members       int,
  weekly_goal       int,
  team_week_on_time int,
  my_invite_count   int,
  is_owner          boolean
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := public._require_uid();
begin
  if not exists (select 1 from party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
  select p.name,
         (select count(*) from party_members m where m.party_id = p.id)::int,
         p.max_members,
         p.weekly_goal,
         -- chỉ cộng số của người cho phép chia sẻ tuần (và của chính mình)
         (select coalesce(sum(b.week_on_time), 0) from public.get_party_board(p.id) b)::int,
         (select count(*) from party_members m where m.invited_by = v_uid)::int,
         p.owner_id = v_uid
  from parties p
  where p.id = p_party;
end $$;

-- ---------- Quyền gọi hàm ------------------------------------------------

revoke execute on function
  public.is_party_member(uuid), public._require_uid(), public._mark_connected(uuid),
  public.create_party(text, text), public.create_invite(uuid),
  public.join_party(text, text), public.leave_party(uuid),
  public.set_weekly_goal(uuid, int),
  public.record_quest_completion(text, timestamptz, timestamptz),
  public.get_party_board(uuid), public.get_party_overview(uuid)
  from public, anon;

revoke execute on function public._mark_connected(uuid) from authenticated;

grant execute on function
  public.is_party_member(uuid), public._require_uid(),
  public.create_party(text, text), public.create_invite(uuid),
  public.join_party(text, text), public.leave_party(uuid),
  public.set_weekly_goal(uuid, int),
  public.record_quest_completion(text, timestamptz, timestamptz),
  public.get_party_board(uuid), public.get_party_overview(uuid)
  to authenticated;

-- ---------- Realtime -------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.party_pings;
  end if;
end $$;

-- ---------- Phương án trigger (nếu quest là bảng riêng) -------------------
-- Đọc ARCHITECTURE.md trước. Nếu quest lưu thành dòng trong bảng riêng
-- (ví dụ public.quests có user_id, due_at, completed_at), dùng trigger thay
-- cho việc client gọi record_quest_completion, để client không giả được.
-- Đổi tên bảng/cột cho khớp repo rồi bỏ comment:
--
-- create or replace function public.trg_quest_completed() returns trigger
-- language plpgsql security definer set search_path = public as $$
-- begin
--   if new.completed_at is not null and old.completed_at is null then
--     insert into quest_progress_log (user_id, quest_ref, day, on_time)
--     values (new.user_id, new.id::text,
--             (new.completed_at at time zone 'Asia/Ho_Chi_Minh')::date,
--             new.due_at is not null and new.completed_at <= new.due_at)
--     on conflict do nothing;
--     insert into party_pings (party_id)
--       select party_id from party_members where user_id = new.user_id;
--   end if;
--   return new;
-- end $$;
--
-- create trigger quest_completed_party
--   after update of completed_at on public.quests
--   for each row execute function public.trg_quest_completed();
