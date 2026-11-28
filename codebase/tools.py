"""Công cụ của bài toán lịch học (spec.md §4). Mỗi công cụ một hàm có @tool.

Dữ liệu đọc: data/lich_hoc_mau.json (lịch cấp lớp thật + học viên HVDEMO giả lập + thông báo giả lập).
Công cụ có tác động ra ngoài KHÔNG tự làm: chỉ trả bản nháp chờ admin duyệt.
"""
import datetime
import json
import os
import re

from tracing import tool, TOOLS  # noqa: F401

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "data", "lich_hoc_mau.json")
YEAR = 2026
_cache = {}


def du_lieu():
    """Nạp data/lich_hoc_mau.json một lần (không phải công cụ, không tác động ra ngoài)."""
    if "d" not in _cache:
        with open(DATA_PATH, encoding="utf-8") as f:
            _cache["d"] = json.load(f)
    return _cache["d"]


def hom_nay():
    """Đồng hồ giả lập của dữ liệu (bay_gio), dạng date."""
    return datetime.date.fromisoformat(du_lieu()["bay_gio"][:10])


def lop_cua(ma_hv):
    hv = du_lieu()["hoc_vien"].get(ma_hv)
    return hv["lop"] if hv else None


def ngay_trong_chu(text):
    """Các ngày dd/mm có trong một đoạn chữ → danh sách date."""
    out = []
    for d, m in re.findall(r"(\d{1,2})/(\d{1,2})", text or ""):
        try:
            out.append(datetime.date(YEAR, int(m), int(d)))
        except ValueError:
            pass
    return out


@tool
def tim_lich(ma_hv: str, tu_ngay: str, den_ngay: str) -> list:
    """tim_lich · input: mã học viên, từ ngày, đến ngày (YYYY-MM-DD, None = từ 2026-11-25 trở đi) ·
    output: các buổi của lớp trong khoảng đó (ten, loai, gio, online, phong của mã HV, co phai phong du phong).
    Mã không tồn tại thì trả []. Không tác động ra ngoài."""
    d = du_lieu()
    hv = d["hoc_vien"].get(ma_hv)
    if not hv:
        return []
    tu = tu_ngay or "2026-11-25"
    den = den_ngay or "2099-12-31"
    out = []
    for b in d["buoi_hoc"]:
        if b["lop"] != hv["lop"] or not (tu <= b["ngay"] <= den):
            continue
        phong = None if b["online"] else hv["phong_theo_buoi"].get(b["ma_buoi"])
        out.append({
            "ma_buoi": b["ma_buoi"], "ngay": b["ngay"], "buoi": b["buoi"], "ten": b["ten"], "loai": b["loai"],
            "gio": "%s–%s" % (b["gio"][0], b["gio"][1]), "online": b["online"], "phong": phong,
            "phong_du_phong": bool(phong and phong in b["phong_du_phong"]),
            "ngay_nghi": d["ngay_nghi"].get(b["ngay"]),
        })
    return out


@tool
def tim_thong_bao(lop: str, tu_ngay: str, den_ngay: str) -> list:
    """tim_thong_bao · input: lớp, từ ngày, đến ngày (YYYY-MM-DD hoặc None) ·
    output: thông báo áp dụng cho lớp; nếu thông báo nêu ngày cụ thể thì chỉ giữ khi ngày đó nằm trong khoảng.
    Mỗi mục có ma, nguon (kênh), chinh_thuc, nguoi_dang, thoi_gian, noi_dung. Không tác động ra ngoài."""
    out = []
    for t in du_lieu()["thong_bao"]:
        if lop not in t["ap_dung_lop"]:
            continue
        nhac = ngay_trong_chu(t["noi_dung"])
        if tu_ngay and den_ngay and nhac:
            if not any(tu_ngay <= x.isoformat() <= den_ngay for x in nhac):
                continue
        out.append(t)
    return out


@tool
def soan_nhap_hoi_admin(ma_hv: str, buoi: str, ly_do: str) -> str:
    """soan_nhap_hoi_admin · input: mã học viên, buổi, lý do các nguồn đang lệch · output: bản NHÁP câu hỏi gửi admin.
    CÓ tác động ra ngoài nếu gửi, nên chỉ tạo nháp, ghi 'CHỜ ADMIN DUYỆT', không gửi."""
    return ("NHÁP — CHỜ ADMIN DUYỆT (chưa gửi)\n"
            "Gửi: key coach / ban đào tạo\n"
            "Nội dung: Mã %s hỏi về %s. Các nguồn chính thức đang lệch nhau: %s. "
            "Nhờ admin xác nhận thông tin đúng." % (ma_hv, buoi, ly_do))
