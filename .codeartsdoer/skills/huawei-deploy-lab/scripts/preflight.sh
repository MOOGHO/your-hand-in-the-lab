#!/bin/sh
# Nothing is created here. Every problem is listed before the first cost.
cd "$(dirname "$0")/../../../.." || exit 1
bad=0
no() { echo "MISSING: $1"; bad=1; }
for tool in terraform node ssh git curl; do command -v "$tool" >/dev/null || no "$tool"; done
[ -n "${HW_ACCESS_KEY:-}" ] || no "HW_ACCESS_KEY in the environment"
[ -n "${HW_SECRET_KEY:-}" ] || no "HW_SECRET_KEY in the environment"
[ -z "$(git status --porcelain)" ] || no "a clean repository (deploy.sh only sends what is committed)"
if git ls-files | grep -qE '\.tfstate|\.tfvars$|^\.env$|\.key$'; then no "a repository without secrets"; fi
npm test >/dev/null 2>&1 || no "passing tests (run: npm test)"
[ "$bad" = 0 ] && echo "ready"
exit "$bad"
