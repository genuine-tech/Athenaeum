"""Write one synthetic academic file to stdout. No local or institutional data."""
import sys
from io import BytesIO


def fixture(kind):
    output = BytesIO()
    title = "Database systems - transaction isolation"
    lines = [
        "A transaction groups related database operations into a single unit of work.",
        "Atomicity means that either all changes commit or none do.",
        "A dirty read occurs when a transaction reads another transaction's uncommitted write.",
        "Read committed isolation prevents dirty reads but allows non-repeatable reads.",
        "Example: two SELECT statements may see different values after a concurrent commit.",
        "Serializable execution must be equivalent to some serial order of transactions.",
        "Practice: explain why retrying a serialization failure can preserve consistency.",
        "Synthetic release test material. No official course credit.",
    ]
    if kind == "docx":
        from docx import Document
        document = Document()
        document.add_heading(title, 0)
        for line in lines:
            document.add_paragraph(line)
        document.save(output)
    elif kind == "pptx":
        from pptx import Presentation
        slides = Presentation()
        for index in (0, 4):
            slide = slides.slides.add_slide(slides.slide_layouts[1])
            slide.shapes.title.text = title
            slide.placeholders[1].text = "\n".join(lines[index:index + 4])
        slides.save(output)
    elif kind in ("png", "jpeg"):
        from PIL import Image, ImageDraw, ImageFont
        image = Image.new("RGB", (1600, 820), "white")
        draw = ImageDraw.Draw(image)
        font = ImageFont.load_default(size=29)
        for index, line in enumerate([title, *lines]):
            draw.text((55, 45 + index * 80), line, fill="black", font=font)
        image.save(output, format=kind, quality=95)
    else:
        raise ValueError("Unsupported test format")
    return output.getvalue()


if __name__ == "__main__":
    sys.stdout.buffer.write(fixture(sys.argv[1]))
