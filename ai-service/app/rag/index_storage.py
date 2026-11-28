import shutil

from app.rag.vector_store import STORAGE_DIR


def delete_document_storage(document_id: str) -> bool:
    """Delete the saved FAISS index for a document."""

    index_path = STORAGE_DIR / document_id

    if not index_path.exists():
        return False

    shutil.rmtree(index_path)

    return True