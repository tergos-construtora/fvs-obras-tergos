# Contas "somente consulta" na Plataforma de Obras Tergos: podem ler tudo, mas não gravar
# (Firestore e Storage). Rodar no Cloud Shell do projeto fvs-obras-tergos:
#   bash <(curl -sL https://raw.githubusercontent.com/tergos-construtora/fvs-obras-tergos/refs/heads/master/nuvem/leitura.sh)
# A lista de e-mails fica em LEITORES (mesma lista de SOMENTE_LEITURA em scripts/firebase-sync.js).
set -u
P=fvs-obras-tergos
export LEITORES="alair@tergosconstrutora.com.br erisvaldo@tergosconstrutora.com.br"
gcloud config set project $P -q >/dev/null 2>&1
export TOKEN=$(gcloud auth print-access-token)
for SERV in cloud.firestore firebase.storage/fvs-obras-tergos.firebasestorage.app; do
  echo "== $SERV"
  REL=$(curl -s -H "Authorization: Bearer $TOKEN" "https://firebaserules.googleapis.com/v1/projects/$P/releases/$SERV" | python3 -c "import sys,json;print(json.load(sys.stdin).get('rulesetName',''))")
  [ -z "$REL" ] && { echo "nao achei as regras de $SERV"; continue; }
  curl -s -H "Authorization: Bearer $TOKEN" "https://firebaserules.googleapis.com/v1/$REL" > regras_$$.json
  python3 - "$SERV" "regras_$$.json" <<'PY'
import json, os, re, sys
serv, arq = sys.argv[1], sys.argv[2]
dados = json.load(open(arq))['source']['files'][0]
src = dados['content']
emails = os.environ['LEITORES'].split()
original = src
func = "function leitor() {\n      return request.auth != null && request.auth.token.email in [" + ", ".join("'%s'" % e for e in emails) + "];\n    }\n    "
if 'function leitor()' in src:
    pass
elif 'function equipe()' in src:
    i = src.index('function equipe()')
    src = src[:i] + func + src[i:]
else:
    m0 = re.search(r'match /b/\{[a-z]+\}/o \{\n(\s*)', src)
    if not m0:
        print('nao reconheci a estrutura das regras de', serv); print(src); open(arq + '.novo', 'w').write(''); sys.exit()
    src = src[:m0.end()] + func.replace('\n    ', '\n' + m0.group(1)) + src[m0.end():]
saida = []
for linha in src.split('\n'):
    m = re.match(r'^(\s*)allow\s+([a-z ,]+):\s*if\s+(.+?);\s*$', linha)
    if not m or 'equipe()' not in m.group(3) or 'leitor()' in m.group(3):
        saida.append(linha); continue
    ind, ops, cond = m.group(1), [o.strip() for o in m.group(2).split(',')], m.group(3)
    leitura = [o for o in ops if o in ('read', 'get', 'list')]
    escrita = [o for o in ops if o not in ('read', 'get', 'list')]
    if leitura: saida.append('%sallow %s: if %s;' % (ind, ', '.join(leitura), cond))
    if escrita: saida.append('%sallow %s: if (%s) && !leitor();' % (ind, ', '.join(escrita), cond))
novo = '\n'.join(saida)
# o registro do aparelho para notificacoes continua liberado para todos da equipe
novo = re.sub(r'(match /notificacoes/\{id\} \{\s*allow create, update: if )\(equipe\(\)\) && !leitor\(\);', r'\1equipe();', novo)
# no Storage a equipe e uma lista fechada de e-mails: as contas de consulta precisam poder LER (fotos, PDFs)
if serv.startswith('firebase.storage'):
    novo = re.sub(r'allow read: if equipe\(\);', 'allow read: if equipe() || leitor();', novo)
if novo == original:
    print('regras de', serv, 'ja estavam certas'); open(arq + '.novo', 'w').write(''); sys.exit()
print(novo)
json.dump({'source': {'files': [{'name': dados.get('name', 'regras'), 'content': novo}]}}, open(arq + '.novo', 'w'))
PY
  if [ -s "regras_$$.json.novo" ]; then
    NOVO=$(curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d @"regras_$$.json.novo" "https://firebaserules.googleapis.com/v1/projects/$P/rulesets" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d.get('name') or d)")
    case "$NOVO" in projects/*) ;; *) echo "ERRO nas regras novas: $NOVO"; continue;; esac
    curl -s -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d "{\"release\":{\"name\":\"projects/$P/releases/$SERV\",\"rulesetName\":\"$NOVO\"}}" "https://firebaserules.googleapis.com/v1/projects/$P/releases/$SERV" | grep -q rulesetName && echo "OK: regras de $SERV publicadas"
  fi
  rm -f regras_$$.json regras_$$.json.novo
done
echo "== FIM"
