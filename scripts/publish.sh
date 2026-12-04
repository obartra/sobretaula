#!/usr/bin/env bash
set -euo pipefail
repo="${1:?Pass owner/repository}"
if ! gh repo view "$repo" >/dev/null 2>&1; then
  gh repo create "$repo" --public --description 'Bilingual dinner-table captions in Catalan and Spanish'
fi
if ! git remote get-url origin >/dev/null 2>&1; then git remote add origin "https://github.com/$repo.git"; fi
case "$(git remote get-url origin)" in "https://github.com/$repo.git"|"git@github.com:$repo.git") ;; *) echo "Origin does not match $repo" >&2; exit 1;; esac
gh auth setup-git
git push -u origin main
gh api -X PATCH "repos/$repo" -F delete_branch_on_merge=true >/dev/null
if gh api "repos/$repo/pages" >/dev/null 2>&1; then method=PUT; else method=POST; fi
gh api -X "$method" "repos/$repo/pages" -f build_type=workflow >/dev/null
gh api -X PUT "repos/$repo/branches/main/protection" --input - <<'JSON'
{"required_status_checks":{"strict":true,"contexts":["Site checks"]},"enforce_admins":true,"required_pull_request_reviews":{"required_approving_review_count":0},"restrictions":null,"allow_force_pushes":false,"allow_deletions":false}
JSON
gh workflow run pages.yml --repo "$repo" --ref main
