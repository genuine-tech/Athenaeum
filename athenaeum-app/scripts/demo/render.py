"""Render the demo collection offline. Input is the catalogue JSON on stdin."""
import base64
import io
import json
import sys
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen.canvas import Canvas

INK = "#132C42"
TEAL = "#006D65"
SLATE = "#496177"
PAPER = "#F8FAFC"


def render(item):
    buffer = io.BytesIO()
    landscape = item["type"] == "ppt"
    width, height = (840, 510) if landscape else A4
    page = Canvas(buffer, pagesize=(width, height), invariant=1)
    page.setAuthor("Athenaeum demo collection")
    page.setTitle(item["title"])

    def box(x, y, w, h, color):
        page.setFillColor(HexColor(color))
        page.rect(x, height - y - h, w, h, stroke=0, fill=1)

    def label(x, y, text, size=10, color=INK, font="Helvetica"):
        page.setFillColor(HexColor(color))
        page.setFont(font, size)
        page.drawString(x, height - y, text)

    def paragraph(x, y, text, available, size, leading, font="Helvetica", color=INK):
        for line in simpleSplit(text, font, size, available):
            label(x, y, line, size, color, font)
            y += leading
        return y

    for index, sections in enumerate(item["pages"]):
        box(0, 0, width, height, PAPER)
        box(0, 0, width, 7, TEAL)
        label(40, 40, "ATHENAEUM    /    DEMO COLLECTION", 10, TEAL, "Helvetica-Bold")
        label(width - 154, 40, item["code"] + "   /   " + item["year"], 10, SLATE)
        box(40, 55, width - 80, 1, "#C9D9E2")
        heading = item["type"].replace("_", " ").upper()
        if item["type"] == "question_paper":
            heading = "PRACTICE PAPER    /    30 MINUTES" if not index else "ANSWER KEY"
        elif landscape:
            heading = "LECTURE SLIDES    /    " + ("EXERCISE" if index else "CONCEPT")
        label(40, 82, heading, 10, SLATE, "Helvetica-Bold")
        y = paragraph(40, 116, item["title"], width - 80, 24, 28, "Helvetica-Bold") + 25
        for n, (name, body) in enumerate(sections, 1):
            box(40, y - 14, 23, 20, "#D5EDE9")
            label(45, y, f"{n:02}", 11, TEAL, "Helvetica-Bold")
            y = paragraph(75, y, name, width - 115, 13, 17, "Helvetica-Bold", TEAL)
            y = paragraph(75, y + 4, body, width - 119, 14 if landscape else 12,
                          20 if landscape else 17) + (17 if landscape else 24)
        if y - 24 > height - 62:
            raise ValueError("Page overflow in " + item["key"])
        box(40, height - 53, width - 80, 1, "#C9D9E2")
        label(40, height - 31, "Original practice material   /   For demonstration only", 10, SLATE)
        label(width - 85, height - 31, f"{index + 1:02}  /  {len(item['pages']):02}", 10, TEAL, "Helvetica-Bold")
        page.showPage()
    page.save()
    return base64.b64encode(buffer.getvalue()).decode("ascii")


if __name__ == "__main__":
    json.dump({item["key"]: render(item) for item in json.load(sys.stdin)}, sys.stdout)
