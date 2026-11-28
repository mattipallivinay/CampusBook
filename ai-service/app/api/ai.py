import logging
import os
import tempfile
from pathlib import Path
from secrets import compare_digest
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field
from pypdf.errors import PdfReadError

from app.rag import state
from app.rag.index_storage import delete_document_storage
from app.rag.ingestion import ingest_pdf
from app.rag.qa_service import answer_course_question, answer_question

logger = logging.getLogger(__name__)
MAX_PDF_BYTES = 10 * 1024 * 1024


def require_service_key(x_ai_service_key: Annotated[str | None, Header()] = None):
    expected = os.getenv("AI_SERVICE_KEY")
    if not expected or not x_ai_service_key or not compare_digest(
        expected.encode(), x_ai_service_key.encode()
    ):
        raise HTTPException(status_code=401, detail="Unauthorized")


router = APIRouter(prefix="/api/ai", dependencies=[Depends(require_service_key)])


class QuestionRequest(BaseModel):
    question: str
    document_id: UUID


@router.post("/upload")
def upload_document(document_id: Annotated[UUID, Form()], file: Annotated[UploadFile, File()]):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    content = file.file.read(MAX_PDF_BYTES + 1)
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF exceeds the upload limit")
    if not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Invalid PDF")

    index_id = str(document_id)
    try:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "upload.pdf"
            path.write_bytes(content)
            result = ingest_pdf(str(path), index_id)
        state.vector_stores[index_id] = result["vector_store"]
    except (PdfReadError, ValueError) as error:
        raise HTTPException(status_code=400, detail="Could not extract text from this PDF") from error
    except Exception as error:
        logger.exception("PDF indexing failed for %s", index_id)
        raise HTTPException(status_code=500, detail="PDF indexing failed") from error

    return {"total_pages": result["total_pages"], "total_chunks": result["total_chunks"]}


@router.delete("/documents/{document_id}", status_code=204)
def delete_document(document_id: UUID):
    index_id = str(document_id)
    delete_document_storage(index_id)
    state.vector_stores.pop(index_id, None)


@router.post("/ask")
def ask_question(request: QuestionRequest):
    vector_store = state.vector_stores.get(str(request.document_id))
    if vector_store is None:
        raise HTTPException(status_code=404, detail="Document not found")

    try:
        return {"success": True, "data": answer_question(vector_store, request.question)}
    except Exception as error:
        logger.exception("Answer generation failed")
        raise HTTPException(status_code=500, detail="Answer generation failed") from error



class CourseDocument(BaseModel):
    id: UUID
    filename: str


class CourseQuestionRequest(BaseModel):
    question: str = Field(min_length=1)
    documents: list[CourseDocument] = Field(min_length=1)


@router.post("/ask-course")
def ask_course_question(request: CourseQuestionRequest):
    indexes = []
    for document in request.documents:
        document_id = str(document.id)
        index = state.vector_stores.get(document_id)
        if index is None:
            raise HTTPException(status_code=503, detail="Course PDF index unavailable")
        indexes.append((document_id, document.filename, index))

    try:
        return {"success": True, "data": answer_course_question(indexes, request.question)}
    except Exception as error:
        logger.exception("Course answer generation failed")
        raise HTTPException(status_code=500, detail="Answer generation failed") from error



class QuizDraftRequest(BaseModel):
    document_id: UUID


@router.post("/quiz-draft")
def quiz_draft(request: QuizDraftRequest):
    from app.rag.quiz_service import generate_quiz_questions

    index = state.vector_stores.get(str(request.document_id))
    if index is None:
        raise HTTPException(status_code=404, detail="Course PDF index not found")
    try:
        return {"questions": generate_quiz_questions(index)}
    except Exception as error:
        logger.exception("Quiz draft generation failed")
        raise HTTPException(status_code=502, detail="Quiz draft generation failed") from error
