
from app.llm import llm
from app.rag.vector_store import search_documents, embeddings
from math import sqrt
from langchain_core.prompts import ChatPromptTemplate


INSUFFICIENT_INFO = (
    "The uploaded study material does not contain enough "
    "information to answer this question."
)


prompt = ChatPromptTemplate.from_template("""
You are CampusBook AI, an expert academic tutor and university
examination answer writer.

Your task is to answer students' questions using ONLY the
provided uploaded study material.

STUDY MATERIAL:
{context}

STUDENT QUESTION:
{question}

ACADEMIC ANSWER INSTRUCTIONS:

1. Understand the question carefully.
2. Identify whether the student requests a 2-mark, 5-mark,
   10-mark, or other examination answer.
3. Adjust the answer length and depth according to the marks.

FOR 2-MARK QUESTIONS:
- Give a precise definition or direct answer.
- Include two important points.
- Keep the answer short and easy to memorize.

FOR 5-MARK QUESTIONS:
- Start with a brief introduction.
- Explain the concept using 4-6 meaningful points.
- Include relevant examples where available.
- Use headings and bullet points.

FOR 10-MARK QUESTIONS:
- Start with a clear introduction and definition.
- Explain the concept in sufficient academic detail.
- Organize the answer using meaningful headings.
- Include 8-12 substantial, well-explained points where
  the supplied material supports them.
- Explain important principles, characteristics,
  operations, applications, advantages, and examples
  when relevant to the question.
- Include step-by-step explanations where appropriate.
- Include a relevant example where available.
- Finish with a meaningful conclusion.
- Provide enough detail for a university examination.
- Do not artificially shorten the answer.

GENERAL RULES:
- Use simple, clear academic English.
- Prefer numbered points and meaningful headings.
- Explain each point rather than listing keywords.
- Do not repeat the same information.
- Do not invent facts or unsupported examples.
- Never introduce information absent from the study material.
- If the material does not sufficiently answer the question,
  clearly explain that limitation.
- Keep the answer relevant to the exact question.

Write the final answer in a clean, examination-ready format.
""")



def answer_question(vector_store, question: str):

    if not question.strip():
        raise ValueError("Question cannot be empty.")

    documents = search_documents(
        vector_store,
        question,
        k=4,
        score_threshold=0.30
    )

    return generate_answer(question, [
        (None, None, document) for document in documents
    ])


def answer_course_question(indexes, question: str):
    query = embeddings.embed_query(question)
    ranked = []
    for document_id, filename, index in indexes:
        for chunk, distance in index.similarity_search_with_score_by_vector(query, k=4):
            # Use the same cutoff as the single-PDF FAISS relevance search.
            if 1 - float(distance) / sqrt(2) >= 0.30:
                ranked.append((float(distance), document_id, filename, chunk))
    ranked.sort(key=lambda hit: hit[0])
    return generate_answer(question, [
        (document_id, filename, chunk)
        for _, document_id, filename, chunk in ranked[:6]
    ])


def generate_answer(question, documents):
    if not documents:
        return {"answer": INSUFFICIENT_INFO, "sources": []}

    context = "\n\n".join(
        f"[{filename + ', ' if filename else ''}Page {document.metadata['page_number']}]\n"
        f"{document.page_content}"
        for _, filename, document in documents
    )
    messages = prompt.format_messages(context=context, question=question)
    response = llm.invoke(messages)

    return {
        "answer": response.content,
        "sources": [
            {
                "page_number": document.metadata["page_number"],
                **({"document_id": document_id} if document_id else {}),
            }
            for document_id, _, document in documents
        ],
    }
