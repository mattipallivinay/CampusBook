"""Experimental BM25 and dense retrieval fusion for offline comparison."""

import re
from collections import Counter
from math import log1p
from statistics import mean

from app.rag.course_retrieval import retrieve_course_passages


def tokenize(text):
    return re.findall(r"[a-z]+[a-z0-9]*(?:[-_][a-z0-9]+)*|0x[0-9a-f]+|\d+", text.lower())


def make_hybrid_retriever(indexes):
    passages = {}
    frequencies = {}
    document_frequency = Counter()
    for document_id, filename, index in indexes:
        for store_id in index.index_to_docstore_id.values():
            chunk = index.docstore.search(store_id)
            key = (document_id, chunk.metadata["chunk_id"])
            passages[key] = (document_id, filename, chunk)
            terms = Counter(tokenize(chunk.page_content))
            frequencies[key] = terms
            document_frequency.update(terms.keys())

    lengths = {key: terms.total() for key, terms in frequencies.items()}
    average_length = mean(lengths.values()) or 1

    def retrieve(question):
        terms = set(tokenize(question))
        lexical = {}
        for key, counts in frequencies.items():
            normalization = 1.2 * (0.25 + 0.75 * lengths[key] / average_length)
            score = sum(
                log1p((len(passages) - document_frequency[term] + 0.5)
                      / (document_frequency[term] + 0.5))
                * (2.2 * counts[term]) / (counts[term] + normalization)
                for term in sorted(terms.intersection(counts))
            )
            if score >= 2.4:
                lexical[key] = score

        dense = retrieve_course_passages(indexes, question)
        fused = Counter()
        for rank, (document_id, _, chunk) in enumerate(dense, 1):
            fused[(document_id, chunk.metadata["chunk_id"])] += 1 / (60 + rank)
        for rank, key in enumerate(sorted(lexical, key=lexical.get, reverse=True)[:6], 1):
            fused[key] += 1 / (60 + rank)

        return [passages[key] for key, _ in fused.most_common(6)]

    return retrieve
