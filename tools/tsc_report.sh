#!/bin/sh
# Summarize the tsc error report by file, code and message shape.
set -eu
cd "$(cd "$(dirname "$0")/.." && pwd)"
rm -f tsconfig.tsbuildinfo
npx tsc --noEmit --incremental false --pretty false 2>&1 | grep 'error TS' > /tmp/tsc.txt || true
echo "total: $(wc -l < /tmp/tsc.txt)"
echo '=== per file ==='
awk -F'[(]' '{print $1}' /tmp/tsc.txt | sort | uniq -c | sort -rn | head -20
echo '=== per code ==='
grep -o 'error TS[0-9]*' /tmp/tsc.txt | sort | uniq -c | sort -rn
echo '=== per message shape ==='
sed -E 's/.*error TS[0-9]+: //' /tmp/tsc.txt | sed -E "s/'[^']*'/'X'/g; s/[0-9]+/N/g" | sort | uniq -c | sort -rn | head -25
