"""Router demo entrypoint.

Usage:
    uv run python -m src.router.demo "what is 2+2"
    uv run python -m src.router.demo --slo-accuracy good --slo-latency 2000 "explain recursion"

Shows SLMRouter classification + SLOOptimizer tier selection for a given prompt.
"""
from __future__ import annotations

import argparse
import sys


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Demonstrate routing decisions")
    parser.add_argument("prompt", nargs="?", default="What is the capital of France?")
    parser.add_argument("--slo-accuracy", default="fair",
                        choices=["best", "good", "fair", "basic"])
    parser.add_argument("--slo-latency", type=float, default=5000,
                        help="Latency budget in ms")
    parser.add_argument("--slo-cost", type=float, default=9.0,
                        help="Cost budget in USD")
    parser.add_argument("--tokens", type=int, default=200,
                        help="Estimated output tokens")
    args = parser.parse_args(argv)

    from src.router.slm_classifier import SLMRouter
    from src.router.slo_optimizer import SLOOptimizer

    # ── SLM classification ───────────────────────────────────────────────────
    router = SLMRouter()
    decision = router.classify(args.prompt)
    print(f"Prompt : {args.prompt!r}")
    print(f"SLM    : mode={decision.mode}  tier={decision.tier}")

    # ── SLO optimization ─────────────────────────────────────────────────────
    try:
        opt = SLOOptimizer.from_yaml()
        slo = {
            "accuracy": args.slo_accuracy,
            "latency_ms": args.slo_latency,
            "cost": args.slo_cost,
        }
        result = opt.select(tokens=args.tokens, slo=slo)
        print(f"SLO    : accuracy={args.slo_accuracy}  latency_ms={args.slo_latency}  cost={args.slo_cost}")
        print(f"Tier   : primary={result.primary_tier}  fallback={result.fallback_chain}")
        if result.relaxed:
            print(f"⚠ Relaxed: {result.notes}")
    except FileNotFoundError:
        print("SLO    : stack/router_profiles.yaml not found — skipping SLO optimisation")

    return 0


if __name__ == "__main__":
    sys.exit(main())
