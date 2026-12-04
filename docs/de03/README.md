# Đề 03 · Tổ Đội (AI FUS, Team 08)

Tài liệu và mã nguồn cho Đề 03: tăng tương tác giữa người chơi cùng mục tiêu trong LifeQuest.

## Tài liệu

| File | Nội dung |
| --- | --- |
| `AI_FUS_De03_Y_tuong_To_doi.html` | Ý tưởng Tổ Đội (bản hiện hành): mã mời, bảng tiến độ, xếp hạng tuần, thử thách tuần và theo dịp, bộ sưu tập mùa, chuỗi ngày, ảnh khoảnh khắc, kinh doanh, truyền thông, chỉ số |
| `AI_FUS_De03_Ke_hoach_To_doi.html` | Kế hoạch thực hiện: mốc, phạm vi, phân công, lịch, kịch bản demo, rủi ro |
| `KE_HOACH_CODE.md` | Kế hoạch code từng bước: cài đặt máy, thứ tự file cần viết, điều kiện xong của mỗi bước |
| `PHAN_TICH_REPO_LifeQuest.md` | Phân tích repo: kiến trúc, schema, điểm gắn tính năng |
| `AI_FUS_De03_Bao_cao_de_bai.docx` | Báo cáo đề bài và tiêu chí chấm |
| `AI_FUS_De03_Giai_phap_ky_thuat.docx` | Giải pháp kỹ thuật: migration, RLS, test |
| `archive/` | Các phương án cũ (Mùa Đồng Hành, Album chung), giữ để tham khảo |

## Mã nguồn

- `supabase/migrations/20261203000000_de03_party.sql`: tổ đội, thành viên, mã mời, công tắc chia sẻ, nhật ký tiến độ, xếp hạng tuần, thử thách tuần; RLS trên mọi bảng, RPC `SECURITY DEFINER`, thu hồi quyền mặc định.
- `supabase/tests/de03_party_rls_test.sql`: test RLS (người ngoài bị chặn, giới hạn thành viên, mã mời hết hạn...).
- `supabase/tests/run-pglite.mjs`: chạy test trên PGlite, không cần Docker.

```bash
npm i -D @electric-sql/pglite
node supabase/tests/run-pglite.mjs
```

`supabase/tests/00_supabase_shim.sql` chỉ giả lập `auth` cho Postgres thường. **Không chạy file này trên project Supabase thật.**

## Việc còn lại

Migration là bản viết trước khi phân tích repo, cần chỉnh theo kế hoạch:

- Đọc tiến độ qua trigger `AFTER INSERT` trên `quest_completions`.
- Xếp hạng theo số ngày hoạt động; mục tiêu tổ đội theo `category` của quest.
- Thêm bảng vật phẩm mùa, bộ sưu tập, chuỗi và lượt khôi phục, thử thách theo dịp; bucket Storage cho ảnh khoảnh khắc.
- Chưa có code phía app (repository, store, màn hình, i18n); cập nhật `PRODUCT_SPEC.md` và `GAME_RULES.md` khi thêm.
