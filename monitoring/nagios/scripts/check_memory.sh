#!/usr/bin/env bash
set -euo pipefail

WARN_PCT="${1:-80}"
CRIT_PCT="${2:-90}"

TOTAL_KB=$(awk '/MemTotal/ {print $2}' /proc/meminfo)
AVAIL_KB=$(awk '/MemAvailable/ {print $2}' /proc/meminfo)
USED_KB=$((TOTAL_KB - AVAIL_KB))
USED_PCT=$((USED_KB * 100 / TOTAL_KB))

if [ "$USED_PCT" -ge "$CRIT_PCT" ]; then
  echo "CRITICAL - Memory usage is ${USED_PCT}% (${USED_KB}kB/${TOTAL_KB}kB) | mem_pct=${USED_PCT}%;${WARN_PCT};${CRIT_PCT};0;100"
  exit 2
elif [ "$USED_PCT" -ge "$WARN_PCT" ]; then
  echo "WARNING - Memory usage is ${USED_PCT}% (${USED_KB}kB/${TOTAL_KB}kB) | mem_pct=${USED_PCT}%;${WARN_PCT};${CRIT_PCT};0;100"
  exit 1
else
  echo "OK - Memory usage is ${USED_PCT}% (${USED_KB}kB/${TOTAL_KB}kB) | mem_pct=${USED_PCT}%;${WARN_PCT};${CRIT_PCT};0;100"
  exit 0
fi
