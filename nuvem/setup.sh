# Publica/atualiza a rotina diária de avisos (rodar no Cloud Shell do projeto fvs-obras-tergos):
# bash <(curl -sL https://raw.githubusercontent.com/tergos-construtora/fvs-obras-tergos/master/nuvem/setup.sh)
set -u
P=fvs-obras-tergos; R=southamerica-east1
gcloud config set project $P -q >/dev/null 2>&1
echo "== 1/6 APIs"; gcloud services enable cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com cloudscheduler.googleapis.com fcm.googleapis.com firebaserules.googleapis.com -q && echo "PASSO1 OK"
NUM=$(gcloud projects describe $P --format='value(projectNumber)'); SA="$NUM-compute@developer.gserviceaccount.com"
for ROLE in roles/datastore.user roles/firebasecloudmessaging.admin roles/cloudbuild.builds.builder roles/logging.logWriter roles/artifactregistry.writer; do gcloud projects add-iam-policy-binding $P --member="serviceAccount:$SA" --role=$ROLE -q --condition=None >/dev/null 2>&1; done; echo "PASSO2 OK (permissoes)"
echo "== 3/6 Regras do Firestore"
TOKEN=$(gcloud auth print-access-token)
REL=$(curl -s -H "Authorization: Bearer $TOKEN" "https://firebaserules.googleapis.com/v1/projects/$P/releases/cloud.firestore" | python3 -c "import sys,json;print(json.load(sys.stdin)['rulesetName'])")
curl -s -H "Authorization: Bearer $TOKEN" "https://firebaserules.googleapis.com/v1/$REL" > regras_atuais.json
python3 - <<'PY'
import json
src=json.load(open('regras_atuais.json'))['source']['files'][0]['content']
if 'match /notificacoes/' in src: print('regras ja tinham notificacoes'); open('regras_novas.json','w').write('')
else:
  i=src.index('match /obras/')
  add='match /notificacoes/{id} {\n      allow create, update: if equipe();\n    }\n    '
  novo=src[:i]+add+src[i:]
  json.dump({'source':{'files':[{'name':'firestore.rules','content':novo}]}},open('regras_novas.json','w'))
  print(novo)
PY
if [ -s regras_novas.json ]; then
  NOVO=$(curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d @regras_novas.json "https://firebaserules.googleapis.com/v1/projects/$P/rulesets" | python3 -c "import sys,json;print(json.load(sys.stdin)['name'])")
  curl -s -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d "{\"release\":{\"name\":\"projects/$P/releases/cloud.firestore\",\"rulesetName\":\"$NOVO\"}}" "https://firebaserules.googleapis.com/v1/projects/$P/releases/cloud.firestore" | grep -q rulesetName && echo "PASSO3 OK (regras publicadas)"
fi
echo "== 4/6 Publicando a funcao (leva alguns minutos)"
RAW=https://raw.githubusercontent.com/tergos-construtora/fvs-obras-tergos/refs/heads/master/nuvem/avisos; mkdir -p ~/fvs-avisos && cd ~/fvs-avisos && curl -sfL "$RAW/index.js?$(date +%s)" -o index.js && curl -sfL "$RAW/package.json?$(date +%s)" -o package.json && echo "arquivos baixados: $(wc -c < index.js) bytes"
gcloud functions deploy avisosDiarios --gen2 --runtime=nodejs22 --region=$R --source=. --entry-point=avisosDiarios --trigger-http --no-allow-unauthenticated --memory=256Mi --timeout=120s --service-account="$SA" --build-service-account="projects/$P/serviceAccounts/$SA" -q >deploy.log 2>&1 && echo "PASSO4 OK" || { echo "PASSO4 FALHOU"; tail -15 deploy.log; }
gcloud functions deploy avisoImediato --gen2 --runtime=nodejs22 --region=$R --source=. --entry-point=avisoImediato --trigger-http --allow-unauthenticated --memory=256Mi --timeout=60s --service-account="$SA" --build-service-account="projects/$P/serviceAccounts/$SA" -q >deploy2.log 2>&1 && echo "PASSO4b OK (aviso imediato)" || { echo "PASSO4b FALHOU"; tail -15 deploy2.log; }
echo "teste aviso imediato (deve responder 401 sem token): $(curl -s -o /dev/null -w '%{http_code}' -X POST https://$R-$P.cloudfunctions.net/avisoImediato)"
URL=$(gcloud functions describe avisosDiarios --gen2 --region=$R --format='value(serviceConfig.uri)')
gcloud functions add-invoker-policy-binding avisosDiarios --region=$R --member="serviceAccount:$SA" -q >/dev/null 2>&1
echo "== 5/6 Agendamento 7h"
gcloud scheduler jobs create http fvs-avisos-diarios --location=$R --schedule="0 7 * * *" --time-zone="America/Sao_Paulo" --uri="$URL" --http-method=POST --oidc-service-account-email="$SA" --oidc-token-audience="$URL" -q >/dev/null 2>&1 || gcloud scheduler jobs update http fvs-avisos-diarios --location=$R --schedule="0 7 * * *" --time-zone="America/Sao_Paulo" --uri="$URL" --http-method=POST --oidc-service-account-email="$SA" --oidc-token-audience="$URL" -q >/dev/null 2>&1
gcloud scheduler jobs describe fvs-avisos-diarios --location=$R --format='value(schedule,timeZone,state)' && echo "PASSO5 OK"
echo "== 6/6 Teste"
curl -s -H "Authorization: Bearer $(gcloud auth print-identity-token)" "$URL?teste=1"; echo
echo "URL=$URL"; echo "== FIM"
