from contextlib import ExitStack, contextmanager
from io import BytesIO
from pathlib import Path
import shutil
import subprocess
from threading import Lock
from time import monotonic

import pypdfium2
from pypdf import PdfReader


# PDFium calls must be serialized even when requests operate on separate PDFs.
pdfium_lock = Lock()


@contextmanager
def open_rendered_pdf(path: Path):
    with pdfium_lock:
        pdf = pypdfium2.PdfDocument(str(path))
    try:
        yield pdf
    finally:
        with pdfium_lock:
            pdf.close()


def extract_text_from_pdf(file_path: str) -> list[dict]:
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(f"PDF file not found: {file_path}")
    if path.suffix.lower() != ".pdf":
        raise ValueError("Only PDF files are supported.")

    reader = PdfReader(str(path))
    if len(reader.pages) > 200:
        raise ValueError("PDF files must have at most 200 pages.")

    tesseract = shutil.which("tesseract")
    extracted_pages = []
    with ExitStack() as stack:
        rendered_pdf = None
        deadline = None
        for index, page in enumerate(reader.pages):
            text = (page.extract_text() or "").strip()
            if not text and tesseract:
                if rendered_pdf is None:
                    rendered_pdf = stack.enter_context(open_rendered_pdf(path))
                    deadline = monotonic() + 45
                text = recognize_page(rendered_pdf, index, tesseract, deadline)
            if text:
                extracted_pages.append({"page_number": index + 1, "text": text})

    if not extracted_pages:
        if not tesseract:
            raise ValueError("No embedded text found. Install Tesseract to index scanned PDFs.")
        raise ValueError("No readable text found in this PDF.")

    return extracted_pages


def recognize_page(pdf, index: int, tesseract: str, deadline: float) -> str:
    if monotonic() >= deadline:
        raise ValueError("PDF OCR timed out. Try splitting the scan into smaller PDFs.")

    # Bound rendering memory even if a PDF declares an unusually large page.
    with pdfium_lock, ExitStack() as stack:
        page = pdf[index]
        stack.callback(page.close)
        bitmap = page.render(scale=min(2, 2400 / max(page.get_size())))
        stack.callback(bitmap.close)
        with BytesIO() as buffer:
            bitmap.to_pil().save(buffer, format="PNG")
            image = buffer.getvalue()

    remaining = deadline - monotonic()
    if remaining <= 0:
        raise ValueError("PDF OCR timed out. Try splitting the scan into smaller PDFs.")
    try:
        result = subprocess.run(
            [tesseract, "stdin", "stdout", "-l", "eng"],
            input=image,
            capture_output=True,
            check=True,
            timeout=remaining,
        )
    except subprocess.TimeoutExpired as error:
        raise ValueError("PDF OCR timed out. Try splitting the scan into smaller PDFs.") from error
    return result.stdout.decode("utf-8").strip()
