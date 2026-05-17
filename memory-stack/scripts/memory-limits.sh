#!/usr/bin/env bash
# Report current memory usage for Qdrant and Redis containers.
set -euo pipefail

QDRANT="http://localhost:6333"
REDIS_CLI="redis-cli -u redis://localhost:6379"

echo "=== Redis memory ==="
$REDIS_CLI INFO memory | grep -E 'used_memory_human|maxmemory_human|maxmemory_policy'

echo ""
echo "=== Qdrant telemetry ==="
curl -sf "$QDRANT/telemetry" | python3 -c "
import sys, json
d = json.load(sys.stdin)
mem = d.get('result', {}).get('memory', {})
for k, v in mem.items():
    print(f'  {k}: {v}')
" 2>/dev/null || echo "  (telemetry endpoint not available)"

echo ""
echo "=== Docker container stats (snapshot) ==="
docker stats --no-stream --format "table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}" \
    memory-qdrant memory-redis 2>/dev/null || true
