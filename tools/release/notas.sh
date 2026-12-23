#!/usr/bin/env bash
# Escreve as notas da release: os commits desde a versão anterior.
# Uso: tools/release/notas.sh vX.Y.Z
# Sem tag anterior, conta desde o commit que tinha mudado o versao.txt pela última vez.
set -euo pipefail
cd "$(dirname "$0")/../.."

tag=$1
anterior=$(git describe --tags --abbrev=0 --match 'v*' "$tag^" 2>/dev/null \
  || git log -1 --skip=1 --format=%H "$tag" -- versao.txt)

echo '## Commits desde a última versão'
echo
git log --no-merges --format='- **%s** (%h)%n%w(0,2,2)%b' "$anterior..$tag" | sed '/^[[:space:]]*$/d'
