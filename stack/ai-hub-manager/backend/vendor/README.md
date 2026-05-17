# Vendored Code

These modules are **verbatim copies** of pure-Python modules from the
`memory-stack` package. They are vendored — not installed — because
`memory-stack` lists `torch`, `transformers`, `FlagEmbedding`, and
`sentence-transformers` as core dependencies (~1GB), which would break the Hub
Manager's hard 512MB container cap.

## Rules

- **Do not edit vendored files.** Fix bugs upstream in `memory-stack`, then
  re-copy.
- Only pure-Python, dependency-light modules belong here.

## Provenance

| Vendored path | Source |
|---|---|
| `memory_stack/router/slm_classifier.py` | `memory-stack/src/router/slm_classifier.py` |
| `memory_stack/router/slo_optimizer.py`  | `memory-stack/src/router/slo_optimizer.py` |

To re-sync: `cp memory-stack/src/router/<file> backend/vendor/memory_stack/router/<file>`
