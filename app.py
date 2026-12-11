from pathlib import Path

app_code = r'''"""ACG Handover tool: serves the web pages and fills the original ACG PDFs.
Local run: python app.py, then open http://localhost:5000
Render start command: gunicorn app:app
"""
import os
import re
import threading
import webbrowser
import traceback
from io import BytesIO

from flask import Flask, request, jsonify, redirect, send_file
from werkzeug.exceptions import HTTPException

try:
    import pymupdf as fitz
except ImportError:
    import fitz

BASE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE = os.path.join(BASE, "Handover Form.pdf")
CHECKLIST_TEMPLATE = os.path.join(BASE, "Check_List_Form.pdf")
PORT = int(os.environ.get("PORT", 5000))

app = Flask(__name__, static_folder=BASE, static_url_path="")
FONT, SIZE, RIGHT = "helv", 11, 540

ROWS = [
    [("Date:", "date")],
    [("Employee Name:", "name"), ("Employee Code:", "code")],
    [("Designation:", "desig"), ("Dept.:", "dept")],
    [("Company Name & Location:", "company")],
    [("Device:", "device"), ("Make:", "make"), ("Model:", "model")],
    [("Serial Number:", "serial"), ("Adapter Serial No. (For Laptop):", "adapter")],
    [("Processor:", "proc"), ("Memory:", "ram"), ("Hard Disk:", "stor")],
    [("Mouse Details:", "mouse"), ("Keyboard Details:", "kb")],
    [("Monitor Make & Model:", "monMake"), ("Monitor Serial No:", "monSerial")],
    [("AD Username:", "ad")],
    [("Equipment Accessories:", "acc")],
    [("Additional Comments (P.O Details & Asset Code):", "notes")],
    [("Warranty Start:", "wstart"), ("Warranty End:", "wend")],
]


def _spans(page):
    return [s for b in page.get_text("dict")["blocks"] for l in b.get("lines", []) for s in l["spans"]]


def _find(page, label):
    hits = sorted(page.search_for(label), key=lambda r: (round(r.y0), r.x0))
    return hits[0] if hits else None


def _baseline(spans, rect):
    for s in spans:
        b = s["bbox"]
        if b[0] - 1 <= rect.x0 <= b[2] and b[1] - 2 <= rect.y0 <= b[3]:
            return s["origin"][1], b[2]
    return rect.y1 - 2.8, rect.x1


def _write(page, x, y, text, avail):
    text = str(text if text not in (None, "") else "-")
    size = SIZE
    width = fitz.get_text_length(text, fontname=FONT, fontsize=size)
    if width > avail:
        size = max(6.5, size * avail / width)
    page.insert_text((x, y - 1.2), text, fontsize=size, fontname=FONT, color=(0, 0, 0))


def fill_pdf(d):
    if not os.path.isfile(TEMPLATE):
        raise FileNotFoundError("Handover Form.pdf is missing from the application folder.")
    doc = fitz.open(TEMPLATE)
    p1, p2 = doc[0], doc[1]
    spans1 = _spans(p1)

    for s in spans1:
        if s["font"] == "Arial" and s["text"].strip():
            x0, _, x1, _ = s["bbox"]
            oy, sz = s["origin"][1], s["size"]
            p1.draw_rect(fitz.Rect(x0 - 1, oy - sz * 0.95, x1 + 1, oy + 0.6), color=None, fill=(1, 1, 1))
            near = sorted((t for t in spans1 if t["font"].startswith("Calibri") and abs(t["origin"][1] - oy) < 9),
                          key=lambda t: abs(t["origin"][1] - oy))
            by = near[0]["origin"][1] if near else oy
            p1.draw_line((x0 - 1, by + 1.7), (x1 + 1, by + 1.7), color=(0, 0, 0), width=0.6)

    p1.draw_rect(fitz.Rect(263.0, 138.0, 277.5, 152.2), color=None, fill=(1, 1, 1))
    blue = (0.451, 0.612, 0.765)
    boxes = {"New Asset": fitz.Rect(263.2, 142.7, 273.8, 151.7),
             "Temporary Asset": fitz.Rect(374.0, 142.7, 384.5, 151.7)}
    p1.draw_rect(boxes["New Asset"], color=blue, width=1)
    box = boxes.get(d.get("purpose"), boxes["New Asset"])
    p1.draw_polyline([(box.x0 + 1.6, box.y0 + 4.6), (box.x0 + 4.2, box.y0 + 8.0),
                      (box.x0 + 11.2, box.y0 - 3.4)], color=(0, 0, 0), width=1.3)

    for row in ROWS:
        items = [(r, key) for label, key in row if (r := _find(p1, label))]
        items.sort(key=lambda t: t[0].x0)
        for i, (r, key) in enumerate(items):
            y, _ = _baseline(spans1, r)
            x = r.x1 + 4
            end = items[i + 1][0].x0 - 8 if i + 1 < len(items) else RIGHT
            _write(p1, x, y, d.get(key), end - x)

    r = _find(p1, "AD Username:")
    if r:
        y, ad_end = _baseline(spans1, r)
        hx = ad_end + 14
        p1.insert_text((hx, y - 1.2), "Hostname:", fontsize=SIZE, fontname=FONT)
        vx = hx + fitz.get_text_length("Hostname:", fontname=FONT, fontsize=SIZE) + 4
        p1.draw_line((vx, y + 1.5), (RIGHT, y + 1.5), color=(0, 0, 0), width=0.6)
        _write(p1, vx, y, d.get("host"), RIGHT - vx)

    r = _find(p2, "Sr no:")
    if r:
        y, _ = _baseline(_spans(p2), r)
        _write(p2, r.x1 + 4, y, d.get("serial"), 150)

    output = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return output


CELLS = [
    ("u_name", 0, "Username", "one"), ("u_code", 0, "Employee Code", "one"),
    ("u_ad", 0, "AD User login", "one"), ("u_email", 0, "Email ID", "one"),
    ("u_dept", 0, "Department", "one"), ("u_desig", 0, "Designation & Grade", "one"),
    ("u_pay", 0, "Payroll Company Name", "one"), ("u_loc", 0, "Location", "one"),
    ("a_mm", 0, "Make & Model", "two"), ("a_sn", 0, "Serial No.", "two"),
    ("a_proc", 0, "Processor", "two"), ("a_ram", 0, "RAM (Size", "two"),
    ("a_hdd", 0, "Hard disk Type", "two"), ("a_os", 0, "OS Type", "two"),
    ("a_host", 0, "Hostname", "two"), ("a_dom", 0, "Specify Domain", "two"),
    ("a_acc", 0, "Other Hardware Accessories", "two"),
    ("s1", 1, "Email Client", "two"), ("s2", 1, "O365 Office/Open Office", "two"),
    ("s3", 1, "One Drive installation", "two"), ("s4", 1, "MS Teams installation", "two"),
    ("s5", 1, "Sophos", "two"), ("s6", 1, "Disk Encryption", "two"),
    ("s7", 1, "Global Protect", "two"), ("s8", 1, "Adobe Reader", "two"),
    ("s9", 1, "SAP installation", "two"), ("s10", 1, "SAP FTP File", "two"),
    ("s11", 1, "DMS Folder", "two"), ("s12", 1, "SAM Agent", "two"),
    ("s13", 1, "Patch Manager", "two"), ("s14", 1, "Cloud Protect", "two"),
    ("s15", 1, "Pea Zip", "two"), ("s16", 1, "Browser (Chrome", "two"),
    ("s17", 1, "Teamviewer Host", "two"), ("s18", 1, "Cloud Strike", "two"),
    ("s19", 1, "Z SCALER", "two"), ("s20", 1, "AutoCAD", "two"),
    ("s21", 1, "Solid Edge", "two"), ("s22", 1, "COREL", "two"),
    ("s23", 1, "Adobe Software", "two"), ("s24", 1, "Eplan", "two"),
    ("s25", 1, "WVD", "two"), ("s26", 1, "DLP", "two"),
    ("s27", 1, "Other Software (Mention", "two"),
    ("b1", 1, "User Profile Data", "two"), ("b2", 1, "Internet favourites", "two"),
    ("b3", 1, "E-mail local address", "two"), ("b4", 1, "Standard Email Signature", "two"),
    ("b5", 2, "Printers/Scanner Details", "two"), ("b6", 2, "SAP Login (SAPLOGIN.ini)", "two"),
    ("b7", 2, "File server Mapping Details", "two"),
]
COL2, COL3, TABLE_RIGHT = 234, 409, 567
SIGNOFF = ["1) Can log in", "2) Has located where", "3) Has found Internet", "4) Has found one drive",
           "5) Check printer", "6) Can access old", "7) Has located sent", "8) Check MS Teams",
           "9) Can access all", "10) Has all requested", "11) Able to connect", "12) Can be able",
           "13) Standard Email"]
PURPOSE_BOXES = {"New Asset": (250.2, 181.7), "Replacement Asset": (366.0, 181.7),
                 "Temporary Asset": (477.8, 181.7)}


def _hlines(page):
    ys = set()
    for dr in page.get_drawings():
        for it in dr["items"]:
            if it[0] == "l" and abs(it[1].y - it[2].y) < 0.6 and abs(it[1].x - it[2].x) > 20:
                ys.add(round(it[1].y, 1))
            elif it[0] == "re" and it[1].height < 1.6 and it[1].width > 20:
                ys.add(round(it[1].y0 + it[1].height / 2, 1))
    return sorted(ys)


def _put(page, x, y, text, avail, size=10, font=FONT):
    text = str(text if text not in (None, "") else "-")
    width = fitz.get_text_length(text, fontname=font, fontsize=size)
    if width > avail:
        size = max(6, size * avail / width)
    page.insert_text((x, y), text, fontsize=size, fontname=font, color=(0, 0, 0))


def fill_checklist(d):
    if not os.path.isfile(CHECKLIST_TEMPLATE):
        raise FileNotFoundError("Check_List_Form.pdf is missing from the application folder.")
    doc = fitz.open(CHECKLIST_TEMPLATE)
    pages = list(doc)
    keep = {}
    for pn, page in enumerate(pages):
        for span in _spans(page):
            t = span["text"].strip()
            if ((pn == 0 and t.startswith("Date:")) or
                (pn == 1 and t in ("Outlook E3", "O365 Office")) or
                (pn == 2 and "Ashok" in t)):
                x0, y0, x1, y1 = span["bbox"]
                page.draw_rect(fitz.Rect(x0 - 1, y0, x1 + 1, y1 + 0.5), color=None, fill=(1, 1, 1))
                keep[(pn, t[:4])] = span

    p1, p2, p3 = pages
    span = keep.get((0, "Date"))
    if span:
        p1.insert_text((span["bbox"][0], span["origin"][1]),
                       "Date: " + str(d.get("date", "")), fontsize=11.5, fontname=FONT)

    sp1 = _spans(p1)
    r = _find(p1, "Workstation): -")
    if r:
        y, _ = _baseline(sp1, r)
        _write(p1, r.x1 + 6, y, d.get("atype"), 140)
    box = PURPOSE_BOXES.get(d.get("purpose"))
    if box:
        x, y = box
        p1.draw_polyline([(x + 1.6, y + 4.6), (x + 4.2, y + 8.0),
                          (x + 11.2, y - 3.4)], color=(0, 0, 0), width=1.3)
    r = _find(p1, "duration date: -")
    if r and d.get("purpose") == "Temporary Asset":
        y, _ = _baseline(sp1, r)
        _write(p1, r.x1 + 6, y, d.get("dur"), 200)

    cells = d.get("cells", {})
    lines = {pn: _hlines(page) for pn, page in enumerate(pages)}
    for key, pn, label, kind in CELLS:
        page = pages[pn]
        r = _find(page, label)
        if not r or key not in cells:
            continue
        cy = (r.y0 + r.y1) / 2
        above = [y for y in lines[pn] if y < cy - 1]
        below = [y for y in lines[pn] if y > cy + 1]
        if not above or not below:
            continue
        top = max(above)
        if top < 90:
            top = 101
        baseline = (top + min(below)) / 2 + 3.4
        value = cells[key]
        if kind == "one":
            _put(page, COL2 + 5, baseline, value, TABLE_RIGHT - COL2 - 10)
        else:
            old, new = value if isinstance(value, list) else ("-", value)
            _put(page, COL2 + 5, baseline, old, COL3 - COL2 - 10)
            _put(page, COL3 + 5, baseline, new, TABLE_RIGHT - COL3 - 10)

    sp3 = _spans(p3)
    span = keep.get((2, "Asho"))
    if span:
        p3.insert_text((span["bbox"][0] + 1, span["origin"][1]),
                       str(d.get("engineer", "")), fontsize=11, fontname="hebo")
    r = _find(p3, "IT Helpdesk Call ID:")
    if r:
        y, _ = _baseline(sp3, r)
        _write(p3, r.x1 + 5, y, d.get("callid"), 250)
    for i, label in enumerate(SIGNOFF if d.get("signoff") else []):
        r = _find(p3, label)
        if not r:
            continue
        y, _ = _baseline(sp3, r)
        x = 380
        if i == 9:
            end = _find(p3, "functioning properly:")
            x = (end.x1 + 5) if end else 468
        answers = d.get("signoff") or []
        _write(p3, x, y, answers[i] if i < len(answers) else "-", 120)
    r = _find(p3, "Username & Sign:")
    if r and d.get("username"):
        y, _ = _baseline(sp3, r)
        _write(p3, r.x1 + 6, y, d.get("username"), 230)
    r = _find(p3, "Feedback: -")
    if r and d.get("feedback"):
        y, _ = _baseline(sp3, r)
        _write(p3, r.x1 + 6, y, d.get("feedback"), 440)

    output = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return output


def _safe_filename(value, fallback="Employee"):
    name = re.sub(r'[\\/:*?"<>|]', "", str(value or "").strip())
    name = re.sub(r"\s+", "_", name).strip("._")
    return name or fallback


@app.after_request
def cors(response):
    # Render serves the frontend and API from one origin. This also permits the
    # existing GitHub Pages frontend during local/testing use.
    origin = request.headers.get("Origin", "")
    allowed = origin == "https://izmomin14.github.io" or re.match(
        r"^http://(localhost|127\.0\.0\.1)(:\d+)?$", origin
    )
    if allowed:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Vary"] = "Origin"
    return response


@app.errorhandler(Exception)
def handle_error(error):
    if isinstance(error, HTTPException):
        return error
    traceback.print_exc()
    return jsonify(ok=False, error=f"{type(error).__name__}: {error}"), 500


@app.get("/")
def home():
    return redirect("/index.html")


@app.post("/api/generate")
def generate():
    body = request.get_json(force=True, silent=True) or {}
    data = body.get("data") or {}
    try:
        pdf_bytes = fill_pdf(data)
        filename = f"{_safe_filename(data.get('name'))}_handover_form.pdf"
        return send_file(BytesIO(pdf_bytes), mimetype="application/pdf",
                         as_attachment=True, download_name=filename)
    except Exception as error:
        return jsonify(ok=False, error=str(error)), 500


@app.post("/api/generate-checklist")
def generate_checklist():
    body = request.get_json(force=True, silent=True) or {}
    data = body.get("data") or {}
    try:
        pdf_bytes = fill_checklist(data)
        person = data.get("name") or data.get("username") or data.get("u_name")
        filename = f"{_safe_filename(person)}_Checklist.pdf"
        return send_file(BytesIO(pdf_bytes), mimetype="application/pdf",
                         as_attachment=True, download_name=filename)
    except Exception as error:
        return jsonify(ok=False, error=str(error)), 500


if __name__ == "__main__":
    threading.Timer(1.2, lambda: webbrowser.open(f"http://127.0.0.1:{PORT}/index.html")).start()
    app.run(host="0.0.0.0", port=PORT)
'''

path = Path("/mnt/data/app.py")
path.write_text(app_code, encoding="utf-8")
compile(app_code, "app.py", "exec")
print(f"Created and syntax-checked: {path}")
