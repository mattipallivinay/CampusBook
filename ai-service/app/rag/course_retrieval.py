from math import sqrt

from app.rag.vector_store import embeddings


def retrieve_course_passages(indexes, question: str):
    query = embeddings.embed_query(question)
    ranked = []
    for document_id, filename, index in indexes:
        for chunk, distance in index.similarity_search_with_score_by_vector(query, k=4):
            # Use the same cutoff as the single-PDF FAISS relevance search.
            if 1 - float(distance) / sqrt(2) >= 0.30:
                ranked.append((float(distance), document_id, filename, chunk))
    ranked.sort(key=lambda hit: hit[0])
    return [
        (document_id, filename, chunk)
        for _, document_id, filename, chunk in ranked[:6]
    ]
