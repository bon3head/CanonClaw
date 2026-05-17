"""Cloud embedding fallback via OpenRouter (OpenAI-compatible API)."""
from openai import OpenAI

OPENROUTER_BASE = "https://openrouter.ai/api/v1"
DEFAULT_MODEL = "nvidia/llama-nemotron-embed-vl-1b-v2:free"


class OpenRouterEmbedder:
    def __init__(self, api_key: str, model: str = DEFAULT_MODEL):
        self._client = OpenAI(api_key=api_key, base_url=OPENROUTER_BASE)
        self._model = model

    def embed(self, text: str) -> list[float]:
        """Return embedding vector for a single text string."""
        resp = self._client.embeddings.create(model=self._model, input=text, encoding_format="float")
        return [float(v) for v in resp.data[0].embedding]

    def embed_batch(self, texts: list[str]) -> list[list[float]]:
        """Return one embedding vector per input text."""
        resp = self._client.embeddings.create(model=self._model, input=texts, encoding_format="float")
        return [[float(v) for v in item.embedding] for item in resp.data]
