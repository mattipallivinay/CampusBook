# 🎓 CampusBook

### Your Campus. Your Knowledge. One Platform.

<p align="center">
  A full-stack campus learning platform that brings academic resources, course management, student collaboration, a book marketplace, and AI-powered learning assistance together in one place.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-Enabled-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Python-AI_Service-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Express.js-API-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/FastAPI-AI_Service-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" />
</p>

---

## 📌 Overview

**CampusBook** is a full-stack academic platform designed to simplify campus life by connecting students, faculty, and administrators through a unified digital environment.

The platform combines academic resource sharing, course enrollment, faculty uploads, a student marketplace, and an AI-powered study assistant. Its AI service uses Retrieval-Augmented Generation (RAG) to help students understand uploaded academic documents and obtain context-aware answers.

Built with a modular architecture, CampusBook separates the frontend, backend API, AI service, and database into independent components.

## ✨ Key Features

### 🤖 AI-Powered Study Assistant
- Ask questions about uploaded academic documents.
- PDF document processing and text extraction.
- Semantic search using Sentence Transformers.
- Vector similarity search with FAISS.
- Context-aware responses powered by Google Gemini.
- Document-based question answering.

### 📚 Academic Resource Management
- Browse academic resources.
- Search and filter learning materials.
- Access course-related resources.
- Faculty resource upload functionality.
- Cloud-based file storage using Cloudinary.

### 🎓 Course Management
- Browse available courses.
- Course enrollment for students.
- View enrolled courses.
- Faculty and administrator course management.

### 🛒 Campus Marketplace
- Browse available academic books.
- Create book listings.
- Manage personal listings.
- Track listing availability and status.

### 📊 Role-Based Dashboard
- Student dashboard with academic statistics.
- Faculty dashboard with resource and marketplace statistics.
- Administrator dashboard with platform statistics.
- Role-based access control.

### 👤 User Management
- User authentication using JWT.
- Student, Faculty, and Admin roles.
- Profile information.
- Account settings and logout.

## 🏗️ System Architecture

CampusBook follows a modular full-stack architecture.

```text
                 ┌──────────────────────┐
                 │      FRONTEND        │
                 │   React + TypeScript │
                 │     Vite + Tailwind  │
                 └──────────┬───────────┘
                            │
                            ▼
                 ┌──────────────────────┐
                 │     BACKEND API      │
                 │   Node.js + Express  │
                 │   JWT Authentication│
                 └───────┬───────┬──────┘
                         │       │
              ┌──────────┘       └──────────┐
              ▼                             ▼
    ┌──────────────────┐          ┌──────────────────┐
    │    PostgreSQL    │          │    AI SERVICE    │
    │      Prisma      │          │ Python + FastAPI │
    │                  │          │                  │
    │ Users            │          │ PDF Processing   │
    │ Courses          │          │ Embeddings       │
    │ Enrollments      │          │ FAISS Vector DB  │
    │ Resources        │          │ Gemini LLM       │
    │ Marketplace      │          │ RAG Pipeline     │
    │ Conversations    │          │                  │
    └──────────────────┘          └──────────────────┘
                                            │
                                            ▼
                                  ┌──────────────────┐
                                  │  Google Gemini   │
                                  │  AI Integration  │
                                  └──────────────────┘

                 ┌──────────────────────┐
                 │      Cloudinary      │
                 │    File Storage      │
                 └──────────────────────┘
```

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Routing | React Router |
| HTTP Client | Axios |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JSON Web Tokens (JWT) |
| AI Framework | Python, FastAPI |
| Language Model | Google Gemini 2.5 Flash |
| Embeddings | Sentence Transformers |
| Vector Database | FAISS |
| Document Processing | PDF processing and text chunking |
| File Storage | Cloudinary |
| Version Control | Git and GitHub |

## 📂 Project Structure

```text
CampusBook/
│
├── ai-service/
│   ├── app/
│   │   ├── api/
│   │   ├── document_processing/
│   │   ├── embeddings/
│   │   ├── rag/
│   │   ├── agents/
│   │   ├── llm.py
│   │   └── main.py
│   ├── requirements.txt
│   └── tests/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── server.ts
│   └── package.json
│
├── database/
│   └── prisma/
│       ├── migrations/
│       └── schema.prisma
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── package.json
│
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

## ⚙️ Installation and Setup

### Prerequisites

Install Node.js 24, npm, Python 3.12, PostgreSQL and Git. Create a local
PostgreSQL database named `campusbook` and have Cloudinary and Gemini credentials
available.

```bash
git clone https://github.com/mattipallivinay/CampusBook.git
cd CampusBook
```

In each service directory, copy `.env.example` to `.env` (use `cp` on Linux
or macOS and `Copy-Item` in PowerShell). Fill in the local PostgreSQL URL,
JWT secret and Cloudinary credentials in `backend/.env`, and set
`GOOGLE_API_KEY` in `ai-service/.env`. Set the same randomly generated
`AI_SERVICE_KEY` in both server environments.

### Start the backend

From the repository root, in the first terminal:

```bash
cd backend
npm ci
npm run generate
npx prisma migrate deploy --schema ../database/prisma/schema.prisma
npm run dev
```

### Start the AI service

From the repository root, in a second terminal:

```bash
cd ai-service
python -m venv .venv
```

Activate the virtual environment with `source .venv/bin/activate` on Linux or
macOS or `.\.venv\Scripts\Activate.ps1` in PowerShell. Then run:

```bash
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

The embedding model is downloaded on first use. Keep FastAPI on a private network in
deployments. The browser sends document requests to Express.

### Start the frontend

From the repository root, in a third terminal:

```bash
cd frontend
npm ci
npm run dev
```

| Service | Local URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend health check | http://localhost:5000/api/health |
| AI health check | http://localhost:8000/health |

If using different URLs, set `VITE_BACKEND_API_URL` before starting Vite or
building the frontend, `FRONTEND_URL` in the Express environment to the browser
origin, and `AI_SERVICE_URL` to the private FastAPI origin.

Existing AI uploads predate ownership tracking and must be uploaded again.
Previously saved chats remain readable. Uploading a PDF again starts a new chat.

### Ask a question about course material

Upload a readable PDF through Faculty Resources. Once it shows **Ready for AI**,
an enrolled student can open **My Courses**, choose **View course resources**,
and click **Ask this PDF**. Staff who published the material and admins can
also open the shared PDF in the assistant. Course PDFs share one index.
Answers save page references in chat history, and course references link to
the source PDF. Indexing failures leave the original resource available to
view or download. PDFs uploaded before this feature must be published again
to enable **Ask this PDF**.

### Index scanned PDFs

Install Tesseract OCR with English language data on the machine running
FastAPI and make sure `tesseract --version` works in the service environment.
CampusBook uses embedded text when present and runs OCR on pages with no
embedded text. OCR keeps the original page numbers for citations. A scan
that exceeds the 45-second OCR budget can be split into smaller PDFs.
Without Tesseract, the service can still index embedded text.

### Ask across a course

Use **Ask this course** on the course resources page, or choose the course
in the assistant. CampusBook searches indexed PDFs the account can access
at the time of each question. Answers can draw from multiple PDFs and
saved references identify the source document and page.

### Evaluate the course tutor

From `ai-service`, with its dependencies installed:

```bash
python -m pip install reportlab
python -m evaluation.run evaluation/demo_course.json
```

The demo manifest generates three two-page Embedded Systems PDFs and checks
12 questions, including cross-document questions and plausible questions the
PDFs cannot answer. The benchmark uses the same PDF parser, embeddings,
FAISS indexes and course ranking code as the tutor. It reports expected
source-page recall, reference-page precision, retrieval abstention and
median retrieval time. Retrieval mode does not require a Gemini key.

The tutor searches the full question and explicit subquestions separately, then
merges and deduplicates the passages. On the demo set, this raised expected
source-page recall from 10/12 to 12/12. Both runs returned zero passages on all
three unsupported questions. See the [baseline](ai-service/evaluation/baseline.json)
and [multipart results](ai-service/evaluation/multipart.json).

For your own PDFs, replace the demo manifest's document entries with
`id` and `file` fields, using PDF paths relative to the manifest. Give each
question its expected sources as pairs of document ID and one-based page
number. Use an empty source list when the document set cannot answer it.
ReportLab is only needed for manifests that generate demo PDFs.

Add `--live --output results.json` with `GOOGLE_API_KEY` configured to capture
Gemini answers and generation time. Review those answers against the PDFs
to assess factual correctness and whether Gemini abstains. Retrieval abstention
only measures whether the search returned zero passages.

### Compare course search strategies

From `ai-service`, run the same manifest with `--strategy dense` (the
production strategy) and `--strategy hybrid` (experimental BM25 plus
dense retrieval with reciprocal rank fusion):

```bash
python -m evaluation.run evaluation/technical_terms.json --strategy dense
python -m evaluation.run evaluation/technical_terms.json --strategy hybrid
```

Both strategies found every expected page in the demo and technical-term
sets. Hybrid search added irrelevant pages and produced fewer correct
retrieval abstentions on both sets, so the course tutor continues to use
dense retrieval. See the [measured comparison](ai-service/evaluation/hybrid_comparison.json).

### Publish and take course quizzes

In **Course Quizzes**, faculty and admins can write a multiple-choice draft
or generate one from an indexed course PDF. Verify the correct answers,
explanations and PDF pages, then save and publish the draft. Published quiz
questions are fixed so previous attempts stay comparable.

Students can open **Course quizzes** from **My Courses**, submit answers
and review their score, explanations and available source-page links.
They can take the quiz again after reviewing the material.

## 🔐 Security

CampusBook uses several security-related mechanisms:

- JWT-based authentication.
- Role-based authorization.
- Protected API routes.
- Environment-based configuration.
- Database access through Prisma.
- Cloud-based document storage.

## 📸 Screenshots

Screenshots of the application will be added here.

| Dashboard | AI Study Assistant |
|---|---|
| *Coming soon* | *Coming soon* |

| Course Catalog | Campus Marketplace |
|---|---|
| *Coming soon* | *Coming soon* |

## 🚀 Future Enhancements

Potential improvements planned for CampusBook:

- Real-time notifications.
- Enhanced faculty and student collaboration.
- Advanced analytics and reporting.
- Improved AI-generated study materials.
- Personalized learning recommendations.
- Enhanced marketplace functionality.
- Automated testing and deployment pipelines.

## 👥 Team

**CampusBook** is developed as a final-year undergraduate major project by a team of four members.

## 📄 License

This project is currently developed for academic purposes. A formal open-source license can be added when the project licensing decision is finalized.

---

<p align="center">
  <b>Built with ❤️ for smarter campus learning.</b>
</p>

<p align="center">
  ⭐ If you find CampusBook interesting, consider starring the repository!
</p>