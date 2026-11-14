#!/usr/bin/env bash
# Append one row to docs/decisions.tsv: tools/log-decision.sh <phase> <decision> <why> <evidence> <result>
f="$(dirname "$0")/../docs/decisions.tsv"
[ -s "$f" ] || printf 'ts\tphase\tdecision\twhy\tevidence\tresult\n' > "$f"
clean() { printf '%s' "$1" | tr '\t\n' '  ' | sed 's/^\([=+@-]\)/'"'"'\1/'; }
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(clean "$1")" "$(clean "$2")" "$(clean "$3")" "$(clean "$4")" "$(clean "$5")" >> "$f"
