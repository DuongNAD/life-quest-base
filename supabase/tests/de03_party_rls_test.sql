-- Test RLS + RPC cho Đề 03. Mỗi khối DO dùng assert: sai là dừng ngay.
-- A, B: cùng tổ đội · C: người ngoài · D: dùng để thử tổ đội đầy / mã hết hạn

reset role;
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002'),
  ('cccccccc-0000-4000-8000-000000000003'),
  ('dddddddd-0000-4000-8000-000000000004');

-- ===== 1. A tạo tổ đội và mã mời =====
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
select set_config('test.party', public.create_party('AI FUS Study', 'Linh')::text, false);
select set_config('test.code', public.create_invite(current_setting('test.party')::uuid), false);

do $$ begin
  assert current_setting('test.code') ~ '^[A-HJ-NP-Z2-9]{8}$', 'mã mời sai định dạng';
  assert (select count(*) from public.parties) = 1, 'A phải thấy tổ đội của mình';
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

-- ===== 3. Ghi hoàn thành quest =====
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
do $$ begin
  assert public.record_quest_completion('q-dung-han', now() + interval '1 hour'), 'q1 phải được ghi';
  assert public.record_quest_completion('q-tre-han',  now() - interval '1 hour'), 'q2 phải được ghi';
  assert not public.record_quest_completion('q-dung-han', now() + interval '1 hour'), 'ghi trùng trong ngày phải bị bỏ qua';
  begin
    perform public.record_quest_completion('q-gia', now(), now() - interval '1 day');
    raise exception 'FAIL: ghi lùi 1 ngày phải bị chặn';
  exception when others then
    assert sqlerrm = 'completed_at_out_of_range', 'sai lỗi: ' || sqlerrm;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
select public.record_quest_completion('b-dung-han', now() + interval '2 hours');

-- ===== 4. Checklist: A xong quest -> B thấy tiến độ, bảng xếp hạng cập nhật =====
do $$
declare a record; b record;
begin
  select * into a from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Linh';
  select * into b from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Minh';
  assert a.today_done = 2 and a.week_on_time = 1 and a.week_done = 2, 'B phải thấy số của A: ' || a::text;
  assert a.week_rank = 1 and b.week_rank = 2, 'hòa 1-1 đúng hạn thì A (2 quest) đứng trên B (1 quest)';
  assert b.is_me and not a.is_me, 'cờ is_me sai';
  -- B không đọc được nhật ký gốc của A
  assert (select count(*) from public.quest_progress_log
          where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 0, 'B đọc được nhật ký của A';
  -- tín hiệu realtime tới được B
  assert (select count(*) from public.party_pings) >= 3, 'B phải nhận được party_pings';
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
    insert into public.quest_progress_log (user_id, quest_ref, day, on_time)
      values ('cccccccc-0000-4000-8000-000000000003', 'x', current_date, true);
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

-- ===== 6. Điểm cộng: A tự chọn trường chia sẻ =====
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
do $$ begin
  assert (select share_week from public.share_settings) = true, 'C đã sửa được cài đặt của A';
  update public.share_settings set share_week = false;   -- chỉ sửa được dòng của mình
end $$;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$
declare a record; b record;
begin
  select * into a from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Linh';
  select * into b from public.get_party_board(current_setting('test.party')::uuid) where nickname = 'Minh';
  assert a.week_on_time is null and a.week_done is null and a.week_rank is null,
    'A đã tắt chia sẻ tuần nhưng B vẫn thấy: ' || a::text;
  assert a.today_done = 2, 'A vẫn chia sẻ số hôm nay';
  assert b.week_rank = 1, 'B phải lên hạng 1 khi A rời bảng xếp hạng';
end $$;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
do $$
declare a record;
begin
  select * into a from public.get_party_board(current_setting('test.party')::uuid) where is_me;
  assert a.week_on_time = 1 and a.week_rank is null, 'A vẫn thấy số của mình, nhưng không có hạng';
end $$;

-- ===== 7. Điểm cộng: mục tiêu tuần của tổ đội + đếm số người được mời =====
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$ begin
  begin
    perform public.set_weekly_goal(current_setting('test.party')::uuid, 20);
    raise exception 'FAIL: thành viên thường đặt được mục tiêu';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', false);
select public.set_weekly_goal(current_setting('test.party')::uuid, 20);
do $$
declare o record;
begin
  select * into o from public.get_party_overview(current_setting('test.party')::uuid);
  assert o.weekly_goal = 20 and o.member_count = 2 and o.is_owner, 'overview sai: ' || o::text;
  assert o.my_invite_count = 1, 'A đã mời 1 người';
  assert o.team_week_on_time = 2, 'A thấy tổng đội = 1 (A) + 1 (B)';
end $$;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000002', false);
do $$
declare o record;
begin
  select * into o from public.get_party_overview(current_setting('test.party')::uuid);
  assert o.team_week_on_time = 1, 'B chỉ cộng được số của mình vì A đã ẩn tuần';
  assert o.my_invite_count = 0 and not o.is_owner, 'overview của B sai';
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
