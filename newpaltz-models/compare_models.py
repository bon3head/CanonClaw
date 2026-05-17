"""compare_models.py — Parallel comparison of all models on the SUNY New Paltz OpenWebUI instance.

Usage:
    python compare_models.py "explain recursion"
"""
import asyncio, httpx, json, os, sys, time
from datetime import datetime
from dotenv import load_dotenv
from openai import AsyncOpenAI, APITimeoutError, APIError
from rich.console import Console
from rich.table import Table
from rich import box

load_dotenv()

BASE_URL = os.getenv("OPENWEBUI_BASE_URL", "https://gpt.hydra.newpaltz.edu/api/v1")
API_KEY  = os.environ.get("OPENWEBUI_SESSION_TOKEN") or os.environ["OPENWEBUI_API_KEY"]
TIMEOUT  = 60

console = Console()


def fetch_models() -> list[str]:
    with httpx.Client(timeout=15) as http:
        resp = http.get(f"{BASE_URL}/models", headers={"Authorization": f"Bearer {API_KEY}"})
        resp.raise_for_status()
    return [m["id"] for m in resp.json().get("data", [])]


async def query_model(client: AsyncOpenAI, model_id: str, prompt: str) -> dict:
    t0 = time.perf_counter()
    result = {"model": model_id, "text": "", "latency": 0.0, "finish_reason": "", "error": None}
    try:
        response = await client.chat.completions.create(
            model=model_id,
            messages=[{"role": "user", "content": prompt}],
            timeout=TIMEOUT,
        )
        result["latency"] = time.perf_counter() - t0
        if not response or not response.choices:
            result["error"] = "null response (model not loaded)"
        else:
            result["text"]          = response.choices[0].message.content or ""
            result["finish_reason"] = response.choices[0].finish_reason or ""
    except APITimeoutError:
        result["latency"] = time.perf_counter() - t0
        result["error"]   = f"timeout after {TIMEOUT}s"
    except APIError as e:
        result["latency"] = time.perf_counter() - t0
        result["error"]   = str(e)
    except Exception as e:
        result["latency"] = time.perf_counter() - t0
        result["error"]   = f"{type(e).__name__}: {e}"
    return result


async def main(prompt: str) -> None:
    console.print(f"\n[bold cyan]Fetching models from[/] {BASE_URL} ...")
    models = fetch_models()
    console.print(f"[bold green]Found {len(models)} model(s):[/] {', '.join(models)}\n")
    console.print(f"[bold]Prompt:[/] {prompt!r}\n")

    client = AsyncOpenAI(api_key=API_KEY, base_url=BASE_URL, timeout=TIMEOUT)

    with console.status(f"[bold yellow]Querying {len(models)} models in parallel...[/]"):
        t_wall  = time.perf_counter()
        results = await asyncio.gather(*[query_model(client, m, prompt) for m in models])
        wall    = time.perf_counter() - t_wall

    await client.close()

    # ── rich table ────────────────────────────────────────────────────────
    table = Table(box=box.ROUNDED, show_lines=True,
                  title=f"[bold]Model Comparison[/] — {len(models)} models in parallel")
    table.add_column("Model",    style="cyan",   no_wrap=True,  min_width=20)
    table.add_column("Response", style="white",  max_width=45)
    table.add_column("Latency",  style="green",  justify="right")
    table.add_column("Finish",   style="yellow", justify="center")
    table.add_column("Status",   justify="center")

    for r in sorted(results, key=lambda x: x["latency"]):
        preview = (r["text"][:200] + "…") if len(r["text"]) > 200 else r["text"]
        table.add_row(
            r["model"],
            preview.replace("\n", " ") if not r["error"] else f"[red]{r['error']}[/red]",
            f"{r['latency']:.2f}s",
            r["finish_reason"] or "—",
            "[green]✓[/green]" if not r["error"] else "[red]✗[/red]",
        )

    console.print(table)
    console.print(f"\n[dim]Wall time (parallel): {wall:.2f}s[/dim]")

    # ── save JSON ─────────────────────────────────────────────────────────
    ts       = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_path = f"results_{ts}.json"
    with open(out_path, "w") as f:
        json.dump({"prompt": prompt, "wall_time": wall, "results": results}, f, indent=2)
    console.print(f"[dim]Full responses → [bold]{out_path}[/bold][/dim]\n")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print('Usage: python compare_models.py "your prompt here"')
        sys.exit(1)
    asyncio.run(main(" ".join(sys.argv[1:])))
