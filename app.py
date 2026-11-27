
"""ACG Handover Tool
Generates Handover and Checklist PDFs and sends them directly to the browser.
No PDFs are stored on the server.
Run locally: python app.py
"""

import os
import re
import threading
import webbrowser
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

PORT = 5000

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


# ---------------------------------------------------------
# COMMON PDF FUNCTIONS
# ---------------------------------------------------------

def _spans(page):
    return [
        span
        for block in page.get_text("dict")["blocks"]
        for line in block.get("lines", [])
        for span in line["spans"]
    ]


def _find(page, label):
    hits = sorted(
        page.search_for(label),
        key=lambda rect: (round(rect.y0), rect.x0)
    )
    return hits[0] if hits else None


def _baseline(spans, rect):
    for span in spans:
        bbox = span["bbox"]

        if (
            bbox[0] - 1 <= rect.x0 <= bbox[2]
            and bbox[1] - 2 <= rect.y0 <= bbox[3]
        ):
            return span["origin"][1], bbox[2]

    return rect.y1 - 2.8, rect.x1


def _write(page, x, y, text, avail):
    text = str(text if text not in (None, "") else "-")

    size = SIZE
    width = fitz.get_text_length(
        text,
        fontname=FONT,
        fontsize=size
    )

    if width > avail and width > 0:
        size = max(6.5, size * avail / width)

    page.insert_text(
        (x, y - 1.2),
        text,
        fontsize=size,
        fontname=FONT,
        color=(0, 0, 0)
    )


def _put(page, x, y, text, avail, size=10, font=FONT):
    text = str(text if text not in (None, "") else "-")

    width = fitz.get_text_length(
        text,
        fontname=font,
        fontsize=size
    )

    if width > avail and width > 0:
        size = max(6, size * avail / width)

    page.insert_text(
        (x, y),
        text,
        fontsize=size,
        fontname=font,
        color=(0, 0, 0)
    )


def _pdf_response(pdf_bytes, filename):
    """Return PDF bytes as a browser download."""

    return send_file(
        BytesIO(pdf_bytes),
        mimetype="application/pdf",
        as_attachment=True,
        download_name=filename
    )


def _safe_filename(value, default="Employee"):
    """Remove characters that are invalid in filenames."""

    name = re.sub(
        r'[\\/:*?"<>|]',
        "",
        str(value or "").strip()
    )

    name = re.sub(r"\s+", "_", name)

    return name or default


# ---------------------------------------------------------
# HANDOVER PDF GENERATION
# ---------------------------------------------------------

def fill_pdf(data):

    if not os.path.isfile(TEMPLATE):
        raise FileNotFoundError(
            "Handover Form.pdf was not found."
        )

    doc = fitz.open(TEMPLATE)

    try:
        p1, p2 = doc[0], doc[1]
        spans1 = _spans(p1)

        # 1. Hide sample text from the original PDF.
        for span in spans1:

            if span["font"] == "Arial" and span["text"].strip():

                x0, _, x1, _ = span["bbox"]
                oy = span["origin"][1]
                size = span["size"]

                p1.draw_rect(
                    fitz.Rect(
                        x0 - 1,
                        oy - size * 0.95,
                        x1 + 1,
                        oy + 0.6
                    ),
                    color=None,
                    fill=(1, 1, 1)
                )

                near = sorted(
                    (
                        item for item in spans1
                        if item["font"].startswith("Calibri")
                        and abs(item["origin"][1] - oy) < 9
                    ),
                    key=lambda item: abs(item["origin"][1] - oy)
                )

                by = near[0]["origin"][1] if near else oy

                p1.draw_line(
                    (x0 - 1, by + 1.7),
                    (x1 + 1, by + 1.7),
                    color=(0, 0, 0),
                    width=0.6
                )

        # 2. Purpose tick boxes.
        p1.draw_rect(
            fitz.Rect(263.0, 138.0, 277.5, 152.2),
            color=None,
            fill=(1, 1, 1)
        )

        blue = (0.451, 0.612, 0.765)

        boxes = {
            "New Asset": fitz.Rect(
                263.2, 142.7, 273.8, 151.7
            ),
            "Temporary Asset": fitz.Rect(
                374.0, 142.7, 384.5, 151.7
            )
        }

        p1.draw_rect(
            boxes["New Asset"],
            color=blue,
            width=1
        )

        box = boxes.get(
            data.get("purpose"),
            boxes["New Asset"]
        )

        p1.draw_polyline(
            [
                (box.x0 + 1.6, box.y0 + 4.6),
                (box.x0 + 4.2, box.y0 + 8.0),
                (box.x0 + 11.2, box.y0 - 3.4)
            ],
            color=(0, 0, 0),
            width=1.3
        )

        # 3. Fill form fields.
        for row in ROWS:

            items = []

            for label, key in row:

                rect = _find(p1, label)

                if rect:
                    items.append((rect, key))

            items.sort(key=lambda item: item[0].x0)

            for index, (rect, key) in enumerate(items):

                y, _ = _baseline(spans1, rect)

                x = rect.x1 + 4

                end = (
                    items[index + 1][0].x0 - 8
                    if index + 1 < len(items)
                    else RIGHT
                )

                _write(
                    p1,
                    x,
                    y,
                    data.get(key),
                    end - x
                )

        # 4. Hostname next to AD Username.
        rect = _find(p1, "AD Username:")

        if rect:

            y, ad_end = _baseline(spans1, rect)

            hx = ad_end + 14

            p1.insert_text(
                (hx, y - 1.2),
                "Hostname:",
                fontsize=SIZE,
                fontname=FONT
            )

            vx = (
                hx
                + fitz.get_text_length(
                    "Hostname:",
                    fontname=FONT,
                    fontsize=SIZE
                )
                + 4
            )

            p1.draw_line(
                (vx, y + 1.5),
                (RIGHT, y + 1.5),
                color=(0, 0, 0),
                width=0.6
            )

            _write(
                p1,
                vx,
                y,
                data.get("host"),
                RIGHT - vx
            )

        # 5. Page 2 serial number.
        rect = _find(p2, "Sr no:")

        if rect:

            y, _ = _baseline(_spans(p2), rect)

            _write(
                p2,
                rect.x1 + 4,
                y,
                data.get("serial"),
                150
            )

        return doc.tobytes(
            garbage=3,
            deflate=True
        )

    finally:
        doc.close()


# ---------------------------------------------------------
# CHECKLIST PDF SETTINGS
# ---------------------------------------------------------

CELLS = [
    ("u_name", 0, "Username", "one"),
    ("u_code", 0, "Employee Code", "one"),
    ("u_ad", 0, "AD User login", "one"),
    ("u_email", 0, "Email ID", "one"),
    ("u_dept", 0, "Department", "one"),
    ("u_desig", 0, "Designation & Grade", "one"),
    ("u_pay", 0, "Payroll Company Name", "one"),
    ("u_loc", 0, "Location", "one"),

    ("a_mm", 0, "Make & Model", "two"),
    ("a_sn", 0, "Serial No.", "two"),
    ("a_proc", 0, "Processor", "two"),
    ("a_ram", 0, "RAM (Size", "two"),
    ("a_hdd", 0, "Hard disk Type", "two"),
    ("a_os", 0, "OS Type", "two"),
    ("a_host", 0, "Hostname", "two"),
    ("a_dom", 0, "Specify Domain", "two"),
    ("a_acc", 0, "Other Hardware Accessories", "two"),

    ("s1", 1, "Email Client", "two"),
    ("s2", 1, "O365 Office/Open Office", "two"),
    ("s3", 1, "One Drive installation", "two"),
    ("s4", 1, "MS Teams installation", "two"),
    ("s5", 1, "Sophos", "two"),
    ("s6", 1, "Disk Encryption", "two"),
    ("s7", 1, "Global Protect", "two"),
    ("s8", 1, "Adobe Reader", "two"),
    ("s9", 1, "SAP installation", "two"),
    ("s10", 1, "SAP FTP File", "two"),
    ("s11", 1, "DMS Folder", "two"),
    ("s12", 1, "SAM Agent", "two"),
    ("s13", 1, "Patch Manager", "two"),
    ("s14", 1, "Cloud Protect", "two"),
    ("s15", 1, "Pea Zip", "two"),
    ("s16", 1, "Browser (Chrome", "two"),
    ("s17", 1, "Teamviewer Host", "two"),
    ("s18", 1, "Cloud Strike", "two"),
    ("s19", 1, "Z SCALER", "two"),
    ("s20", 1, "AutoCAD", "two"),
    ("s21", 1, "Solid Edge", "two"),
    ("s22", 1, "COREL", "two"),
    ("s23", 1, "Adobe Software", "two"),
    ("s24", 1, "Eplan", "two"),
    ("s25", 1, "WVD", "two"),
    ("s26", 1, "DLP", "two"),
    ("s27", 1, "Other Software (Mention", "two"),

    ("b1", 1, "User Profile Data", "two"),
    ("b2", 1, "Internet favourites", "two"),
    ("b3", 1, "E-mail local address", "two"),
    ("b4", 1, "Standard Email Signature", "two"),
    ("b5", 2, "Printers/Scanner Details", "two"),
    ("b6", 2, "SAP Login (SAPLOGIN.ini)", "two"),
    ("b7", 2, "File server Mapping Details", "two"),
]

COL2 = 234
COL3 = 409
TABLE_RIGHT = 567

SIGNOFF = [
    "1) Can log in",
    "2) Has located where",
    "3) Has found Internet",
    "4) Has found one drive",
    "5) Check printer",
    "6) Can access old",
    "7) Has located sent",
    "8) Check MS Teams",
    "9) Can access all",
    "10) Has all requested",
    "11) Able to connect",
    "12) Can be able",
    "13) Standard Email"
]

PURPOSE_BOXES = {
    "New Asset": (250.2, 181.7),
    "Replacement Asset": (366.0, 181.7),
    "Temporary Asset": (477.8, 181.7)
}


# ---------------------------------------------------------
# CHECKLIST PDF FUNCTIONS
# ---------------------------------------------------------

def _hlines(page):

    ys = set()

    for drawing in page.get_drawings():

        for item in drawing["items"]:

            if (
                item[0] == "l"
                and abs(item[1].y - item[2].y) < 0.6
                and abs(item[1].x - item[2].x) > 20
            ):
                ys.add(round(item[1].y, 1))

            elif (
                item[0] == "re"
                and item[1].height < 1.6
                and item[1].width > 20
            ):
                ys.add(
                    round(
                        item[1].y0 + item[1].height / 2,
                        1
                    )
                )

    return sorted(ys)


def fill_checklist(data):

    if not os.path.isfile(CHECKLIST_TEMPLATE):
        raise FileNotFoundError(
            "Check_List_Form.pdf was not found."
        )

    doc = fitz.open(CHECKLIST_TEMPLATE)

    try:

        pages = list(doc)
        keep = {}

        # Hide sample text from the original checklist.
        for pn, page in enumerate(pages):

            for span in _spans(page):

                text = span["text"].strip()

                if (
                    (pn == 0 and text.startswith("Date:"))
                    or (
                        pn == 1
                        and text in ("Outlook E3", "O365 Office")
                    )
                    or (pn == 2 and "Ashok" in text)
                ):

                    x0, y0, x1, y1 = span["bbox"]

                    page.draw_rect(
                        fitz.Rect(
                            x0 - 1,
                            y0,
                            x1 + 1,
                            y1 + 0.5
                        ),
                        color=None,
                        fill=(1, 1, 1)
                    )

                    keep[(pn, text[:4])] = span

        p1, p2, p3 = pages

        # Date.
        span = keep.get((0, "Date"))

        if span:

            p1.insert_text(
                (
                    span["bbox"][0],
                    span["origin"][1]
                ),
                "Date: " + str(data.get("date", "")),
                fontsize=11.5,
                fontname=FONT
            )

        sp1 = _spans(p1)

        # Asset type.
        rect = _find(p1, "Workstation): -")

        if rect:

            y, _ = _baseline(sp1, rect)

            _write(
                p1,
                rect.x1 + 6,
                y,
                data.get("atype"),
                140
            )

        # Purpose checkbox.
        box = PURPOSE_BOXES.get(data.get("purpose"))

        if box:

            x, y = box

            p1.draw_polyline(
                [
                    (x + 1.6, y + 4.6),
                    (x + 4.2, y + 8.0),
                    (x + 11.2, y - 3.4)
                ],
                color=(0, 0, 0),
                width=1.3
            )

        # Temporary asset duration.
        rect = _find(p1, "duration date: -")

        if rect and data.get("purpose") == "Temporary Asset":

            y, _ = _baseline(sp1, rect)

            _write(
                p1,
                rect.x1 + 6,
                y,
                data.get("dur"),
                200
            )

        # Table cells.
        cells = data.get("cells", {})

        if not isinstance(cells, dict):
            cells = {}

        lines = {
            pn: _hlines(page)
            for pn, page in enumerate(pages)
        }

        for key, pn, label, kind in CELLS:

            page = pages[pn]
            rect = _find(page, label)

            if not rect or key not in cells:
                continue

            cy = (rect.y0 + rect.y1) / 2

            above = [
                y for y in lines[pn]
                if y < cy - 1
            ]

            below = [
                y for y in lines[pn]
                if y > cy + 1
            ]

            if not above or not below:
                continue

            top = max(above)

            if top < 90:
                top = 101

            base = (top + min(below)) / 2 + 3.4

            value = cells[key]

            if kind == "one":

                _put(
                    page,
                    COL2 + 5,
                    base,
                    value,
                    TABLE_RIGHT - COL2 - 10
                )

            else:

                old, new = (
                    value
                    if isinstance(value, list)
                    else ("-", value)
                )

                _put(
                    page,
                    COL2 + 5,
                    base,
                    old,
                    COL3 - COL2 - 10
                )

                _put(
                    page,
                    COL3 + 5,
                    base,
                    new,
                    TABLE_RIGHT - COL3 - 10
                )

        # Page 3: engineer name.
        sp3 = _spans(p3)

        span = keep.get((2, "Asho"))

        if span:

            p3.insert_text(
                (
                    span["bbox"][0] + 1,
                    span["origin"][1]
                ),
                str(data.get("engineer", "")),
                fontsize=11,
                fontname="hebo"
            )

        # IT Helpdesk Call ID.
        rect = _find(p3, "IT Helpdesk Call ID:")

        if rect:

            y, _ = _baseline(sp3, rect)

            _write(
                p3,
                rect.x1 + 5,
                y,
                data.get("callid"),
                250
            )

        # Sign-off answers.
        signoff = data.get("signoff") or []

        for i, label in enumerate(SIGNOFF if signoff else []):

            rect = _find(p3, label)

            if not rect:
                continue

            y, _ = _baseline(sp3, rect)

            x = 380

            if i == 9:

                end = _find(
                    p3,
                    "functioning properly:"
                )

                x = end.x1 + 5 if end else 468

            answer = (
                signoff[i]
                if i < len(signoff)
                else "-"
            )

            _write(
                p3,
                x,
                y,
                answer,
                120
            )

        # Username and signature.
        rect = _find(p3, "Username & Sign:")

        if rect and data.get("username"):

            y, _ = _baseline(sp3, rect)

            _write(
                p3,
                rect.x1 + 6,
                y,
                data.get("username"),
                230
            )

        # Feedback.
        rect = _find(p3, "Feedback: -")

        if rect and data.get("feedback"):

            y, _ = _baseline(sp3, rect)

            _write(
                p3,
                rect.x1 + 6,
                y,
                data.get("feedback"),
                440
            )

        return doc.tobytes(
            garbage=3,
            deflate=True
        )

    finally:
        doc.close()


# ---------------------------------------------------------
# API: GENERATE HANDOVER PDF
# ---------------------------------------------------------

@app.post("/api/generate")
def generate():

    try:

        body = request.get_json(silent=True) or {}
        data = body.get("data", {})

        if not isinstance(data, dict):
            return jsonify(
                ok=False,
                error="Invalid form data."
            ), 400

        pdf = fill_pdf(data)

        employee = _safe_filename(
            data.get("name"),
            "Employee"
        )

        filename = f"{employee}_handover_form.pdf"

        return _pdf_response(pdf, filename)

    except Exception as error:

        app.logger.exception(
            "Handover PDF generation failed"
        )

        return jsonify(
            ok=False,
            error=str(error)
        ), 500


# ---------------------------------------------------------
# API: GENERATE CHECKLIST PDF
# ---------------------------------------------------------

@app.post("/api/generate-checklist")
def generate_checklist():

    try:

        body = request.get_json(silent=True) or {}
        data = body.get("data", {})

        if not isinstance(data, dict):
            return jsonify(
                ok=False,
                error="Invalid checklist data."
            ), 400

        pdf = fill_checklist(data)

        employee = _safe_filename(
            data.get("name") or data.get("username"),
            "Employee"
        )

        filename = f"{employee}_Checklist.pdf"

        return _pdf_response(pdf, filename)

    except Exception as error:

        app.logger.exception(
            "Checklist PDF generation failed"
        )

        return jsonify(
            ok=False,
            error=str(error)
        ), 500


# ---------------------------------------------------------
# HOME PAGE
# ---------------------------------------------------------

@app.get("/")
def home():
    return redirect("/index.html")


# ---------------------------------------------------------
# CORS
# ---------------------------------------------------------

@app.after_request
def cors(response):

    origin = request.headers.get("Origin", "")

    if re.match(
        r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
        origin
    ):

        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"

    return response


# ---------------------------------------------------------
# ERROR HANDLER
# ---------------------------------------------------------

@app.errorhandler(Exception)
def handle_error(error):

    if isinstance(error, HTTPException):
        return error

    app.logger.exception("Application error")

    return jsonify(
        ok=False,
        error=f"{type(error).__name__}: {error}"
    ), 500


# ---------------------------------------------------------
# LOCAL RUN
# ---------------------------------------------------------

if __name__ == "__main__":

    threading.Timer(
        1.2,
        lambda: webbrowser.open(
            f"http://localhost:{PORT}/index.html"
        )
    ).start()

    app.run(
        host="127.0.0.1",
        port=PORT,
        debug=False
    )
