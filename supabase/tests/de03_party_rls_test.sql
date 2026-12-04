-- Test RLS + RPC + Trigger cho Đề 03. Mỗi khối DO dùng assert: sai là dừng ngay.
-- A, B: cùng tổ đội · C: người ngoài · D: dùng để thử tổ đội đầy / mã hết hạn

reset role;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003'),
  ('dddddddd-0000-4000-8000-000000000004');

insert into public.players (id, display_name, onboarding_completed) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Linh', true),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Minh', true);

insert into public.characters (
  player_id, name, class_id, avatar_id, level, experience, unspent_stat_points,
  strength, vitality, intelligence, agility, wisdom
) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Linh', 'mage', 'moon', 5, 100, 0, 5, 5, 8, 5, 8),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Minh', 'warrior', 'wolf', 3, 50, 0, 8, 8, 5, 5, 5);

-- Tạo sẵn 12 quest learning cho A để test trigger + trần 10 lần/ngày
do $$
declare i int;
begin
  for i in 1..12 loop
    insert into public.quests (
      id, player_id, title, description, category, difficulty, status,
      experience_reward, gold_reward, quest_type, recurrence, source
    ) values (
      ('11111111-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
      'aaaaaaaa-0000-4000-8000-000000000001',
      'Study ' || i, '', 'learning', 'normal', 'active',
      60, 25, 'daily', 'daily', 'custom'
    );
  end loop;
end $$;

-- Thêm quest lệch giờ, quest sai category (fitness) cho A và 1 quest learning cho B
insert into public.quests (
  id, player_id, title, description, category, difficulty, status,
  experience_reward, gold_reward, quest_type, recurrence, source
) values
  ('11111111-0000-4000-8000-000000000098', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Late study', '', 'learning', 'normal', 'active', 60, 25, 'side', 'none', 'custom'),
  ('11111111-0000-4000-8000-000000000099', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Run 5km', '', 'fitness', 'normal', 'active', 60, 25, 'side', 'none', 'custom'),
  ('22222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002',
   'B Study 1', '', 'learning', 'normal', 'active', 60, 25, 'daily', 'daily', 'custom');

-- ===== 1. A tạo tổ đội (mục tiêu learning) và mã mời =====
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
select set_config('test.party', public.create_party('AI FUS Study', 'Linh', 'learning')::text, false);
select set_config('test.code', public.create_invite(current_setting('test.party')::uuid), false);

do $$ begin
  assert current_setting('test.code') ~ '^[A-HJ-NP-Z2-9]{8}$', 'mã mời sai định dạng';
  assert (select count(*) from public.parties where goal_category = 'learning') = 1,
    'A phải thấy tổ đội mục tiêu learning của mình';
end $$;

-- ===== 2. B tham gia bằng mã (gõ chữ thường vẫn được) =====
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$ begin
  assert public.join_party(lower(current_setting('test.code')), 'Minh') = current_setting('test.party')::uuid,
    'join_party phải trả về id tổ đội';
  -- gọi lại không tạo bản ghi trùng
  perform public.join_party(current_setting('test.code'), 'Minh');
  assert (select count(*) from public.party_members) = 2, 'B phải thấy đúng 2 thành viên';
end $$;

-- ===== 3. Trigger trên quest_completions: đúng/sai category, trùng kỳ, lệch giờ =====
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
do $$ begin
  -- Quest learning #1 kèm occurrence
  insert into public.quest_occurrences (
    id, player_id, quest_id, period_key, status, experience_reward, gold_reward
  ) values (
    '33333333-0000-4000-8000-000000000001',
    'aaaaaaaa-0000-4000-8000-000000000001',
    '11111111-0000-4000-8000-000000000001',
    'day:dup-check', 'completed', 60, 25
  );
  insert into public.quest_completions (
    player_id, quest_id, occurrence_id, experience_awarded, gold_awarded,
    completed_at, quest_type, category, period_key
  ) values (
    'aaaaaaaa-0000-4000-8000-000000000001',
    '11111111-0000-4000-8000-000000000001',
    '33333333-0000-4000-8000-000000000001',
    60, 25, now(), 'daily', 'learning', 'day:dup-check'
  );
  assert (select count(*) from public.quest_progress_log) = 1, 'q1 đúng category phải được trigger ghi';

  -- Ghi trùng cùng quest_id + period_key -> trigger bỏ qua
  insert into public.quest_completions (
    player_id, quest_id, occurrence_id, experience_awarded, gold_awarded,
    completed_at, quest_type, category, period_key
  ) values (
    'aaaaaaaa-0000-4000-8000-000000000001',
    '11111111-0000-4000-8000-000000000001',
    null,
    60, 25, now(), 'daily', 'learning', 'day:dup-check'
  );
  assert (select count(*) from public.quest_progress_log) = 1, 'ghi trùng cùng quest + kỳ phải bị bỏ qua';

  -- Quest learning #2 (period_key null -> once)
  insert into public.quest_completions (
    player_id, quest_id, experience_awarded, gold_awarded,
    completed_at, quest_type, category, period_key
  ) values (
    'aaaaaaaa-0000-4000-8000-000000000001',
    '11111111-0000-4000-8000-000000000002',
    60, 25, now(), 'daily', 'learning', null
  );
  assert (select count(*) from public.quest_progress_log) = 2, 'q2 đúng category phải tăng lên 2';

  -- Quest sai category (fitness) -> không ghi vào tổ đội learning
  insert into public.quest_completions (
    player_id, quest_id, experience_awarded, gold_awarded,
    completed_at, quest_type, category, period_key
  ) values (
    'aaaaaaaa-0000-4000-8000-000000000001',
    '11111111-0000-4000-8000-000000000099',
    60, 25, now(), 'side', 'fitness', null
  );
  assert (select count(*) from public.quest_progress_log) = 2, 'quest sai category không được tính';

  -- Quest lệch giờ > 10 phút -> không chặn lưu quest gốc, nhưng không tính vào tổ đội
  insert into public.quest_completions (
    player_id, quest_id, experience_awarded, gold_awarded,
    completed_at, quest_type, category, period_key
  ) values (
    'aaaaaaaa-0000-4000-8000-000000000001',
    '11111111-0000-4000-8000-000000000098',
    60, 25, now() - interval '15 minutes', 'side', 'learning', null
  );
  assert (select count(*) from public.quest_progress_log) = 2, 'completed_at lệch > 10 phút không được tính';
end $$;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
insert into public.quest_completions (
  player_id, quest_id, experience_awarded, gold_awarded,
  completed_at, quest_type, category, period_key
) values (
  'bbbbbbbb-0000-4000-8000-000000000002',
  '22222222-0000-4000-8000-000000000001',
  60, 25, now(), 'daily', 'learning', null
);

-- ===== 4. Checklist: A xong quest -> B thấy tiến độ, xếp hạng theo số ngày hoạt động =====
do $$
declare a record; b record;
begin
  select * into a from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Linh';
  select * into b from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Minh';
  assert a.today_done = 2 and a.week_active_days = 1 and a.week_done = 2, 'B phải thấy số của A: ' || a::text;
  assert a.class_id = 'mage' and a.level = 5, 'B phải thấy class và level của A: ' || a::text;
  assert a.week_rank = 1 and b.week_rank = 2, 'cùng 1 ngày hoạt động thì A (2 quest) đứng trên B (1 quest)';
  assert b.is_me and not a.is_me, 'cờ is_me sai';
  -- B không đọc được nhật ký gốc và bảng quest gốc của A
  assert (select count(*) from public.quest_progress_log
          where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 0, 'B đọc được nhật ký của A';
  assert (select count(*) from public.quests
          where player_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 0, 'B đọc được bảng quests của A';
  assert (select count(*) from public.party_pings) >= 3, 'B phải nhận được party_pings';
end $$;

-- Thử xếp hạng ưu tiên ngày hoạt động: A làm thêm quest #3 hôm nay (1 ngày, 3 quest),
-- B có thêm 1 ngày hoạt động khác trong cùng tuần (2 ngày, 2 quest) -> B phải lên hạng 1
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
insert into public.quest_completions (
  player_id, quest_id, experience_awarded, gold_awarded,
  completed_at, quest_type, category, period_key
) values (
  'aaaaaaaa-0000-4000-8000-000000000001',
  '11111111-0000-4000-8000-000000000003',
  60, 25, now(), 'daily', 'learning', null
);

reset role;
do $$
declare v_other_day date;
begin
  v_other_day := case
    when public.lq_today() > public.lq_week_start() then public.lq_today() - 1
    else public.lq_today() + 1
  end;
  insert into public.quest_progress_log (party_id, user_id, quest_id, period_key, day)
  values (
    current_setting('test.party')::uuid,
    'bbbbbbbb-0000-4000-8000-000000000002',
    '22222222-0000-4000-8000-000000000002',
    'once',
    v_other_day
  );
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$
declare a record; b record;
begin
  select * into a from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Linh';
  select * into b from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Minh';
  assert a.week_active_days = 1 and a.week_done = 3, 'A phải có 1 ngày, 3 quest: ' || a::text;
  assert b.week_active_days = 2 and b.week_done = 2, 'B phải có 2 ngày, 2 quest: ' || b::text;
  assert b.week_rank = 1 and a.week_rank = 2, 'B (2 ngày) phải xếp trên A (1 ngày dù nhiều quest hơn)';
end $$;

-- ===== 5. Checklist: account ngoài nhóm không đọc được dữ liệu riêng =====
select set_config('request.jwt.claim.sub', 'cccccccc-0000-4000-8000-000000000003', false);
do $$ begin
  assert (select count(*) from public.parties) = 0,            'C thấy parties';
  assert (select count(*) from public.party_members) = 0,      'C thấy party_members';
  assert (select count(*) from public.party_invites) = 0,      'C thấy mã mời';
  assert (select count(*) from public.party_pings) = 0,        'C thấy party_pings';
  assert (select count(*) from public.quest_progress_log) = 0, 'C thấy nhật ký người khác';
  assert (select count(*) from public.share_settings) = 0,     'C thấy cài đặt người khác';
  assert (select count(*) from public.players) = 0,            'C thấy bảng players gốc';
  assert (select count(*) from public.characters) = 0,         'C thấy bảng characters gốc';
  assert (select count(*) from public.quests) = 0,             'C thấy bảng quests gốc';
  assert (select count(*) from public.quest_completions) = 0,  'C thấy bảng quest_completions gốc';

  assert not has_function_privilege('authenticated', 'public.trg_quest_completion_to_party()', 'EXECUTE'),
    'authenticated không được có quyền gọi hàm trigger';

  begin
    perform public.get_party_board(current_setting('test.party')::uuid);
    raise exception 'FAIL: C gọi được get_party_board';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.get_party_overview(current_setting('test.party')::uuid);
    raise exception 'FAIL: C gọi được get_party_overview';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.create_invite(current_setting('test.party')::uuid);
    raise exception 'FAIL: C tạo được mã mời cho tổ đội người khác';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.quest_progress_log (party_id, user_id, quest_id, period_key, day)
      values (current_setting('test.party')::uuid, 'cccccccc-0000-4000-8000-000000000003',
              gen_random_uuid(), 'once', current_date);
    raise exception 'FAIL: client ghi thẳng được nhật ký';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.app_events (user_id, name) values ('aaaaaaaa-0000-4000-8000-000000000001', 'app_open');
    raise exception 'FAIL: C ghi được sự kiện thay A';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.app_events (user_id, name) values ('cccccccc-0000-4000-8000-000000000003', 'party_connected');
    raise exception 'FAIL: client tự ghi được party_connected';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from public.app_events;
    raise exception 'FAIL: client đọc được app_events';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public._mark_connected('cccccccc-0000-4000-8000-000000000003');
    raise exception 'FAIL: client gọi được hàm nội bộ';
  exception when insufficient_privilege then null;
  end;
  update public.share_settings set share_week = false where user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  -- client tự ghi app_open của mình thì được
  insert into public.app_events (user_id, name) values ('cccccccc-0000-4000-8000-000000000003', 'app_open');
end $$;

-- ===== 6. Điểm cộng: A tự chọn trường chia sẻ (tuần + nhân vật) =====
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
do $$ begin
  assert (select share_week from public.share_settings) = true, 'C đã sửa được cài đặt của A';
  update public.share_settings set share_week = false, share_character = false;
end $$;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$
declare a record; b record;
begin
  select * into a from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Linh';
  select * into b from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Minh';
  assert a.week_active_days is null and a.week_done is null and a.week_rank is null,
    'A đã tắt chia sẻ tuần nhưng B vẫn thấy: ' || a::text;
  assert a.class_id is null and a.level is null,
    'A đã tắt chia sẻ nhân vật nhưng B vẫn thấy: ' || a::text;
  assert a.today_done = 3, 'A vẫn chia sẻ số hôm nay';
  assert b.week_rank = 1, 'B phải giữ hạng 1 khi A rời bảng xếp hạng';
end $$;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
do $$
declare a record;
begin
  select * into a from public.get_party_board(current_setting('test.party')::uuid) where is_me;
  assert a.week_done = 3 and a.class_id = 'mage' and a.level = 5 and a.week_rank is null,
    'A vẫn thấy số + nhân vật của mình, nhưng không có hạng: ' || a::text;
end $$;

-- ===== 7. Điểm cộng: mục tiêu tuần, trần 10 lần/ngày, trần 1/3 mục tiêu, đếm lời mời =====
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$ begin
  begin
    perform public.set_weekly_goal(current_setting('test.party')::uuid, 9);
    raise exception 'FAIL: thành viên thường đặt được mục tiêu';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
select public.set_weekly_goal(current_setting('test.party')::uuid, 9);
do $$
declare o record;
begin
  select * into o from public.get_party_overview(current_setting('test.party')::uuid);
  assert o.goal_category = 'learning' and o.weekly_goal = 9 and o.member_count = 2 and o.is_owner,
    'overview sai: ' || o::text;
  assert o.my_invite_count = 1, 'A đã mời 1 người';
  assert o.team_week_done = 5, 'A thấy tổng đội = 3 (A) + 2 (B) = 5: ' || o::text;
end $$;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$
declare o record;
begin
  select * into o from public.get_party_overview(current_setting('test.party')::uuid);
  assert o.team_week_done = 2, 'B chỉ cộng được số của mình (2) vì A đã ẩn tuần: ' || o::text;
  assert o.my_invite_count = 0 and not o.is_owner, 'overview của B sai';
end $$;

-- A bật lại share_week và hoàn thành thêm 9 quest nữa hôm nay (tổng 12 quest) -> test trần 10/ngày và trần 1/3
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
update public.share_settings set share_week = true;
do $$
declare i int; a record; o record;
begin
  for i in 4..12 loop
    insert into public.quest_completions (
      player_id, quest_id, experience_awarded, gold_awarded,
      completed_at, quest_type, category, period_key
    ) values (
      'aaaaaaaa-0000-4000-8000-000000000001',
      ('11111111-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
      60, 25, now(), 'daily', 'learning', null
    );
  end loop;

  select * into a from public.get_party_board(current_setting('test.party')::uuid) where is_me;
  assert a.today_done = 10 and a.week_done = 10, 'trần 10 lần/ngày sai (làm 12 chỉ tính 10): ' || a::text;

  -- weekly_goal = 9 -> mỗi người góp tối đa ceil(9/3) = 3 -> tổng đội = 3 (A) + 2 (B) = 5
  select * into o from public.get_party_overview(current_setting('test.party')::uuid);
  assert o.team_week_done = 5, 'trần 1/3 mục tiêu (goal=9 -> cap=3) sai: ' || o::text;

  -- weekly_goal = 25 -> mỗi người góp tối đa ceil(25/3) = 9 -> tổng đội = 9 (A) + 2 (B) = 11
  perform public.set_weekly_goal(current_setting('test.party')::uuid, 25);
  select * into o from public.get_party_overview(current_setting('test.party')::uuid);
  assert o.team_week_done = 11, 'trần 1/3 mục tiêu (goal=25 -> cap=9) sai: ' || o::text;
end $$;

-- ===== 8. Giới hạn: tổ đội đầy, mã hết hạn =====
reset role;
update public.parties set max_members = 2 where id = current_setting('test.party')::uuid;
set role authenticated;
select set_config('request.jwt.claim.sub', 'dddddddd-0000-4000-8000-000000000004', false);
do $$ begin
  begin
    perform public.join_party(current_setting('test.code'), 'Dung');
    raise exception 'FAIL: vào được tổ đội đã đầy';
  exception when others then
    assert sqlerrm = 'party_full', 'sai lỗi: ' || sqlerrm;
  end;
end $$;

reset role;
update public.parties set max_members = 5 where id = current_setting('test.party')::uuid;
update public.party_invites set expires_at = now() - interval '1 minute';
set role authenticated;
do $$ begin
  begin
    perform public.join_party(current_setting('test.code'), 'Dung');
    raise exception 'FAIL: dùng được mã hết hạn';
  exception when others then
    assert sqlerrm = 'invite_invalid', 'sai lỗi: ' || sqlerrm;
  end;
end $$;

-- ===== 9. Sự kiện đo chỉ số =====
reset role;
do $$ begin
  assert (select count(*) from public.app_events where name = 'party_connected') = 2,
    'A và B phải có mốc party_connected';
  assert (select count(*) from public.app_events
          where name = 'party_connected' and user_id = 'cccccccc-0000-4000-8000-000000000003') = 0,
    'C chưa có bạn nên không có party_connected';
end $$;

-- ===== 10. Rời tổ đội: trưởng nhóm rời thì chuyển quyền =====
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
select public.leave_party(current_setting('test.party')::uuid);
do $$ begin
  begin
    perform public.get_party_board(current_setting('test.party')::uuid);
    raise exception 'FAIL: A đã rời nhưng vẫn đọc được bảng';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$ begin
  assert (select is_owner from public.get_party_overview(current_setting('test.party')::uuid)),
    'B phải thành trưởng nhóm';
end $$;

-- ===== 11. Chưa đăng nhập =====
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  begin
    perform public.create_party('x', 'y');
    raise exception 'FAIL: chưa đăng nhập vẫn tạo được tổ đội';
  exception when others then
    assert sqlerrm = 'not_authenticated', 'sai lỗi: ' || sqlerrm;
  end;
end $$;

reset role;
set role anon;
do $$ begin
  begin
    perform public.create_party('x', 'y');
    raise exception 'FAIL: anon gọi được create_party';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from public.parties;
    raise exception 'FAIL: anon đọc được parties';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'ALL TESTS PASSED' as result;