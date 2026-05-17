"""query_openwebui.py — Sequential probe of all models on the SUNY New Paltz OpenWebUI instance."""
import os, time, httpx
from dotenv import load_dotenv
from openai import OpenAI, APITimeoutError, APIError

load_dotenv()

BASE_URL = os.getenv("OPENWEBUI_BASE_URL", "https://gpt.hydra.newpaltz.edu/api/v1")
TOKEN    = os.environ.get("OPENWEBUI_SESSION_TOKEN") or os.environ["OPENWEBUI_API_KEY"]
PROMPT   = "Write a hello world function in Python"
TIMEOUT  = 180

client = OpenAI(api_key=TOKEN, base_url=BASE_URL, timeout=TIMEOUT)


def fetch_models() -> list[str]:
    resp = httpx.get(f"{BASE_URL}/models", headers={"Authorization": f"Bearer {TOKEN}"}, timeout=15)
    resp.raise_for_status()
    return [m["id"] for m in resp.json().get("data", [])]


def query(model_id: str) -> None:
    print(f"\n{'─'*60}")
    print(f"  Model: {model_id}")
    print(f"{'─'*60}")
    t0 = time.perf_counter()
    try:
        response = client.chat.completions.create(
            model=model_id,
            messages=[{"role": "user", "content": PROMPT}],
            timeout=TIMEOUT,
        )
        elapsed = time.perf_counter() - t0
        if not response or not response.choices:
            print(f"  ✗ Empty response (model may be loading or unsupported)")
            return
        text = response.choices[0].message.content or ""
        print(f"  Latency: {elapsed:.2f}s  |  Finish: {response.choices[0].finish_reason}")
        print(f"\n{text}\n")
    except APITimeoutError:
        print(f"  ✗ Timed out after {TIMEOUT}s")
    except APIError as e:
        print(f"  ✗ API error: {e}")
    except Exception as e:
        print(f"  ✗ {type(e).__name__}: {e}")


def main() -> None:
    print(f"Fetching models from {BASE_URL} ...")
    models = fetch_models()
    print(f"Found {len(models)} model(s):\n  " + "\n  ".join(models))
    print(f"\nPrompt: \"{PROMPT}\"\n")
    for model_id in models:
        query(model_id)
    print(f"\n{'═'*60}")
    print(f"  Done — queried {len(models)} model(s).")


if __name__ == "__main__":
    main()
