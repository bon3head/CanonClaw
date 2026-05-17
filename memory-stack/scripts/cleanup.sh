#!/usr/bin/env bash
# Purge all test collections and flush Redis cache.
# Run manually; safe to execute against local-only services.
set -euo pipefail

QDRANT="http://localhost:6333"
REDIS="redis://localhost:6379"

echo "==> Flushing Redis..."
redis-cli -u "$REDIS" FLUSHDB

echo "==> Listing Qdrant collections..."
collections=$(curl -sf "$QDRANT/collections" | python3 -c "
import sys, json
data = json.load(sys.stdin)
cols = [c['name'] for c in data['result']['collections'] if c['name'].startswith('test_')]
print('\n'.join(cols))
")

if [[ -z "$collections" ]]; then
    echo "No test collections found."
else
    while IFS= read -r col; do
        echo "==> Deleting collection: $col"
        curl -sf -X DELETE "$QDRANT/collections/$col" > /dev/null
    done <<< "$collections"
fi

echo "Done."
