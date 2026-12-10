#!/usr/bin/env bash
set -euo pipefail

URL="${1:-http://backend:5000/api/health}"

RESPONSE=$(curl -fsS --max-time 5 "$URL" 2>/dev/null || true)
if [ -z "$RESPONSE" ]; then
  echo "CRITICAL - Backend /api/health unreachable at $URL"
  exit 2
fi

STATUS=$(echo "$RESPONSE" | jq -r '.status // "unknown"')
DB_CONN=$(echo "$RESPONSE" | jq -r '.database.connected // false')
RSS_MB=$(echo "$RESPONSE" | jq -r '.system.memoryRssMb // 0')

if [ "$STATUS" != "ok" ]; then
  echo "CRITICAL - Backend health status=$STATUS | rss_mb=${RSS_MB}MB"
  exit 2
fi

if [ "$DB_CONN" != "true" ]; then
  echo "WARNING - Backend OK but MongoDB disconnected (running in-memory) | rss_mb=${RSS_MB}MB"
  exit 1
fi

echo "OK - Backend healthy, MongoDB connected, RSS=${RSS_MB}MB | rss_mb=${RSS_MB}MB"
exit 0
