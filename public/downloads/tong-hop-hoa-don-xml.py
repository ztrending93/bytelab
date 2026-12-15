#!/usr/bin/env python3
"""
tong-hop-hoa-don-xml.py — Tổng hợp hàng loạt hóa đơn điện tử XML ra file CSV mở bằng Excel.

Đi kèm bài: https://bytelab.vn/guides/python-tong-hop-hoa-don-dien-tu-xml/

Script làm gì:
  * Quét thư mục (cả thư mục con) tìm file .xml và file .zip chứa .xml.
  * Đọc các thẻ hóa đơn theo cấu trúc thẻ viết tắt của Tổng cục Thuế/Cục Thuế
    (HDon > DLHDon > TTChung / NDHDon > NBan, NMua, DSHHDVu, TToan).
  * Xuất 3 file CSV (UTF-8 có BOM để Excel hiện đúng tiếng Việt):
      - hoa-don.csv  : mỗi hóa đơn một dòng
      - chi-tiet.csv : mỗi dòng hàng hóa/dịch vụ một dòng
      - canh-bao.csv : file lỗi, hóa đơn trùng, tổng tiền lệch...
  * Không gửi dữ liệu đi đâu cả: chỉ đọc file trên máy, chỉ dùng thư viện chuẩn.

Script KHÔNG làm:
  * Không kiểm tra chữ ký số và không tra cứu tình trạng hóa đơn với cơ quan thuế.
    Hãy tra cứu trên https://hoadondientu.gdt.gov.vn trước khi kê khai.

Cách dùng:
  python tong-hop-hoa-don-xml.py --tao-mau ./hoa-don-mau        # tạo 3 hóa đơn mẫu để thử
  python tong-hop-hoa-don-xml.py ./hoa-don-mau --out ./ket-qua
  python tong-hop-hoa-don-xml.py ./thang-11 --mst-cua-toi 0101234567 --tu 2026-11-01 --den 2026-11-30
  python tong-hop-hoa-don-xml.py ./thang-11 --sep ";"            # nếu Excel của bạn dùng dấu ; ngăn cột

Yêu cầu: Python 3.10+ (chỉ thư viện chuẩn).
"""

from __future__ import annotations

import argparse
import csv
import sys
import zipfile
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from xml.etree import ElementTree as ET

MAX_XML_BYTES = 20 * 1024 * 1024  # một hóa đơn XML thật thường chỉ vài chục KB
TOLERANCE = Decimal("1")  # cho phép lệch 1 đơn vị tiền do làm tròn

# TChat (tính chất dòng hàng) theo cách các nhà cung cấp hóa đơn thường dùng:
# 1 = hàng hóa/dịch vụ, 2 = khuyến mại, 3 = chiết khấu thương mại, 4 = ghi chú/diễn giải.
TCHAT_TEN = {"1": "Hàng hóa, dịch vụ", "2": "Khuyến mại", "3": "Chiết khấu", "4": "Ghi chú"}

INVOICE_COLUMNS = [
    "file", "chieu", "ngay_lap", "mau_so", "ky_hieu", "so_hd", "loai_hd",
    "mst_ban", "ten_ban", "mst_mua", "ten_mua", "tien_te", "ty_gia",
    "tien_truoc_thue", "tien_thue", "chiet_khau", "tong_thanh_toan",
    "co_ma_cqt", "ma_cqt", "so_dong_hang", "trang_thai",
]
LINE_COLUMNS = [
    "file", "ky_hieu", "so_hd", "ngay_lap", "mst_ban", "stt", "tinh_chat",
    "ma_hang", "ten_hang", "dvt", "so_luong", "don_gia", "thanh_tien", "thue_suat",
]
ISSUE_COLUMNS = ["file", "ky_hieu", "so_hd", "muc_do", "noi_dung"]


# ---------------------------------------------------------------- đọc XML

def local(tag: str) -> str:
    """Bỏ namespace: '{urn:x}SHDon' -> 'SHDon'."""
    return tag.rsplit("}", 1)[-1]


def child(node: ET.Element | None, *path: str) -> ET.Element | None:
    """Đi xuống theo tên thẻ, không phân biệt namespace."""
    for name in path:
        if node is None:
            return None
        node = next((c for c in node if local(c.tag) == name), None)
    return node


def children(node: ET.Element | None, name: str) -> list[ET.Element]:
    return [] if node is None else [c for c in node if local(c.tag) == name]


def text(node: ET.Element | None, *path: str) -> str:
    found = child(node, *path) if path else node
    return (found.text or "").strip() if found is not None else ""


def number(raw: str) -> Decimal | None:
    raw = raw.strip().replace(" ", "")
    if not raw:
        return None
    try:
        return Decimal(raw)
    except InvalidOperation:
        return None


def parse_xml(data: bytes) -> ET.Element:
    if len(data) > MAX_XML_BYTES:
        raise ValueError(f"file lớn bất thường ({len(data) // 1024} KB), bỏ qua")
    head = data[:4096].upper()
    # Hóa đơn thật không dùng DOCTYPE/ENTITY; chặn để tránh XML độc hại.
    if b"<!DOCTYPE" in head or b"<!ENTITY" in data.upper():
        raise ValueError("file chứa DOCTYPE/ENTITY, không phải XML hóa đơn chuẩn")
    return ET.fromstring(data)


def find_invoices(root: ET.Element) -> list[ET.Element]:
    """Trả về các thẻ HDon (file có thể là HDon trần hoặc gói trong TDiep/DLieu)."""
    if local(root.tag) == "HDon":
        return [root]
    found = [el for el in root.iter() if local(el.tag) == "HDon"]
    if found:
        return found
    if local(root.tag) == "DLHDon":  # một số phần mềm chỉ xuất phần dữ liệu
        return [root]
    return []


def iter_sources(paths: list[Path]):
    """Sinh (tên hiển thị, bytes) cho mọi XML tìm được, kể cả trong ZIP."""
    for base in paths:
        files = [base] if base.is_file() else sorted((p for p in base.rglob("*") if p.is_file()),
                                                     key=lambda p: (str(p.parent), len(p.name), p.name))
        for path in files:
            suffix = path.suffix.lower()
            if suffix == ".xml":
                yield str(path), path.read_bytes()
            elif suffix == ".zip":
                try:
                    with zipfile.ZipFile(path) as zf:
                        for info in zf.infolist():
                            if info.filename.lower().endswith(".xml") and info.file_size <= MAX_XML_BYTES:
                                yield f"{path}!{info.filename}", zf.read(info)
                except zipfile.BadZipFile:
                    yield str(path), b""  # để báo lỗi ở bước sau


# ---------------------------------------------------------------- mô hình

@dataclass
class Invoice:
    file: str
    row: dict
    lines: list[dict] = field(default_factory=list)
    issues: list[tuple[str, str]] = field(default_factory=list)

    def warn(self, level: str, message: str) -> None:
        self.issues.append((level, message))

    @property
    def key(self) -> tuple[str, str, str, str]:
        r = self.row
        return (r["mst_ban"], r["mau_so"], r["ky_hieu"], r["so_hd"].lstrip("0"))


def read_invoice(hdon: ET.Element, source: str) -> Invoice:
    dl = child(hdon, "DLHDon") if local(hdon.tag) == "HDon" else hdon
    tt = child(dl, "TTChung")
    nd = child(dl, "NDHDon")
    ttoan = child(nd, "TToan")

    tien_truoc_thue = number(text(ttoan, "TgTCThue"))
    tien_thue = number(text(ttoan, "TgTThue"))
    tong = number(text(ttoan, "TgTTTBSo"))
    ma_cqt = text(hdon, "MCCQT") if local(hdon.tag) == "HDon" else ""

    row = {
        "file": source,
        "chieu": "",
        "ngay_lap": text(tt, "NLap")[:10],
        "mau_so": text(tt, "KHMSHDon"),
        "ky_hieu": text(tt, "KHHDon"),
        "so_hd": text(tt, "SHDon"),
        "loai_hd": text(tt, "THDon"),
        "mst_ban": text(nd, "NBan", "MST"),
        "ten_ban": text(nd, "NBan", "Ten"),
        "mst_mua": text(nd, "NMua", "MST"),
        "ten_mua": text(nd, "NMua", "Ten") or text(nd, "NMua", "HVTNMHang"),
        "tien_te": text(tt, "DVTTe") or "VND",
        "ty_gia": text(tt, "TGia"),
        "tien_truoc_thue": tien_truoc_thue,
        "tien_thue": tien_thue,
        "chiet_khau": number(text(ttoan, "TTCKTMai")),
        "tong_thanh_toan": tong,
        "co_ma_cqt": "Có" if ma_cqt else "Không",
        "ma_cqt": ma_cqt,
        "so_dong_hang": 0,
        "trang_thai": "OK",
    }
    inv = Invoice(file=source, row=row)

    for item in children(child(nd, "DSHHDVu"), "HHDVu"):
        tchat = text(item, "TChat") or "1"
        inv.lines.append({
            "file": source, "ky_hieu": row["ky_hieu"], "so_hd": row["so_hd"],
            "ngay_lap": row["ngay_lap"], "mst_ban": row["mst_ban"],
            "stt": text(item, "STT"), "tinh_chat": TCHAT_TEN.get(tchat, tchat),
            "ma_hang": text(item, "MHHDVu"), "ten_hang": text(item, "THHDVu"),
            "dvt": text(item, "DVTinh"), "so_luong": number(text(item, "SLuong")),
            "don_gia": number(text(item, "DGia")), "thanh_tien": number(text(item, "ThTien")),
            "thue_suat": text(item, "TSuat"),
            "_tchat": tchat,
        })
    row["so_dong_hang"] = len(inv.lines)

    # --- kiểm tra thông tin bắt buộc
    for col, label in [("ky_hieu", "ký hiệu (KHHDon)"), ("so_hd", "số hóa đơn (SHDon)"),
                       ("ngay_lap", "ngày lập (NLap)"), ("mst_ban", "MST người bán")]:
        if not row[col]:
            inv.warn("LOI", f"thiếu {label}")
    if tong is None:
        inv.warn("LOI", "thiếu tổng tiền thanh toán (TgTTTBSo)")

    # --- kiểm tra tổng tiền nội bộ hóa đơn
    if tien_truoc_thue is not None and tong is not None:
        expected = tien_truoc_thue + (tien_thue or 0) + (number(text(ttoan, "TgTPhi")) or 0)
        if abs(expected - tong) > TOLERANCE:
            inv.warn("CANH_BAO", f"trước thuế + thuế = {expected} nhưng tổng thanh toán = {tong}")

    goods = [l["thanh_tien"] or 0 for l in inv.lines if l["_tchat"] == "1"]
    discounts = [l["thanh_tien"] or 0 for l in inv.lines if l["_tchat"] == "3"]
    if goods and tien_truoc_thue is not None:
        computed = sum(goods, Decimal(0)) - sum(discounts, Decimal(0))
        if abs(computed - tien_truoc_thue) > TOLERANCE:
            inv.warn("CANH_BAO", f"cộng các dòng hàng = {computed} nhưng TgTCThue = {tien_truoc_thue}")

    rates = children(child(ttoan, "THTTLTSuat"), "LTSuat")
    if rates and tien_thue is not None:
        tax_sum = sum((number(text(r, "TThue")) or Decimal(0) for r in rates), Decimal(0))
        if abs(tax_sum - tien_thue) > TOLERANCE:
            inv.warn("CANH_BAO", f"cộng thuế theo thuế suất = {tax_sum} nhưng TgTThue = {tien_thue}")

    return inv


# ---------------------------------------------------------------- xử lý chính

def collect(paths: list[Path], my_tax_id: str, date_from: str, date_to: str):
    invoices: list[Invoice] = []
    file_issues: list[dict] = []
    seen: dict[tuple, str] = {}

    for source, data in iter_sources(paths):
        try:
            root = parse_xml(data)
        except (ET.ParseError, ValueError) as exc:
            file_issues.append({"file": source, "ky_hieu": "", "so_hd": "",
                                "muc_do": "LOI", "noi_dung": f"không đọc được XML: {exc}"})
            continue
        found = find_invoices(root)
        if not found:
            file_issues.append({"file": source, "ky_hieu": "", "so_hd": "", "muc_do": "BO_QUA",
                                "noi_dung": "không có thẻ HDon/DLHDon (có thể là thông báo, tờ khai...)"})
            continue

        for hdon in found:
            inv = read_invoice(hdon, source)
            r = inv.row
            if date_from and r["ngay_lap"] and r["ngay_lap"] < date_from:
                continue
            if date_to and r["ngay_lap"] and r["ngay_lap"] > date_to:
                continue
            if my_tax_id:
                if r["mst_mua"] == my_tax_id:
                    r["chieu"] = "Mua vào"
                elif r["mst_ban"] == my_tax_id:
                    r["chieu"] = "Bán ra"
                else:
                    r["chieu"] = "Khác"
                    inv.warn("CANH_BAO", f"MST {my_tax_id} không phải người mua hay người bán")
            if inv.key in seen and all(inv.key):
                r["trang_thai"] = "TRUNG"
                inv.warn("TRUNG", f"trùng hóa đơn đã đọc ở {seen[inv.key]}, không cộng vào tổng")
            else:
                seen[inv.key] = source
                if any(level == "LOI" for level, _ in inv.issues):
                    r["trang_thai"] = "LOI"
                elif inv.issues:
                    r["trang_thai"] = "CANH_BAO"
            invoices.append(inv)

    invoices.sort(key=lambda i: (i.row["ngay_lap"], i.row["mst_ban"], i.row["ky_hieu"], i.row["so_hd"]))
    return invoices, file_issues


def fmt(value) -> str:
    if value is None:
        return ""
    if isinstance(value, Decimal):
        return format(value.normalize(), "f") if value == value.to_integral() else format(value, "f")
    return str(value)


def write_csv(path: Path, columns: list[str], rows: list[dict], sep: str) -> None:
    with path.open("w", encoding="utf-8-sig", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=columns, delimiter=sep, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({k: fmt(row.get(k)) for k in columns})


def print_summary(invoices: list[Invoice], file_issues: list[dict]) -> None:
    counted = [i for i in invoices if i.row["trang_thai"] != "TRUNG"]
    by_currency: dict[str, list[Decimal]] = defaultdict(lambda: [Decimal(0)] * 3)
    by_seller: dict[str, list] = defaultdict(lambda: ["", 0, Decimal(0)])
    for inv in counted:
        r = inv.row
        totals = by_currency[r["tien_te"]]
        totals[0] += r["tien_truoc_thue"] or 0
        totals[1] += r["tien_thue"] or 0
        totals[2] += r["tong_thanh_toan"] or 0
        seller = by_seller[r["mst_ban"]]
        seller[0] = r["ten_ban"]
        seller[1] += 1
        seller[2] += r["tong_thanh_toan"] or 0

    statuses = defaultdict(int)
    for inv in invoices:
        statuses[inv.row["trang_thai"]] += 1

    print(f"\nĐã đọc {len(invoices)} hóa đơn: " + ", ".join(f"{k} {v}" for k, v in sorted(statuses.items())))
    if file_issues:
        print(f"File không đọc được hoặc bỏ qua: {len(file_issues)} (xem canh-bao.csv)")
    for cur, (pre, tax, total) in sorted(by_currency.items()):
        print(f"  [{cur}] trước thuế {pre:,.0f} | thuế {tax:,.0f} | thanh toán {total:,.0f}")
    print("\nTop 5 người bán theo tổng thanh toán:")
    top = sorted(by_seller.items(), key=lambda kv: kv[1][2], reverse=True)[:5]
    for mst, (name, count, total) in top:
        print(f"  {mst:<14} {name[:40]:<40} {count:>4} HĐ  {total:>18,.0f}")


# ---------------------------------------------------------------- dữ liệu mẫu

SAMPLE = """<?xml version="1.0" encoding="UTF-8"?>
<HDon>
  <DLHDon Id="data">
    <TTChung>
      <PBan>2.1.0</PBan><THDon>Hóa đơn giá trị gia tăng</THDon>
      <KHMSHDon>1</KHMSHDon><KHHDon>C26TAA</KHHDon><SHDon>{so}</SHDon>
      <NLap>{ngay}</NLap><DVTTe>VND</DVTTe><TGia>1</TGia><HTTToan>TM/CK</HTTToan>
    </TTChung>
    <NDHDon>
      <NBan><Ten>{ten_ban}</Ten><MST>{mst_ban}</MST><DChi>Hà Nội</DChi></NBan>
      <NMua><Ten>Công ty Mẫu Người Mua</Ten><MST>0109999999</MST><DChi>TP. Hồ Chí Minh</DChi></NMua>
      <DSHHDVu>
        <HHDVu><TChat>1</TChat><STT>1</STT><MHHDVu>SP01</MHHDVu><THHDVu>Giấy in A4</THHDVu>
          <DVTinh>Thùng</DVTinh><SLuong>{sl}</SLuong><DGia>350000</DGia><ThTien>{tien}</ThTien><TSuat>8%</TSuat></HHDVu>
        <HHDVu><TChat>4</TChat><STT>2</STT><THHDVu>Giao hàng tại kho người mua</THHDVu></HHDVu>
      </DSHHDVu>
      <TToan>
        <THTTLTSuat><LTSuat><TSuat>8%</TSuat><ThTien>{tien}</ThTien><TThue>{thue}</TThue></LTSuat></THTTLTSuat>
        <TgTCThue>{tien}</TgTCThue><TgTThue>{thue}</TgTThue><TgTTTBSo>{tong}</TgTTTBSo>
        <TgTTTBChu>(Dữ liệu mẫu)</TgTTTBChu>
      </TToan>
    </NDHDon>
  </DLHDon>
  <MCCQT>{ma}</MCCQT>
</HDon>
"""


def make_samples(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    samples = [
        ("101", "2026-11-03", "Công ty Mẫu A", "0100000001", 10, "MAU0000000000000000000000001", 0),
        ("102", "2026-11-15", "Công ty Mẫu B", "0100000002", 4, "", 0),
        ("103", "2026-11-28", "Công ty Mẫu A", "0100000001", 2, "MAU0000000000000000000000003", 5000),
    ]
    for so, ngay, ten, mst, sl, ma, lech in samples:
        tien = sl * 350000
        thue = tien * 8 // 100
        xml = SAMPLE.format(so=so, ngay=ngay, ten_ban=ten, mst_ban=mst, sl=sl,
                            tien=tien, thue=thue, tong=tien + thue + lech, ma=ma)
        (folder / f"hd-{mst}-{so}.xml").write_text(xml, encoding="utf-8")
    # bản sao của hóa đơn 101 (giả lập tải trùng 2 lần) và một file hỏng
    (folder / "hd-0100000001-101 (1).xml").write_text(
        (folder / "hd-0100000001-101.xml").read_text(encoding="utf-8"), encoding="utf-8")
    (folder / "tai-loi.xml").write_text("<HDon><DLHDon>", encoding="utf-8")
    print(f"Đã tạo 5 file mẫu trong {folder}. Chạy thử:\n"
          f"  python {Path(sys.argv[0]).name} {folder} --mst-cua-toi 0109999999")


# ---------------------------------------------------------------- CLI

def main() -> int:
    parser = argparse.ArgumentParser(description="Tổng hợp hóa đơn điện tử XML ra CSV.")
    parser.add_argument("inputs", nargs="*", type=Path, help="thư mục hoặc file .xml/.zip")
    parser.add_argument("--out", type=Path, default=Path("ket-qua-hoa-don"), help="thư mục xuất CSV")
    parser.add_argument("--mst-cua-toi", default="", help="MST công ty bạn, để phân loại mua vào/bán ra")
    parser.add_argument("--tu", default="", help="chỉ lấy hóa đơn lập từ ngày YYYY-MM-DD")
    parser.add_argument("--den", default="", help="chỉ lấy hóa đơn lập đến ngày YYYY-MM-DD")
    parser.add_argument("--sep", default=",", help='ký tự ngăn cột CSV, ví dụ ";"')
    parser.add_argument("--tao-mau", type=Path, metavar="THU_MUC", help="tạo hóa đơn mẫu để thử rồi thoát")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):  # tránh lỗi in tiếng Việt trên console Windows cũ
        sys.stdout.reconfigure(errors="replace")

    if args.tao_mau:
        make_samples(args.tao_mau)
        return 0
    if not args.inputs:
        parser.error("cần ít nhất một thư mục hoặc file (hoặc dùng --tao-mau)")
    for d in (args.tu, args.den):
        if d:
            try:
                date.fromisoformat(d)
            except ValueError:
                parser.error(f"ngày '{d}' phải có dạng YYYY-MM-DD")
    missing = [str(p) for p in args.inputs if not p.exists()]
    if missing:
        parser.error("không tìm thấy: " + ", ".join(missing))

    invoices, file_issues = collect(args.inputs, args.mst_cua_toi.strip(), args.tu, args.den)

    args.out.mkdir(parents=True, exist_ok=True)
    issues = list(file_issues)
    for inv in invoices:
        for level, message in inv.issues:
            issues.append({"file": inv.file, "ky_hieu": inv.row["ky_hieu"], "so_hd": inv.row["so_hd"],
                           "muc_do": level, "noi_dung": message})
    write_csv(args.out / "hoa-don.csv", INVOICE_COLUMNS, [i.row for i in invoices], args.sep)
    write_csv(args.out / "chi-tiet.csv", LINE_COLUMNS,
              [l for i in invoices if i.row["trang_thai"] != "TRUNG" for l in i.lines], args.sep)
    write_csv(args.out / "canh-bao.csv", ISSUE_COLUMNS, issues, args.sep)

    print_summary(invoices, file_issues)
    print(f"\nĐã ghi hoa-don.csv, chi-tiet.csv, canh-bao.csv vào {args.out}/")
    return 1 if any(i["muc_do"] == "LOI" for i in issues) else 0


if __name__ == "__main__":
    sys.exit(main())
