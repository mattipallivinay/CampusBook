"""Run the course tutor benchmark from the ai-service directory."""

import argparse
from functools import partial
import json
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from time import perf_counter


def write_demo_pdf(path, pages):
    from reportlab.lib.utils import simpleSplit
    from reportlab.pdfgen import canvas

    pdf = canvas.Canvas(str(path), invariant=1)
    for content in pages:
        text = pdf.beginText(50, 790)
        for line in simpleSplit(content, "Helvetica", 12, 490):
            text.textLine(line)
        pdf.drawText(text)
        pdf.showPage()
    pdf.save()


def run(manifest_path, live, strategy="dense"):
    from app.document_processing.pdf_loader import extract_text_from_pdf
    from app.document_processing.text_chunker import split_text
    from app.rag.course_retrieval import retrieve_course_passages
    from app.rag.vector_store import create_vector_store

    if live:
        from app.rag.qa_service import generate_answer

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not manifest.get("documents") or not manifest.get("questions"):
        raise ValueError("The manifest needs at least one document and one question.")

    indexes = []
    with TemporaryDirectory() as scratch:
        for document in manifest["documents"]:
            path = manifest_path.parent / document["file"]
            if "demo_pages" in document:
                path = Path(scratch) / Path(document["file"]).name
                write_demo_pdf(path, document["demo_pages"])
            pages = extract_text_from_pdf(str(path))
            indexes.append(
                (document["id"], path.name, create_vector_store(split_text(pages)))
            )

    if strategy == "hybrid":
        from evaluation.hybrid import make_hybrid_retriever

        retrieve = make_hybrid_retriever(indexes)
    else:
        retrieve = partial(retrieve_course_passages, indexes)

    cases = []
    for case in manifest["questions"]:
        expected = {tuple(source) for source in case["sources"]}
        started = perf_counter()
        passages = retrieve(case["question"])
        retrieved = {
            (document_id, chunk.metadata["page_number"])
            for document_id, _, chunk in passages
        }
        elapsed_ms = round((perf_counter() - started) * 1000, 1)
        result = {
            "id": case["id"],
            "question": case["question"],
            "expected_pages": sorted(expected),
            "retrieved_pages": sorted(retrieved),
            "retrieval_ms": elapsed_ms,
            "correct_retrieval_abstention": not expected and not retrieved,
        }
        if live:
            started = perf_counter()
            result["generation"] = generate_answer(case["question"], passages)
            result["generation_ms"] = round((perf_counter() - started) * 1000, 1)
        cases.append(result)

    answerable = [case for case in cases if case["expected_pages"]]
    unanswerable = [case for case in cases if not case["expected_pages"]]
    correct_pages = sum(
        expected in case["retrieved_pages"]
        for case in answerable
        for expected in case["expected_pages"]
    )
    expected_pages = sum(len(case["expected_pages"]) for case in answerable)
    retrieved_pages = sum(len(case["retrieved_pages"]) for case in cases)
    return {
        "mode": "live" if live else "retrieval",
        "strategy": strategy,
        "metrics": {
            "questions": len(cases),
            "answerable": len(answerable),
            "unanswerable": len(unanswerable),
            "source_page_recall": correct_pages / expected_pages if expected_pages else None,
            "reference_page_precision": correct_pages / retrieved_pages if retrieved_pages else None,
            "all_expected_pages_found": sum(
                all(page in case["retrieved_pages"] for page in case["expected_pages"])
                for case in answerable
            ),
            "correct_retrieval_abstentions": sum(
                case["correct_retrieval_abstention"] for case in unanswerable
            ),
            "median_retrieval_ms": median(case["retrieval_ms"] for case in cases),
        },
        "cases": cases,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--live", action="store_true", help="Also call Gemini and record answers for human review")
    parser.add_argument("--strategy", choices=("dense", "hybrid"), default="dense")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    output = json.dumps(run(args.manifest, args.live, args.strategy), indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf-8")
    else:
        print(output)


if __name__ == "__main__":
    main()
