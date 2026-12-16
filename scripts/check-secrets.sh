#!/bin/sh
# Blocks secrets from entering git. Used by the pre-commit and pre-push hooks.
#   check-secrets.sh --staged      scan what is about to be committed
#   check-secrets.sh <commit>      scan every tracked file in that commit
# A line containing "secret-scan: allow" is ignored (use only for documented fake values).
mode="${1:---staged}"
fail=0
if [ "$mode" = "--staged" ]; then
  files=$(git diff --cached --name-only --diff-filter=ACMR)
else
  files=$(git ls-tree -r --name-only "$mode")
fi
bad_files=$(printf '%s\n' "$files" | grep -E -i '(^|/)\.env(\.|$)|\.(pem|key|p12|pfx|sqlite3?|db)$|credentials[^/]*\.json$|(^|/)id_(rsa|ed25519|ecdsa)|settings\.local\.json$|(^|/)\.npmrc$' | grep -v -E '\.env\.example$')
if [ -n "$bad_files" ]; then
  echo "BLOCKED: these files must not be committed:"
  printf '  %s\n' $bad_files
  fail=1
fi
pattern='sk-ant-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9]{32,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|[A-Z_]*(API_KEY|SECRET|TOKEN|PRIVATE_KEY)[[:space:]]*[=:][[:space:]]*["'\'']?[A-Za-z0-9_+/-]{16,}'
if [ "$mode" = "--staged" ]; then
  hits=$(git grep --cached -I -n -E "$pattern" -- . ':!.env.example' 2>/dev/null | grep -v 'secret-scan: allow')
else
  hits=$(git grep -I -n -E "$pattern" "$mode" -- . ':!.env.example' 2>/dev/null | grep -v 'secret-scan: allow')
fi
if [ -n "$hits" ]; then
  echo "BLOCKED: possible secrets found (values hidden):"
  printf '%s\n' "$hits" | cut -d: -f1-2 | sed 's/^/  /'
  fail=1
fi
if [ $fail -ne 0 ]; then
  echo "Move secrets to .env (git-ignored) and unstage them: git rm --cached <file>"
  exit 1
fi
exit 0
