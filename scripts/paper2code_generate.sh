#!/usr/bin/env bash
# Run PaperCoder (Paper2Code) on the "code"-track agentic-stack papers, via the
# local LiteLLM proxy (zero external cost). See papers/agentic-stack/EXTRACTION_MAP.md.
#
#   bash scripts/paper2code_generate.sh                 # all 6 code-track slugs
#   bash scripts/paper2code_generate.sh cat             # one slug (smoke test)
#   GPT_VERSION=Heavy bash scripts/paper2code_generate.sh hippocampus
#
# Requires: LiteLLM up on :4000 (cd stack && docker compose up -d), Paper2Code .venv.
set -euo pipefail

ROOT="/var/home/justin/PROJECTS/Misc/LinkedInAntonio"
PC="/var/home/justin/PROJECTS/_TOOLS/Paper2Code"
PY="$PC/.venv/bin/python"
CLEAN="$ROOT/papers/agentic-stack/json_clean"
OUT="$ROOT/papers/agentic-stack/generated"
LOGDIR="$OUT/_logs"

export OPENAI_BASE_URL="${OPENAI_BASE_URL:-http://localhost:4000/v1}"
export OPENAI_API_KEY="${OPENAI_API_KEY:-sk-local-master-key}"
GPT_VERSION="${GPT_VERSION:-Hydra-gemma3-12b}"   # LiteLLM tier; Hydra gemma3:12b (SUNY New Paltz) = no reasoning tokens, clean content, long context

DEFAULT_SLUGS="hippocampus elephantbroker memory-context cat deptex vextra"
SLUGS=("${@:-$DEFAULT_SLUGS}")

mkdir -p "$OUT" "$LOGDIR"
echo "PaperCoder via $OPENAI_BASE_URL (model: $GPT_VERSION)"

for slug in ${SLUGS[@]}; do
  json="$CLEAN/${slug}_cleaned.json"
  odir="$OUT/$slug"
  rdir="$OUT/${slug}_repo"
  log="$LOGDIR/${slug}.log"
  if [[ ! -f "$json" ]]; then echo "!! missing $json — skipping $slug"; continue; fi
  echo "=== $slug ===  (log: $log)"
  mkdir -p "$odir" "$rdir"
  {
    echo "### $(date -Iseconds) planning"
    "$PY" "$PC/codes/1_planning.py"         --paper_name "$slug" --gpt_version "$GPT_VERSION" --pdf_json_path "$json" --output_dir "$odir"
    echo "### $(date -Iseconds) extract_config"
    "$PY" "$PC/codes/1.1_extract_config.py" --paper_name "$slug" --output_dir "$odir"
    cp -rp "$odir/planning_config.yaml" "$rdir/config.yaml" 2>/dev/null || true
    echo "### $(date -Iseconds) analyzing"
    "$PY" "$PC/codes/2_analyzing.py"        --paper_name "$slug" --gpt_version "$GPT_VERSION" --pdf_json_path "$json" --output_dir "$odir"
    echo "### $(date -Iseconds) coding"
    "$PY" "$PC/codes/3_coding.py"           --paper_name "$slug" --gpt_version "$GPT_VERSION" --pdf_json_path "$json" --output_dir "$odir" --output_repo_dir "$rdir"
    echo "### $(date -Iseconds) done $slug"
  } > "$log" 2>&1 && echo "   ok -> $rdir" || { echo "   FAILED — see $log"; tail -20 "$log"; }
done
echo "done — outputs under $OUT"
