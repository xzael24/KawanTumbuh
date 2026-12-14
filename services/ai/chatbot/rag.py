"""Lightweight TF-IDF RAG retriever for KawanTumbuh chatbot knowledge base."""

import json
from pathlib import Path
from typing import Any

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

DATA_PATH = Path(__file__).parent / "data" / "knowledge_base.json"


class KnowledgeRetriever:
    """Retrieves relevant knowledge chunks from knowledge_base.json using TF-IDF."""

    def __init__(self, data_path: Path = DATA_PATH) -> None:
        with open(data_path, "r", encoding="utf-8") as f:
            self.chunks: list[dict[str, Any]] = json.load(f)

        corpus = [
            f"{c['title']} {c['category']} {c['content']}" for c in self.chunks
        ]
        self.vectorizer = TfidfVectorizer(ngram_range=(1, 2))
        self.matrix = self.vectorizer.fit_transform(corpus)

    def search(self, query: str, top_k: int = 3, min_score: float = 0.05) -> list[dict[str, Any]]:
        """Return top_k most relevant knowledge chunks for the given query."""
        if not query.strip():
            return []

        query_vec = self.vectorizer.transform([query])
        scores = cosine_similarity(query_vec, self.matrix).flatten()
        ranked_indices = scores.argsort()[::-1][:top_k]

        results = []
        for idx in ranked_indices:
            score = float(scores[idx])
            if score >= min_score:
                chunk = dict(self.chunks[idx])
                chunk["score"] = round(score, 4)
                results.append(chunk)
        return results
