"""FastAPI + RAG Chatbot Service (Sprout) for KawanTumbuh."""

import json
import os
import urllib.request
from collections import defaultdict
from pathlib import Path
from typing import Any

# Load .env automatically if present (no extra dependency needed)
_env_path = Path(__file__).parent / ".env"
if _env_path.exists():
    for _line in _env_path.read_text(encoding="utf-8").splitlines():
        _line = _line.strip()
        if _line and not _line.startswith("#") and "=" in _line:
            _k, _v = _line.split("=", 1)
            os.environ.setdefault(_k.strip(), _v.strip())

from fastapi import FastAPI
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

from rag import KnowledgeRetriever

app = FastAPI(title="KawanTumbuh Chatbot Service (Sprout)", version="1.0.0")
retriever = KnowledgeRetriever()

# In-memory session store: {session_id: [{"role": "user"|"assistant", "content": str}]}
_sessions: dict[str, list[dict[str, str]]] = defaultdict(list)

SYSTEM_PROMPT = (
    "Kamu adalah Sprout, teman belajar yang ramah, empatik, dan suportif di aplikasi KawanTumbuh. "
    "Tugasmu membantu orang tua dan anak memahami Disleksia, Disgrafia, Diskalkulia, serta fitur aplikasi KawanTumbuh.\n\n"
    "Aturan menjawab (WAJIB DIPATUHI):\n"
    "1. Jawab singkat, padat, dan hangat seperti chat WhatsApp (maksimal 3-5 kalimat, jangan panjang seperti artikel).\n"
    "2. DILARANG pakai format Markdown: jangan pakai tanda **, ###, ---, atau tabel |---|. Gunakan teks biasa saja.\n"
    "3. Pahami bahasa santai Indonesia (misalnya 'apasih' berarti 'apa sih', 'gimana' berarti 'bagaimana').\n"
    "4. Jawab hanya berdasarkan referensi pengetahuan yang diberikan; jangan mengarang fitur aplikasi yang tidak ada.\n"
    "5. Ingatkan secara singkat bila relevan bahwa hasil skrining adalah deteksi dini, bukan diagnosis medis resmi."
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


def _generate_with_openai_compatible(
    message: str,
    context_chunks: list[dict[str, Any]],
    history: list[dict[str, str]],
    user_context: dict[str, Any] | None,
) -> tuple[str, str] | None:
    """Generate response using an OpenAI-compatible endpoint with model fallback."""
    api_key = os.getenv("LLM_API_KEY")
    base_url = os.getenv("LLM_BASE_URL", "").rstrip("/")
    if not api_key or not base_url:
        return None

    raw_models = os.getenv("LLM_MODELS") or os.getenv("LLM_MODEL", "gpt-4o-mini")
    models = [m.strip() for m in raw_models.split(",") if m.strip()]

    context_text = "\n\n".join(
        f"[{c['title']} - {c['source']}]\n{c['content']}" for c in context_chunks
    )
    extra = f"\nKonteks skrining user: {user_context}" if user_context else ""
    system_content = (
        f"{SYSTEM_PROMPT}\n\n"
        f"Referensi pengetahuan:\n{context_text or 'Tidak ada referensi spesifik.'}"
        f"{extra}"
    )

    messages = [{"role": "system", "content": system_content}]
    messages.extend(history[-6:])
    messages.append({"role": "user", "content": message})

    for model in models:
        payload = json.dumps({"model": model, "messages": messages}).encode("utf-8")
        req = urllib.request.Request(
            f"{base_url}/chat/completions",
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                content = data["choices"][0]["message"]["content"].strip()
                if content:
                    return content, model
        except Exception:
            continue

    return None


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


@app.get("/", response_class=HTMLResponse)
def chat_gui() -> str:
    return """<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sprout Chatbot Tester — KawanTumbuh</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #f5f0e8; color: #1a1a1a; display: flex; justify-content: center; padding: 24px; }
    .card { width: 100%; max-width: 720px; background: #fff; border-radius: 16px; box-shadow: 0 8px 24px rgba(0,0,0,.08); display: flex; flex-direction: column; height: 85vh; overflow: hidden; }
    .header { background: #5f8f8a; color: #fff; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; }
    .header h2 { margin: 0; font-size: 18px; }
    .header input { padding: 6px 10px; border-radius: 8px; border: none; font-size: 12px; width: 130px; }
    .messages { flex: 1; padding: 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
    .msg { max-width: 80%; padding: 10px 14px; border-radius: 12px; line-height: 1.45; font-size: 14px; white-space: pre-wrap; }
    .user { align-self: flex-end; background: #5f8f8a; color: #fff; }
    .bot { align-self: flex-start; background: #e8f2f1; color: #1a1a1a; }
    .meta { font-size: 11px; color: #666; margin-top: 6px; }
    .quick { padding: 8px 16px; display: flex; gap: 8px; flex-wrap: wrap; border-top: 1px solid #eee; background: #fafafa; }
    .quick button { background: #e8f2f1; border: 1px solid #5f8f8a; color: #2f5753; border-radius: 16px; padding: 5px 12px; font-size: 12px; cursor: pointer; }
    .input-row { display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid #eee; }
    .input-row input { flex: 1; padding: 10px 14px; border: 1px solid #ccc; border-radius: 10px; font-size: 14px; }
    .input-row button { background: #5f8f8a; color: #fff; border: none; border-radius: 10px; padding: 0 18px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h2>🌱 Sprout Chatbot Tester</h2>
      <div>
        <span style="font-size:12px;">Session:</span>
        <input id="sessionId" value="test-session" />
      </div>
    </div>
    <div id="messages" class="messages">
      <div class="msg bot">Halo! Aku Sprout 🌱. Ketik pertanyaan atau pilih tombol cepat di bawah untuk ngetes RAG chatbot.</div>
    </div>
    <div class="quick">
      <button onclick="sendQuick('Apa itu disleksia?')">Apa itu disleksia?</button>
      <button onclick="sendQuick('Gimana cara melatih anak disgrafia?')">Tips disgrafia</button>
      <button onclick="sendQuick('Ciri-ciri diskalkulia pada anak SD')">Ciri diskalkulia</button>
      <button onclick="sendQuick('Cara mulai skrining di KawanTumbuh')">Cara skrining</button>
    </div>
    <div class="input-row">
      <input id="msgInput" placeholder="Ketik pesan..." onkeydown="if(event.key==='Enter') sendMsg()" />
      <button onclick="sendMsg()">Kirim</button>
    </div>
  </div>
  <script>
    const messagesEl = document.getElementById('messages');
    const inputEl = document.getElementById('msgInput');
    function addMsg(text, cls, meta='') {
      const div = document.createElement('div');
      div.className = 'msg ' + cls;
      div.textContent = text;
      if (meta) {
        const m = document.createElement('div');
        m.className = 'meta';
        m.textContent = meta;
        div.appendChild(m);
      }
      messagesEl.appendChild(div);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
    function sendQuick(text) { inputEl.value = text; sendMsg(); }
    async function sendMsg() {
      const text = inputEl.value.trim();
      if (!text) return;
      inputEl.value = '';
      addMsg(text, 'user');
      const sessionId = document.getElementById('sessionId').value || 'default';
      try {
        const res = await fetch('/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: text, session_id: sessionId })
        });
        const data = await res.json();
        const meta = `mode: ${data.mode} | sources: ${(data.sources || []).join(', ') || '-'}`;
        addMsg(data.reply, 'bot', meta);
      } catch (err) {
        addMsg('Error: ' + err.message, 'bot');
      }
    }
  </script>
</body>
</html>"""


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "chatbot", "chunks_loaded": str(len(retriever.chunks))}


@app.delete("/session/{session_id}")
def clear_session(session_id: str) -> dict[str, str]:
    """Hapus session percakapan saat user menutup chatbot."""
    _sessions.pop(session_id, None)
    return {"status": "cleared", "session_id": session_id}


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    context_chunks = retriever.search(req.message, top_k=3)
    history = _sessions[req.session_id]

    openai_result = _generate_with_openai_compatible(
        req.message, context_chunks, history, req.user_context
    )
    if openai_result:
        reply, used_model = openai_result
        mode = f"rag+llm ({used_model})"
    else:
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
