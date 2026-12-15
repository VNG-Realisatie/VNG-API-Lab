#!/usr/bin/env bash
# Rapporteert wat een PR verandert aan de API-contracten, in Markdown.
#
# Voor elke apis/**/next.yaml die verschilt van de basisbranch:
#   1. wat deze PR wijzigt (next op de basis -> next in de PR), en
#   2. waar next nu staat ten opzichte van de laatste benoemde versie.
# Breaking changes zijn gemarkeerd. Het rapport is informatief en blokkeert niet:
# in `next` mag een breaking change, maar een reviewer moet hem wel zien.
#
# Gebruik: scripts/api-changelog.sh <basis-ref>   (bijv. origin/main)
# Vereist: oasdiff (https://github.com/oasdiff/oasdiff) op het PATH.
set -euo pipefail

base="${1:-origin/main}"
tmp="$(mktemp -d)"
trap 'git worktree remove --force "$tmp/base" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
git worktree add --detach "$tmp/base" "$(git merge-base "$base" HEAD)" >/dev/null 2>&1

changed="$(git diff --name-only "$base"...HEAD -- 'apis/**/next.yaml' 'apis/**/next.yml' 'patterns/**' 'schemas/**' || true)"
if [ -z "$changed" ]; then
  echo "Deze PR wijzigt geen API-contracten."
  exit 0
fi

echo "# API-wijzigingen in deze PR"
echo
found=0
for spec in $(git ls-files 'apis/**/next.yaml' 'apis/**/next.yml'); do
  dir="$(dirname "$spec")"
  if [ -f "$tmp/base/$spec" ]; then
    out="$(oasdiff changelog "$tmp/base/$spec" "$spec" -f markdown 2>&1 || true)"
    if echo "$out" | grep -q '^- '; then
      found=1
      echo "## \`$spec\`"
      echo
      echo "$out" | sed -n '/^## API Changes/,$p' | sed '1d'
      echo
    else
      continue
    fi
  else
    found=1
    echo "## \`$spec\` (nieuw)"
    echo
  fi
  latest="$(git ls-files "$dir" | grep -E '/v[0-9]+\.[0-9]+\.[0-9]+\.ya?ml$' | sort -V | tail -1 || true)"
  if [ -n "$latest" ]; then
    n="$(oasdiff breaking "$latest" "$spec" -f singleline 2>/dev/null | grep -c . || true)"
    echo "_Ten opzichte van \`$(basename "$latest")\` bevat \`next\` nu ${n} breaking change(s)._"
    echo
  fi
done
[ "$found" = 1 ] || echo "De gewijzigde bestanden veranderen geen enkel API-contract (alleen tekst of voorbeelden)."
