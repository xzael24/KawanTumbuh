"""FastAPI + RAG Chatbot Service (Sprout) for KawanTumbuh."""

import os
from collections import defaultdict
from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel, Field

from rag import KnowledgeRetriever

app = FastAPI(title="KawanTumbuh Chatbot Service (Sprout)", version="1.0.0")
retriever = KnowledgeRetriever()

# In-memory session store: {session_id: [{"role": "user"|"assistant", "content": str}]}
_sessions: dict[str, list[dict[str, str]]] = defaultdict(list)

SYSTEM_PROMPT = (
    "Kamu adalah Sprout, asisten belajar yang ramah, empatik, dan suportif di aplikasi KawanTumbuh. "
    "Tugasmu membantu orang tua dan anak memahami Disleksia, Disgrafia, dan Diskalkulia. "
    "Gunakan bahasa Indonesia yang hangat dan mudah dipahami. "
    "Selalu tekankan bahwa hasil skrining adalah deteksi dini, bukan diagnosis medis resmi, "
    "dan sarankan konsultasi ke dokter tumbuh kembang atau psikolog jika diperlukan."
)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, description="Pesan dari pengguna")
    session_id: str = Field(default="default", description="ID sesi percakapan")
    user_context: dict[str, Any] | None = Field(
        default=None, description="Opsional: konteks hasil skrining terakhir"
    )


class ChatResponse(BaseModel):
    reply: str
    session_id: str
    sources: list[str]
    mode: str


def _generate_with_gemini(
    message: str,
    context_chunks: list[dict[str, Any]],
    history: list[dict[str, str]],
    user_context: dict[str, Any] | None,
) -> str | None:
    """Generate response using Gemini API if GEMINI_API_KEY is configured."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return None

    try:
        import google.generativeai as genai

        genai.configure(api_key=api_key)
        model = genai.GenerativeModel("gemini-2.5-flash")

        context_text = "\n\n".join(
            f"[{c['title']} - {c['source']}]\n{c['content']}" for c in context_chunks
        )
        history_text = "\n".join(
            f"{m['role'].capitalize()}: {m['content']}" for m in history[-6:]
        )
        extra = f"\nKonteks skrining user: {user_context}" if user_context else ""

        prompt = (
            f"{SYSTEM_PROMPT}\n\n"
            f"Referensi pengetahuan:\n{context_text or 'Tidak ada referensi spesifik.'}\n"
            f"{extra}\n\n"
            f"Riwayat percakapan:\n{history_text}\n\n"
            f"User: {message}\nSprout:"
        )
        response = model.generate_content(prompt)
        return response.text.strip()
    except Exception:
        return None


def _generate_fallback(context_chunks: list[dict[str, Any]]) -> str:
    """Return a clean RAG-grounded response when no external LLM API key is set."""
    if not context_chunks:
        return (
            "Wah, pertanyaan bagus! 🌱 Aku masih belajar menjawab topik itu. "
            "Coba tanyakan seputar Disleksia, Disgrafia, Diskalkulia, atau cara mulai skrining di KawanTumbuh ya!"
        )
    top = context_chunks[0]
    return f"{top['content']}\n\n_(Sumber: {top['source']})_"


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "chatbot", "chunks_loaded": str(len(retriever.chunks))}


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    context_chunks = retriever.search(req.message, top_k=3)
    history = _sessions[req.session_id]

    llm_reply = _generate_with_gemini(req.message, context_chunks, history, req.user_context)
    if llm_reply:
        reply = llm_reply
        mode = "rag+gemini"
    else:
        reply = _generate_fallback(context_chunks)
        mode = "rag_fallback"

    history.append({"role": "user", "content": req.message})
    history.append({"role": "assistant", "content": reply})

    sources = list(dict.fromkeys(c["source"] for c in context_chunks))
    return ChatResponse(
        reply=reply,
        session_id=req.session_id,
        sources=sources,
        mode=mode,
    )
