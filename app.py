"""ACG Handover tool: serves the web pages and fills the original ACG PDF.
Run:  python app.py   (or double-click start.bat), then open http://localhost:5000
"""
import os, re, subprocess, sys, threading, traceback, webbrowser
from flask import Flask, request, jsonify, redirect, send_file
from io import BytesIO
from werkzeug.exceptions import HTTPException
try:
    import pymupdf as fitz          # newer PyMuPDF
except ImportError:
    import fitz                     # older PyMuPDF

BASE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE = os.path.join(BASE, "Handover Form.pdf")          # your original ACG form
PORT = 5000

app = Flask(__name__, static_folder=BASE, static_url_path="")

FONT, SIZE, RIGHT = "helv", 11, 540
# each line of the form: labels left to right and the data key that fills each one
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
    """First (top-most) place where the label is printed."""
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
    doc = fitz.open(TEMPLATE)
    p1, p2 = doc[0], doc[1]
    spans1 = _spans(p1)

    # 1) hide the sample text that is typed into the original form (LAPTOP, DELL, ...)
    for s in spans1:
        if s["font"] == "Arial" and s["text"].strip():
            x0, _, x1, _ = s["bbox"]; oy = s["origin"][1]; sz = s["size"]
            p1.draw_rect(fitz.Rect(x0 - 1, oy - sz * 0.95, x1 + 1, oy + 0.6), color=None, fill=(1, 1, 1))
            near = sorted((t for t in spans1 if t["font"].startswith("Calibri") and abs(t["origin"][1] - oy) < 9),
                          key=lambda t: abs(t["origin"][1] - oy))
            by = near[0]["origin"][1] if near else oy
            p1.draw_line((x0 - 1, by + 1.7), (x1 + 1, by + 1.7), color=(0, 0, 0), width=0.6)   # put the underline back

    # 2) purpose tick boxes
    p1.draw_rect(fitz.Rect(263.0, 138.0, 277.5, 152.2), color=None, fill=(1, 1, 1))
    blue = (0.451, 0.612, 0.765)
    boxes = {"New Asset": fitz.Rect(263.2, 142.7, 273.8, 151.7), "Temporary Asset": fitz.Rect(374.0, 142.7, 384.5, 151.7)}
    p1.draw_rect(boxes["New Asset"], color=blue, width=1)
    box = boxes.get(d.get("purpose"), boxes["New Asset"])
    p1.draw_polyline([(box.x0 + 1.6, box.y0 + 4.6), (box.x0 + 4.2, box.y0 + 8.0), (box.x0 + 11.2, box.y0 - 3.4)], color=(0, 0, 0), width=1.3)

    # 3) fill every field after its label
    for row in ROWS:
        items = []
        for label, key in row:
            r = _find(p1, label)
            if r:
                items.append((r, key))
        items.sort(key=lambda t: t[0].x0)
        for i, (r, key) in enumerate(items):
            y, _ = _baseline(spans1, r)
            x = r.x1 + 4
            end = items[i + 1][0].x0 - 8 if i + 1 < len(items) else RIGHT
            _write(p1, x, y, d.get(key), end - x)

    # 4) hostname, next to the AD Username
    r = _find(p1, "AD Username:")
    if r:
        y, ad_end = _baseline(spans1, r)
        hx = ad_end + 14
        p1.insert_text((hx, y - 1.2), "Hostname:", fontsize=SIZE, fontname=FONT)
        vx = hx + fitz.get_text_length("Hostname:", fontname=FONT, fontsize=SIZE) + 4
        p1.draw_line((vx, y + 1.5), (RIGHT, y + 1.5), color=(0, 0, 0), width=0.6)
        _write(p1, vx, y, d.get("host"), RIGHT - vx)
        # AD username must stop before the Hostname label
    # 5) page 2: serial number in the acknowledgment line
    r = _find(p2, "Sr no:")
    if r:
        y, _ = _baseline(_spans(p2), r)
        _write(p2, r.x1 + 4, y, d.get("serial"), 150)

    out = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return out


PAGES_ORIGINS = ["https://izmomin14.github.io"]        # your GitHub Pages site: only this site (and localhost) may call this app


@app.after_request
def cors(resp):
    """Lets pages opened from VS Code Live Server, localhost or your GitHub Pages site talk to this app."""
    o = request.headers.get("Origin", "")
    if o in PAGES_ORIGINS or re.match(r"^http://(localhost|127\.0\.0\.1)(:\d+)?$", o):
        resp.headers["Access-Control-Allow-Origin"] = o
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        resp.headers["Access-Control-Allow-Private-Network"] = "true"      # a public site calling localhost
        resp.headers["Vary"] = "Origin"
    return resp


@app.errorhandler(Exception)
def oops(e):
    if isinstance(e, HTTPException):
        return e
    traceback.print_exc()                      # full error shows in the black window
    return jsonify(ok=False, error=f"{type(e).__name__}: {e}"), 500



# ---------------------------------------------------------------- Check List
CHECKLIST_TEMPLATE = os.path.join(BASE, "Check_List_Form.pdf")        # your original Check List form
# key, page number (0 = first), text printed on the form, one value or Old|New columns
CELLS = [
    ("u_name", 0, "Username", "one"), ("u_code", 0, "Employee Code", "one"), ("u_ad", 0, "AD User login", "one"),
    ("u_email", 0, "Email ID", "one"), ("u_dept", 0, "Department", "one"), ("u_desig", 0, "Designation & Grade", "one"),
    ("u_pay", 0, "Payroll Company Name", "one"), ("u_loc", 0, "Location", "one"),
    ("a_mm", 0, "Make & Model", "two"), ("a_sn", 0, "Serial No.", "two"), ("a_proc", 0, "Processor", "two"),
    ("a_ram", 0, "RAM (Size", "two"), ("a_hdd", 0, "Hard disk Type", "two"), ("a_os", 0, "OS Type", "two"),
    ("a_host", 0, "Hostname", "two"), ("a_dom", 0, "Specify Domain", "two"), ("a_acc", 0, "Other Hardware Accessories", "two"),
    ("s1", 1, "Email Client", "two"), ("s2", 1, "O365 Office/Open Office", "two"), ("s3", 1, "One Drive installation", "two"),
    ("s4", 1, "MS Teams installation", "two"), ("s5", 1, "Sophos", "two"), ("s6", 1, "Disk Encryption", "two"),
    ("s7", 1, "Global Protect", "two"), ("s8", 1, "Adobe Reader", "two"), ("s9", 1, "SAP installation", "two"),
    ("s10", 1, "SAP FTP File", "two"), ("s11", 1, "DMS Folder", "two"), ("s12", 1, "SAM Agent", "two"),
    ("s13", 1, "Patch Manager", "two"), ("s14", 1, "Cloud Protect", "two"), ("s15", 1, "Pea Zip", "two"),
    ("s16", 1, "Browser (Chrome", "two"), ("s17", 1, "Teamviewer Host", "two"), ("s18", 1, "Cloud Strike", "two"),
    ("s19", 1, "Z SCALER", "two"), ("s20", 1, "AutoCAD", "two"), ("s21", 1, "Solid Edge", "two"), ("s22", 1, "COREL", "two"),
    ("s23", 1, "Adobe Software", "two"), ("s24", 1, "Eplan", "two"), ("s25", 1, "WVD", "two"), ("s26", 1, "DLP", "two"),
    ("s27", 1, "Other Software (Mention", "two"),
    ("b1", 1, "User Profile Data", "two"), ("b2", 1, "Internet favourites", "two"), ("b3", 1, "E-mail local address", "two"),
    ("b4", 1, "Standard Email Signature", "two"), ("b5", 2, "Printers/Scanner Details", "two"),
    ("b6", 2, "SAP Login (SAPLOGIN.ini)", "two"), ("b7", 2, "File server Mapping Details", "two"),
]
COL2, COL3, TABLE_RIGHT = 234, 409, 567
SIGNOFF = ["1) Can log in", "2) Has located where", "3) Has found Internet", "4) Has found one drive", "5) Check printer",
           "6) Can access old", "7) Has located sent", "8) Check MS Teams", "9) Can access all", "10) Has all requested",
           "11) Able to connect", "12) Can be able", "13) Standard Email"]
PURPOSE_BOXES = {"New Asset": (250.2, 181.7), "Replacement Asset": (366.0, 181.7), "Temporary Asset": (477.8, 181.7)}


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
    w = fitz.get_text_length(text, fontname=font, fontsize=size)
    if w > avail:
        size = max(6, size * avail / w)
    page.insert_text((x, y), text, fontsize=size, fontname=font, color=(0, 0, 0))


def fill_checklist(d):
    doc = fitz.open(CHECKLIST_TEMPLATE)
    pages = list(doc)
    keep = {}
    # hide the sample text typed into the original (old date, Outlook E3, O365 Office, engineer name)
    for pn, p in enumerate(pages):
        for s in _spans(p):
            t = s["text"].strip()
            if (pn == 0 and t.startswith("Date:")) or (pn == 1 and t in ("Outlook E3", "O365 Office")) or (pn == 2 and "Ashok" in t):
                x0, y0, x1, y1 = s["bbox"]
                p.draw_rect(fitz.Rect(x0 - 1, y0, x1 + 1, y1 + 0.5), color=None, fill=(1, 1, 1))
                keep[(pn, t[:4])] = s
    p1, p2, p3 = pages
    s = keep.get((0, "Date"))
    if s:
        p1.insert_text((s["bbox"][0], s["origin"][1]), "Date: " + str(d.get("date", "")), fontsize=11.5, fontname=FONT)

    sp1 = _spans(p1)
    r = _find(p1, "Workstation): -")                                   # asset type
    if r:
        y, _ = _baseline(sp1, r)
        _write(p1, r.x1 + 6, y, d.get("atype"), 140)
    box = PURPOSE_BOXES.get(d.get("purpose"))                          # purpose tick
    if box:
        x, y = box
        p1.draw_polyline([(x + 1.6, y + 4.6), (x + 4.2, y + 8.0), (x + 11.2, y - 3.4)], color=(0, 0, 0), width=1.3)
    r = _find(p1, "duration date: -")
    if r and d.get("purpose") == "Temporary Asset":
        y, _ = _baseline(sp1, r)
        _write(p1, r.x1 + 6, y, d.get("dur"), 200)

    # table cells
    cells = d.get("cells", {})
    lines = {pn: _hlines(p) for pn, p in enumerate(pages)}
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
        if top < 90:                                                       # first row after the page header has no top line
            top = 101
        base = (top + min(below)) / 2 + 3.4
        v = cells[key]
        if kind == "one":
            _put(page, COL2 + 5, base, v, TABLE_RIGHT - COL2 - 10)
        else:
            old, new = v if isinstance(v, list) else ("-", v)
            _put(page, COL2 + 5, base, old, COL3 - COL2 - 10)
            _put(page, COL3 + 5, base, new, TABLE_RIGHT - COL3 - 10)

    # page 3: engineer, call id, sign-off answers, username and feedback
    sp3 = _spans(p3)
    s = keep.get((2, "Asho"))
    if s:
        p3.insert_text((s["bbox"][0] + 1, s["origin"][1]), str(d.get("engineer", "")), fontsize=11, fontname="hebo")
    r = _find(p3, "IT Helpdesk Call ID:")
    if r:
        y, _ = _baseline(sp3, r)
        _write(p3, r.x1 + 5, y, d.get("callid"), 250)
    for i, label in enumerate(SIGNOFF if d.get("signoff") else []):      # User Sign Off is filled by hand, so only written if sent
        r = _find(p3, label)
        if not r:
            continue
        y, _ = _baseline(sp3, r)
        x = 380
        if i == 9:                                                       # question 10 has its blank at the end of the line
            e = _find(p3, "functioning properly:")
            x = (e.x1 + 5) if e else 468
        _write(p3, x, y, (d.get("signoff") or [])[i] if i < len(d.get("signoff") or []) else "-", 120)
    r = _find(p3, "Username & Sign:")
    if r and d.get("username"):
        y, _ = _baseline(sp3, r)
        _write(p3, r.x1 + 6, y, d.get("username"), 230)
    r = _find(p3, "Feedback: -")
    if r and d.get("feedback"):
        y, _ = _baseline(sp3, r)
        _write(p3, r.x1 + 6, y, d.get("feedback"), 440)

    out = doc.tobytes(garbage=3, deflate=True)
    doc.close()
    return out


@app.post("/api/generate-checklist")
def generate_checklist():
    body = request.get_json(force=True, silent=True) or {}
    data = body.get("data", {})
    folder = (body.get("dir") or "").strip().strip('"')
    if not folder:
        return jsonify(ok=False, error="Please choose a folder first (press Choose Folder)."), 400
    os.makedirs(folder, exist_ok=True)
    pdf = fill_checklist(data)
    words = re.sub(r'[\\/:*?"<>|]', "", str(data.get("name") or data.get("username") or "Employee")).split() or ["Employee"]
    base = "_".join([words[0], words[-1]] if len(words) > 1 else words)          # FirstName_LastName
    path = os.path.join(folder, f"{base}_Checklist.pdf")
    n = 2
    while os.path.exists(path):
        path = os.path.join(folder, f"{base}_Checklist ({n}).pdf")
        n += 1
    with open(path, "wb") as f:
        f.write(pdf)
    return jsonify(ok=True, path=path)


@app.get("/")
def home():
    return redirect("/index.html")


PICKER = (
    "import sys, tkinter as tk\n"
    "from tkinter import filedialog\n"
    "r = tk.Tk(); r.withdraw(); r.attributes('-topmost', True)\n"
    "print(filedialog.askdirectory(title='Choose the folder to save the handover PDF', initialdir=sys.argv[1] if len(sys.argv) > 1 else None) or '')\n"
)


@app.post("/api/pick")
def pick():
    """Opens the normal Windows 'choose folder' window on this PC and returns the chosen path."""
    body = request.get_json(force=True, silent=True) or {}
    start = body.get("dir") or os.path.expanduser("~")          # the folder window opens in your user folder
    start = start if os.path.isdir(start) else os.path.dirname(start) if os.path.isdir(os.path.dirname(start)) else BASE
    out = subprocess.run([sys.executable, "-c", PICKER, start], capture_output=True, text=True, timeout=600)
    if out.returncode != 0:
        return jsonify(ok=False, error=(out.stderr.strip().splitlines() or ["Folder window could not open"])[-1])
    path = out.stdout.strip()
    return jsonify(ok=bool(path), path=os.path.normpath(path) if path else "")


@app.post("/api/generate")
def generate():
    body = request.get_json(force=True, silent=True) or {}
    data = body.get("data", {})
    folder = (body.get("dir") or "").strip().strip('"')
    if not folder:
        return jsonify(ok=False, error="Please choose a folder first (press Choose Folder)."), 400
    try:
        os.makedirs(folder, exist_ok=True)
        pdf = fill_pdf(data)
        base = re.sub(r'[\\/:*?"<>|]', "", str(data.get("name", "Employee")).strip()) or "Employee"
        path = os.path.join(folder, f"{base}_handover form.pdf")
        n = 2
        while os.path.exists(path):                      # never overwrite an earlier form
            path = os.path.join(folder, f"{base}_handover form ({n}).pdf")
            n += 1
        with open(path, "wb") as f:
            f.write(pdf)
        return jsonify(ok=True, path=path)
    except Exception as e:
        return jsonify(ok=False, error=str(e)), 500


if __name__ == "__main__":
    threading.Timer(1.2, lambda: webbrowser.open(f"http://localhost:{PORT}/index.html")).start()
    app.run(host="127.0.0.1", port=PORT)
