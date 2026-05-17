#!/usr/bin/env bash
set -euo pipefail

ROOT="/var/home/justin/PROJECTS/Misc/LinkedInAntonio"
PAPER2CODE="/var/home/justin/PROJECTS/_TOOLS/Paper2Code"
DOC2JSON="$PAPER2CODE/s2orc-doc2json"
MANIFEST="$ROOT/docs/paper2code_papers.tsv"
PDF_DIR="$ROOT/papers/agentic-stack/pdfs"
RAW_DIR="$ROOT/papers/agentic-stack/json_raw"
CLEAN_DIR="$ROOT/papers/agentic-stack/json_clean"
TEMP_DIR="$ROOT/papers/agentic-stack/temp"

mkdir -p "$RAW_DIR" "$CLEAN_DIR" "$TEMP_DIR"

export PYTHONPATH="$DOC2JSON"

while IFS=$'\t' read -r slug title url; do
  if [[ "$slug" == "slug" ]]; then
    continue
  fi

  pdf_path="$PDF_DIR/${slug}.pdf"
  raw_json="$RAW_DIR/${slug}.json"
  clean_json="$CLEAN_DIR/${slug}_cleaned.json"

  echo "processing $slug"
  python "$DOC2JSON/doc2json/grobid2json/process_pdf.py" \
    -i "$pdf_path" \
    -t "$TEMP_DIR" \
    -o "$RAW_DIR"

  python "$PAPER2CODE/codes/0_pdf_process.py" \
    --input_json_path "$raw_json" \
    --output_json_path "$clean_json"
done < "$MANIFEST"

echo "done"
