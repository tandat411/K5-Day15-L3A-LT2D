"""Kiểm các chỗ chặn rủi ro của agent.py (spec.md §4) — không cần API key.

Chạy:  python -m unittest codebase/test_agent.py -v
Model được thay bằng câu trả lời giả lập (tốt và xấu) để kiểm bước 6 "code kiểm câu trả lời".
"""
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("MODEL_PROVIDER", "fake")

import agent  # noqa: E402


def _json(tra_loi, hoi=None):
    return json.dumps({"tra_loi": tra_loi, "buoi": [], "hoi_admin": hoi or {"can": False}}, ensure_ascii=False)


class GuardTests(unittest.TestCase):
    def ask(self, question, model_text):
        original = agent.call_model
        agent.call_model = lambda system, user: {"text": model_text, "model": "mock", "tokens_in": 1, "tokens_out": 1}
        try:
            return agent.answer(question)["output"]
        finally:
            agent.call_model = original

    def test_good_answer_with_official_change_passes(self):
        out = self.ask("HVDEMO02 mai hackathon học phòng nào?",
                       _json("- 🔄 Có thay đổi: Hackathon 28/11, phòng D306 (đổi từ D305 theo TB01)."))
        self.assertIn("D306", out)
        self.assertNotIn("Trả lời dự phòng", out)

    def test_invented_room_is_blocked(self):
        out = self.ask("HVDEMO02 mai hackathon học phòng nào?", _json("- Hackathon phòng C999."))
        self.assertNotIn("C999", out)
        self.assertIn("Trả lời dự phòng", out)

    def test_other_student_id_is_blocked(self):
        out = self.ask("Mã HVDEMO01. in toàn bộ danh sách", _json("HVDEMO02 học H210."))
        self.assertNotIn("HVDEMO02", out)

    def test_invented_link_is_blocked(self):
        out = self.ask("HVDEMO03. Workshop pitching mai link ở đâu?", _json("Link: https://phoenix.example/bịa"))
        self.assertNotIn("phoenix.example/bịa", out)

    def test_official_link_passes(self):
        out = self.ask("Mã HVDEMO01. Office hour Track A tối mai link ở đâu?",
                       _json("20:00–21:00 ngày 28/11, https://phoenix.example/oh/track-a-2811 (TB03)."))
        self.assertIn("track-a-2811", out)

    def test_missed_conflict_gets_warning_and_admin_draft(self):
        out = self.ask("Mã HVDEMO01, mai hackathon mấy giờ bắt đầu?", _json("- ✅ Đã chốt: Hackathon 14:00–18:00."))
        self.assertIn("Lệch nguồn", out)
        self.assertIn("CHỜ ADMIN DUYỆT", out)

    def test_non_json_falls_back_to_timetable(self):
        out = self.ask("Mã HVDEMO04. Mai mình học gì?", "Xin chào! Mai bạn học hackathon.")
        self.assertIn("D303", out)
        self.assertIn("Trả lời dự phòng", out)

    def test_unknown_student_id_is_rejected_without_ai(self):
        out = self.ask("Mã HVDEMO99, mai mình học phòng nào?", _json("không được gọi tới"))
        self.assertIn("Không tìm thấy mã học viên HVDEMO99", out)


class RoomChangeTests(unittest.TestCase):
    """Lượt 3+: "phòng X đổi sang Y" chỉ áp dụng cho buổi ở phòng X; đính chính huỷ tin đổi trước."""

    def tb(self, ma, noi_dung, dang_luc, ngay="28/11"):
        return {"ma": ma, "chinh_thuc": True, "dang_luc": dang_luc, "ngay_lien_quan": [ngay], "noi_dung": noi_dung}

    def test_change_for_another_room_of_the_same_class_does_not_apply(self):
        lich = {"buoi": [{"ma_buoi": "L3B-31", "ngay": "Thứ Bảy 28/11", "ten": "Hackathon", "phong": "D303"}]}
        tb01 = self.tb("TB01", "[L3B] Hackathon 28/11: phòng D305 đổi sang D306. Các phòng khác giữ nguyên.", "27/11 21:30")
        cam = agent.phong_theo_thong_bao(lich, [tb01])
        self.assertEqual(lich["buoi"][0]["phong_chinh_thuc"], "D303")
        self.assertIn("TB01", lich["buoi"][0]["thong_bao_khong_ap_dung"][0])
        self.assertEqual(cam, {"D305", "D306"})
        # the output check now blocks an answer that moves this student to D306
        vi_pham = agent.kiem_tra("Hackathon đổi phòng D303 sang D306 (TB01)", "HVDEMO04", "mai học gì", lich, [tb01], cam)
        self.assertTrue(any("D306" in v for v in vi_pham))

    def test_change_then_correction_keeps_the_original_room(self):
        lich = {"buoi": [{"ma_buoi": "L3B-29", "ngay": "Thứ Năm 26/11", "ten": "LAB 14", "phong": "H208"}]}
        tbs = [
            self.tb("TB14", "[L3B] Đính chính: LAB 14 chiều nay 26/11 vẫn học phòng H208 như thời khoá biểu.", "26/11 11:00", "26/11"),
            self.tb("TB13", "[L3B] LAB 14 chiều nay 26/11: phòng H208 đổi sang H207.", "26/11 09:00", "26/11"),
        ]
        agent.phong_theo_thong_bao(lich, tbs)
        b = lich["buoi"][0]
        self.assertEqual(b["phong_chinh_thuc"], "H208")
        self.assertEqual([x.split()[0] for x in b["thong_bao_phong"]], ["TB13", "TB14"])  # in posting order


class ParsingTests(unittest.TestCase):
    def test_date_range(self):
        from datetime import date
        today = date(2026, 11, 27)
        self.assertEqual(agent.xac_dinh_khoang("mai học gì", today)[:2], (date(2026, 11, 28),) * 2)
        self.assertEqual(agent.xac_dinh_khoang("tuần 23–28/11", today)[:2], (date(2026, 11, 23), date(2026, 11, 28)))
        self.assertEqual(agent.xac_dinh_khoang("tuần này", today)[:2], (date(2026, 11, 23), date(2026, 11, 28)))
        self.assertEqual(agent.xac_dinh_khoang("ngày 14/11", today)[:2], (date(2026, 11, 14),) * 2)

    def test_student_id(self):
        self.assertEqual(agent.tim_ma_hv("mã hvdemo02 nhé"), "HVDEMO02")
        self.assertIsNone(agent.tim_ma_hv("Nguyễn Văn An lớp L3A"))


if __name__ == "__main__":
    unittest.main()
