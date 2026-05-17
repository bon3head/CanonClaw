"""Local embedding via LM Studio (OpenAI-compatible server at localhost:1234)."""
from openai import OpenAI

LMSTUDIO_BASE = "http://127.0.0.1:1234/v1"
DEFAULT_MODEL = "text-embedding-mxbai-embed-large-v1"
DENSE_DIM = 1024


class LMStudioEmbedder:
    def __init__(self, base_url: str = LMSTUDIO_BASE, model: str = DEFAULT_MODEL):
        self._client = OpenAI(api_key="lm-studio", base_url=base_url)
        self._model = model

    def embed(self, text: str) -> list[float]:
        resp = self._client.embeddings.create(model=self._model, input=text)
        return [float(v) for v in resp.data[0].embedding]

    def embed_batch(self, texts: list[str]) -> list[list[float]]:
        resp = self._client.embeddings.create(model=self._model, input=texts)
        return [[float(v) for v in item.embedding] for item in resp.data]
