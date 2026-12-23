#!/usr/bin/env bash
# Gera dist/SIGAAutils-vX.Y.Z.zip só com o que a extensão usa.
# Empacota o último commit (HEAD), não o que está sem commit na pasta.
set -euo pipefail
cd "$(dirname "$0")/../.."

ESSENCIAL=(manifest.json background content core features icons images lib)

versao=$(git show HEAD:manifest.json | python3 -c 'import json, sys; print(json.load(sys.stdin)["version"])')
nome="SIGAAutils-v$versao"
rm -rf dist
mkdir -p dist
git archive --format=zip -o "dist/$nome.zip" HEAD "${ESSENCIAL[@]}"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 -m zipfile -e "dist/$nome.zip" "$tmp/$nome"

# Tudo que o manifest e os getURL() citam precisa estar no pacote.
python3 - "$tmp/$nome" <<'PY'
import json, pathlib, re, sys
raiz = pathlib.Path(sys.argv[1])
m = json.loads((raiz / 'manifest.json').read_text('utf-8'))
citados = {m['background']['service_worker']}
for c in m['content_scripts']:
    citados.update(c.get('js', []) + c.get('css', []))
for w in m.get('web_accessible_resources', []):
    citados.update(w['resources'])
for js in raiz.rglob('*.js'):
    texto = js.read_text('utf-8')
    citados.update(re.findall(r"getURL\('([^']+\.\w+)'\)", texto))
    for f in re.findall(r"importScripts\('([^']+)'\)", texto):
        citados.add(str((js.parent / f).relative_to(raiz)))
faltam = sorted(c for c in citados if not any(raiz.glob(c)))
if faltam:
    sys.exit('Faltam no pacote: ' + ', '.join(faltam))
print(f'{len(citados)} arquivos citados, todos no pacote')
PY

ls -l dist
