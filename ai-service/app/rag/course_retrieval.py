import re
from math import sqrt

from app.rag.vector_store import embeddings


CLAUSE_BOUNDARY = re.compile(
    r"[,;]?\s+and\s+(?:compare\s+(?:it|that)\s+(?:with|to)\s+)?"
    r"(?=(?:what|why|how|when|where|which|who)\b)",
    re.IGNORECASE,
)


def retrieve_course_passages(indexes, question: str):
    # Search full wording first, then explicit subquestions that can stand alone.
    clauses = CLAUSE_BOUNDARY.split(question, maxsplit=3)
    queries = [question, *clauses] if len(clauses) > 1 else [question]
    ranked = {}
    for query in queries:
        vector = embeddings.embed_query(query)
        for document_id, filename, index in indexes:
            for chunk, distance in index.similarity_search_with_score_by_vector(vector, k=4):
                distance = float(distance)
                # Use the same cutoff as the single-PDF FAISS relevance search.
                if 1 - distance / sqrt(2) < 0.30:
                    continue
                key = (document_id, chunk.metadata["chunk_id"])
                previous = ranked.get(key)
                if previous is None or distance < previous[0]:
                    ranked[key] = (distance, document_id, filename, chunk)

    return [
        (document_id, filename, chunk)
        for _, document_id, filename, chunk in sorted(ranked.values(), key=lambda hit: hit[0])[:6]
    ]
