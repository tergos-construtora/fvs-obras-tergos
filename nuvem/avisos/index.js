// Rotina diária de avisos do app FVS Obras - TERGOS.
// Roda todo dia às 7h (Cloud Scheduler, America/Sao_Paulo). Lê o cronograma de cada obra
// (Firestore "obras/{id}".cronograma) e manda notificação para todos os aparelhos
// registrados em "notificacoes": etapas que começam em 7 e em 3 dias, com as FVS
// necessárias, e aviso quando uma nova revisão do cronograma foi importada.
// ?teste=1 manda só uma notificação de teste.
// Concretagens (obra.concretagens): avisos de D-2 (shafts e passagens embutidas), D-1
// (liberação: agendamentos, verificações e FVS-10/FVS-11 do pavimento), dia D, D+2
// (recolhimento dos CPs) e D+5/12/28 (laudos). A função "avisoImediato" (chamada pelo app
// logo depois de salvar) avisa na hora concretagem nova, remarcada, cancelada e laudo de
// 28 dias abaixo do fck; a rotina das 7h faz a mesma conferência caso a chamada falhe.
const functions = require("@google-cloud/functions-framework");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();

const DIAS_AVISO = [7, 3];
const URL_APP = "https://obras.tergosconstrutora.com.br/";
const NOMES_FVS = {"FVS-01":"Demolições e Movimentações de Terra","FVS-02":"Compactação de Aterro","FVS-03":"Locação de Obra","FVS-04":"Estacas Hélice Contínua","FVS-05":"Tubulão (fuste mecanizado, base manual)","FVS-06":"Fundações Rasas - Blocos e Cintas","FVS-07":"Tubulação a céu aberto","FVS-08":"Colarinho e Arranque de Pilares","FVS-09":"Laje de Piso (piso de concreto sobre solo)","FVS-10":"Montagem de Armadura","FVS-11":"Montagem de forma e desforma","FVS-12":"Concretagem de Peças Estruturais","FVS-13":"Instalações Elétricas","FVS-14":"Instalação Hidráulica","FVS-15":"Infra. Para Ar Condicionado","FVS-16":"Instalação de Gás","FVS-17":"Alvenaria Estrutural","FVS-18":"Alvenaria de Vedação","FVS-19":"Impermeabilização com Manta Asfáltica","FVS-20":"Impermeabilização com Argamassa Polimérica","FVS-21":"Colocação de Contramarco","FVS-22":"Reboco Interno","FVS-23":"Reboco Externo","FVS-24":"Fachada Aerada","FVS-25":"Rufos","FVS-26":"Assentamento de Peitoris e Soleiras","FVS-27":"Contrapiso","FVS-28":"Revestimento Interno em Gesso","FVS-29":"Forro de Gesso Acartonado","FVS-31":"Shaft Drywall","FVS-32":"Divisórias e Portas de Vidro","FVS-33":"Pintura e Textura","FVS-34":"Execução de Revestimento de Piso Interno: Cerâmica e Porcelanato","FVS-35":"Rejuntamento","FVS-36":"Piso vinílico","FVS-37":"Instalação de Rodapés","FVS-38":"Esquadria de Madeira","FVS-39":"Execução de Instalação de Esquadria de Alumínio","FVS-40":"Colocação de Guarda Corpo e Corrimão","FVS-41":"Colocação de Bancadas","FVS-42":"Nicho","FVS-43":"Instalação de Louças e Metais","FVS-44":"Instalação de Torneiras","FVS-45":"Exaustões Mecânicas","FVS-46":"Portas Corta-Fogo e Acessibilidade (NBR 9050)"};
const CRONO_REGRAS_FVS = [
  ["demoli", ["FVS-01"]], ["terraplan", ["FVS-01","FVS-02"]],
  ["locacao de obra", ["FVS-03"]],
  ["estaca", ["FVS-04"]],
  ["blocos e cintas", ["FVS-06"]], ["baldrame", ["FVS-06"]],
  ["estrutura", ["FVS-08","FVS-10","FVS-11","FVS-12"]],
  ["alvenaria", ["FVS-18"]],
  ["reboco", ["FVS-22"]], ["chapisco", ["FVS-22"]],
  ["tubulac", ["FVS-13","FVS-14"]], ["eletric", ["FVS-13"]], ["hidraul", ["FVS-14"]], ["ar-condicionado", ["FVS-15"]], ["ar condicionado", ["FVS-15"]],
  ["contramarco", ["FVS-21"]],
  ["gesso liso", ["FVS-28"]],
  ["gas,", ["FVS-16"]], ["gas/", ["FVS-16"]],
  ["contrapiso", ["FVS-27"]],
  ["polimeric", ["FVS-20"]], ["polim.", ["FVS-20"]],
  ["shaft", ["FVS-31"]],
  ["imp manta", ["FVS-19"]], ["manta", ["FVS-19"]],
  ["revestimento interno porcelanato", ["FVS-34","FVS-35"]],
  ["forro", ["FVS-29"]],
  ["emassamento", ["FVS-33"]], ["pintura", ["FVS-33"]],
  ["bancada", ["FVS-41"]], ["louca", ["FVS-43"]],
  ["metais", ["FVS-44"]],
  ["portas de vidro", ["FVS-32"]], ["porta vidro", ["FVS-32"]], ["portas vidro", ["FVS-32"]],
  ["madeira", ["FVS-38"]], ["vinilico", ["FVS-36","FVS-37"]],
  ["pcf", ["FVS-46"]], ["corta-fogo", ["FVS-46"]],
  ["corrimao", ["FVS-40"]], ["guarda corpo", ["FVS-40"]], ["guarda-corpo", ["FVS-40"]],
  ["esquadrias de alumin", ["FVS-39"]], ["esquadria de alumin", ["FVS-39"]],
  ["peitoril", ["FVS-26"]],
  ["fachada", ["FVS-23","FVS-25"]]
];
const GERAIS_PADRAO = ["Fundação Rasa","Fundação Profunda","Demolição/Terraplenagem"];

function normalizar(t){ return String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ +/g," ").trim(); }
function fvsDoServico(crono, nome){
  const n = normalizar(nome);
  if(crono.fvs && crono.fvs[n]) return crono.fvs[n];
  const out = [];
  CRONO_REGRAS_FVS.forEach(([chave, codigos])=>{ if(n.includes(chave)) codigos.forEach(c=>{ if(!out.includes(c)) out.push(c); }); });
  return out.sort();
}
function local(crono, item, linha){
  const g = (crono.molde && crono.molde.linhasGerais) || GERAIS_PADRAO;
  if(item.tipo==="barra" && g.includes(linha) && !/funda|estaca|bloco|terraplan|demoli/.test(normalizar(item.nome))) return "Obra (geral)";
  return linha;
}
function hojeSP(){
  const p = new Intl.DateTimeFormat("en-CA", { timeZone:"America/Sao_Paulo", year:"numeric", month:"2-digit", day:"2-digit" }).format(new Date());
  const [a,m,d] = p.split("-").map(Number); return Date.UTC(a, m-1, d);
}
function diaUTC(iso){ const [a,m,d] = iso.split("-").map(Number); return Date.UTC(a, m-1, d); }
function fmt(iso){ const [a,m,d] = iso.split("-"); return d+"/"+m; }
const SEMANA = ["dom","seg","ter","qua","qui","sex","sáb"];
function diaSemana(iso){ return SEMANA[new Date(diaUTC(iso)).getUTCDay()]; }
function revAtual(c){ if(!c || !c.revisoes || !c.revisoes.length) return null; return c.revisoes.find(r=>r.id===c.atual) || c.revisoes[c.revisoes.length-1]; }

function avisosDaObra(obra, hoje){
  const c = obra.cronograma, rev = revAtual(c);
  if(!rev) return [];
  const msgs = [];
  DIAS_AVISO.forEach(dias=>{
    const grupos = {};
    rev.itens.forEach(it=>it.pav.forEach(p=>{
      if(Math.round((diaUTC(p.i) - hoje)/86400000) !== dias) return;
      const k = it.nome; (grupos[k] = grupos[k] || { it, i:p.i, locais:[] });
      const l = local(c, it, p.l); if(!grupos[k].locais.includes(l)) grupos[k].locais.push(l);
    }));
    const lista = Object.values(grupos);
    if(!lista.length) return;
    const data = lista[0].i;
    const linhas = lista.map(g=>{
      const fvs = fvsDoServico(c, g.it.nome);
      return "• " + g.it.nome + " – " + g.locais.join(", ") + (fvs.length ? "\nFichas: " + fvs.map(x=>x + (NOMES_FVS[x] ? " " + NOMES_FVS[x] : "")).join("; ") : "");
    });
    msgs.push({
      titulo: obra.nome + ": " + (lista.length>1 ? lista.length + " etapas começam" : "etapa começa") + " em " + dias + " dias (" + diaSemana(data) + ", " + fmt(data) + ")",
      corpo: linhas.join("\n"),
      tag: obra.id + "-" + data + "-" + dias
    });
  });
  return msgs;
}

function compararRevisoes(antiga, nova){
  const chaves = (rev)=>{ const out = {}, cont = {}; rev.itens.forEach(it=>it.pav.slice().sort((a,b)=>a.i<b.i?-1:a.i>b.i?1:0).forEach(p=>{ const b = normalizar(it.nome)+"|"+p.l; cont[b] = (cont[b]||0)+1; out[b+"|"+cont[b]] = { it, p }; })); return out; };
  const A = chaves(antiga), N = chaves(nova);
  const mud = [];
  Object.keys(N).forEach(k=>{
    const v = A[k], n = N[k];
    if(v && v.p.i!==n.p.i) mud.push({ nome: n.it.nome, l: local(nova.__crono||{}, n.it, n.p.l), de: v.p.i, para: n.p.i, dias: Math.round((diaUTC(n.p.i)-diaUTC(v.p.i))/86400000) });
  });
  return mud.sort((a,b)=>Math.abs(b.dias)-Math.abs(a.dias));
}

async function avisoDeRevisao(obra){
  const c = obra.cronograma, rev = revAtual(c);
  if(!rev) return null;
  const ref = db.collection("notificacoesEstado").doc(obra.id);
  const est = (await ref.get()).data() || null;
  await ref.set({ revisao: rev.id, em: Date.now() }, { merge: true });
  if(!est || est.revisao === rev.id) return null;
  const idx = c.revisoes.findIndex(r=>r.id===rev.id);
  const anterior = idx > 0 ? c.revisoes[idx-1] : null;
  rev.__crono = c; const mud = anterior ? compararRevisoes(anterior, rev) : []; delete rev.__crono;
  const corpo = mud.length
    ? mud.length + " data(s) mudaram. " + mud.slice(0,3).map(m=>m.nome + " – " + m.l + ": " + fmt(m.de) + " → " + fmt(m.para)).join("; ") + (mud.length>3 ? "…" : "")
    : "Nova revisão importada, sem mudança de datas.";
  return { titulo: obra.nome + ": cronograma reprogramado (" + rev.nome + ")", corpo, tag: obra.id + "-rev-" + rev.id };
}

// ---------- concretagens ----------
// mesmas chaves do app (scripts/concretagens.js)
const CONC_AG = ["ag_eng","ag_concreteira","ag_bomba","ag_sarraf","ag_lab","ag_slump","ag_vibr"];
const CONC_VER = ["v_arm","v_esp","v_esperas","v_formas","v_shafts","v_elet","v_hidr","v_caixas","v_bandeja","v_spda","v_vibr","v_slump","v_itens","v_projeto"];
const CONC_EMB = ["v_shafts","v_elet","v_hidr","v_caixas","v_bandeja"];
const CONC_FVS = ["FVS-10","FVS-11"];
const CONC_IDADES = [5,12,28];

function num(v){ const n = parseFloat(String(v==null?"":v).replace(",", ".")); return isFinite(n) ? n : null; }
function concLocal(obra, c){ const p = (obra.pavimentos||[]).find(x=>x.id===c.pavId); return (c.peca || "Concretagem") + (p ? " – " + p.nome : ""); }
function concQuando(c){ return diaSemana(c.data) + ", " + fmt(c.data) + (c.hora ? " às " + c.hora : ""); }
function concResumo(obra, c){ return concLocal(obra, c) + (c.volume ? " · " + c.volume + " m³" : ""); }
function abaixoFck(c){ const r = num((c.laudos||{})[28]), f = num(c.fck); return r!==null && f!==null && r < f; }
function itemCompleto(i){ return ["ok","nc","parcial","na"].includes(i.status); }

async function statusFvsPavimento(obraId, pavId){
  const out = {}; CONC_FVS.forEach(c=>out[c] = { total: 0, aprovadas: 0 });
  if(!pavId) return null;
  const pav = (await db.collection("obras").doc(obraId).collection("pavimentos").doc(pavId).get()).data();
  if(!pav) return null;
  const ids = [].concat((pav.ambientes||[]).map(a=>a.id), (pav.unidades||[]).flatMap(u=>(u.ambientes||[]).map(a=>a.id)), (pav.estrutura||[]).flatMap(c=>(c.elementos||[]).map(a=>a.id))).filter(Boolean);
  if(!ids.length) return out;
  const docs = await db.getAll(...ids.map(id=>db.collection("obras").doc(obraId).collection("ambientes").doc(id)));
  docs.forEach(d=>{ const a = d.data(); if(!a) return; (a.fvsList||[]).forEach(f=>{
    if(!out[f.codigo]) return;
    out[f.codigo].total++;
    const itens = f.itens || [];
    if(itens.length && itens.every(itemCompleto) && f.aprovacao && f.aprovacao.status==="aprovado") out[f.codigo].aprovadas++;
  }); });
  return out;
}

async function pendencias(obra, c){
  const ch = c.checks || {}, out = [];
  const ag = CONC_AG.filter(k=>!(k==="ag_bomba" && c.metodo==="convencional") && !ch[k]).length;
  if(ag) out.push(ag + (ag>1 ? " agendamentos pendentes" : " agendamento pendente"));
  const emb = CONC_EMB.filter(k=>!ch[k]).length;
  if(emb) out.push("shafts e passagens embutidas: " + emb + (emb>1 ? " itens abertos" : " item aberto"));
  const ver = CONC_VER.filter(k=>!CONC_EMB.includes(k) && !ch[k]).length;
  if(ver) out.push(ver + (ver>1 ? " verificações abertas" : " verificação aberta"));
  const st = await statusFvsPavimento(obra.id, c.pavId).catch(e=>{ console.warn("fvs", e.message); return null; });
  if(st) CONC_FVS.forEach(cod=>{
    const s = st[cod], nome = cod + " " + NOMES_FVS[cod];
    if(!s.total) out.push(nome + " não aplicada no pavimento");
    else if(s.aprovadas < s.total) out.push(nome + ": " + s.aprovadas + " de " + s.total + " aprovadas");
  });
  return out;
}

async function avisosConcretagem(obra, hoje){
  const msgs = [];
  for(const c of (obra.concretagens||[])){
    if(!c || !c.data || c.status==="cancelada") continue;
    const d = Math.round((diaUTC(c.data) - hoje)/86400000);
    const tag = obra.id + "-conc-" + c.id + "-";
    if(c.status==="programada"){
      if(d===2){
        const p = await pendencias(obra, c);
        msgs.push({ titulo: obra.nome + ": concretagem em 2 dias (" + concQuando(c) + ")",
          corpo: concResumo(obra, c) + "\nConferir shafts e passagens embutidas: elétrica/telecom, hidráulica, incêndio, caixas e linha de vida." + (p.length ? "\nPendências: " + p.join("; ") : ""), tag: tag + "d2" });
      } else if(d===1){
        const p = await pendencias(obra, c);
        msgs.push({ titulo: obra.nome + ": concretagem amanhã" + (c.hora ? " às " + c.hora : ""),
          corpo: concResumo(obra, c) + "\n" + (p.length ? "⚠️ Ainda não liberada:\n• " + p.join("\n• ") : "✅ Liberada: agendamentos, verificações e FVS de armadura e forma em dia."), tag: tag + "d1" });
      } else if(d===0){
        msgs.push({ titulo: obra.nome + ": concretagem hoje" + (c.hora ? " às " + c.hora : ""),
          corpo: concResumo(obra, c) + "\nSlump test em cada caminhão e 3 corpos de prova por caminhão (amostra na metade da descarga). Registre os caminhões no app.", tag: tag + "d0" });
      } else if(d===-1){
        msgs.push({ titulo: obra.nome + ": a concretagem de ontem foi feita?", corpo: concResumo(obra, c) + "\nMarque como concretada no app (para os lembretes dos corpos de prova) ou remarque a data.", tag: tag + "dm1" });
      }
    } else if(c.status==="realizada"){
      const dd = -d;
      if(dd===2 && !(c.checks||{}).lab_recolheu)
        msgs.push({ titulo: obra.nome + ": recolhimento dos corpos de prova", corpo: concLocal(obra, c) + " (concretada " + fmt(c.data) + ")\nSolicite ao laboratório o recolhimento dos CPs.", tag: tag + "rec" });
      CONC_IDADES.forEach(n=>{
        if(dd===n && !String((c.laudos||{})[n]||"").trim())
          msgs.push({ titulo: obra.nome + ": rompimento dos CPs de " + n + " dias", corpo: concLocal(obra, c) + " (concretada " + fmt(c.data) + ")\nLance o resultado do laudo no app" + (c.fck ? " (fck " + c.fck + " MPa)." : "."), tag: tag + "l" + n });
      });
    }
  }
  return msgs;
}

// compara com o último estado avisado: concretagem nova, remarcada, cancelada, laudo abaixo do fck
async function mudancasConcretagem(obra, hoje){
  const ref = db.collection("notificacoesEstado").doc(obra.id);
  const est = ((await ref.get()).data() || {}).conc || {};
  const novo = {}, msgs = [];
  (obra.concretagens||[]).forEach(c=>{
    if(!c || !c.id || !c.data) return;
    const quando = c.data + " " + (c.hora||""), baixo = abaixoFck(c);
    novo[c.id] = { q: quando, s: c.status, b: baixo };
    const a = est[c.id], tag = obra.id + "-conc-" + c.id + "-";
    const futura = diaUTC(c.data) >= hoje;
    if(c.status==="programada" && futura && (!a || a.s==="cancelada"))
      msgs.push({ titulo: obra.nome + ": concretagem " + (a ? "reprogramada" : "programada"), corpo: concResumo(obra, c) + "\n" + concQuando(c), tag: tag + "nova" });
    else if(c.status==="programada" && a && a.q !== quando && futura)
      msgs.push({ titulo: obra.nome + ": concretagem remarcada", corpo: concLocal(obra, c) + "\n" + (a.q.trim() ? concQuando({ data: a.q.slice(0,10), hora: a.q.slice(11).trim() }) + " → " : "") + concQuando(c), tag: tag + "rem" });
    else if(c.status==="cancelada" && a && a.s!=="cancelada")
      msgs.push({ titulo: obra.nome + ": concretagem cancelada", corpo: concLocal(obra, c) + " (" + concQuando(c) + ")", tag: tag + "canc" });
    if(baixo && !(a && a.b))
      msgs.push({ titulo: "⚠️ " + obra.nome + ": resistência abaixo do fck", corpo: concLocal(obra, c) + " (concretada " + fmt(c.data) + "): 28 dias = " + c.laudos[28] + " MPa, fck " + c.fck + " MPa.\nAcione o engenheiro responsável e o laboratório.", tag: tag + "fck" });
  });
  if(JSON.stringify(novo) !== JSON.stringify(est)) await ref.set({ conc: novo, concEm: Date.now() }, { merge: true });
  return msgs;
}

async function enviar(msgs){
  const snap = await db.collection("notificacoes").get();
  const regs = snap.docs.map(d=>({ ref: d.ref, token: d.data().token })).filter(r=>r.token);
  let enviadas = 0, removidos = 0;
  for(const m of msgs){
    for(let i=0;i<regs.length;i+=500){
      const lote = regs.slice(i, i+500);
      const r = await admin.messaging().sendEachForMulticast({
        tokens: lote.map(x=>x.token),
        data: { titulo: m.titulo, corpo: m.corpo.slice(0, 900), tag: m.tag || "", url: URL_APP },
        webpush: { headers: { Urgency: "high", TTL: "86400" } }
      });
      enviadas += r.successCount;
      await Promise.all(r.responses.map(async (resp, k)=>{
        const cod = resp.error && resp.error.code;
        if(cod === "messaging/registration-token-not-registered" || cod === "messaging/invalid-registration-token"){ removidos++; await lote[k].ref.delete().catch(()=>{}); }
      }));
    }
  }
  return { aparelhos: regs.length, enviadas, removidos };
}

functions.http("avisosDiarios", async (req, res)=>{
  try{
    if(req.query && req.query.teste){
      const r = await enviar([{ titulo: "FVS Obras – teste", corpo: "As notificações estão funcionando neste aparelho. ✅", tag: "teste" }]);
      res.json({ teste: true, ...r }); return;
    }
    const hoje = hojeSP();
    const obras = await db.collection("obras").get();
    const msgs = [];
    for(const d of obras.docs){
      const obra = Object.assign({ id: d.id }, d.data());
      if(Array.isArray(obra.concretagens) && obra.concretagens.length){
        try{ msgs.push(...await mudancasConcretagem(obra, hoje)); msgs.push(...await avisosConcretagem(obra, hoje)); }
        catch(e){ console.error("concretagens", obra.id, e); }
      }
      if(!obra.cronograma) continue;
      const rv = await avisoDeRevisao(obra);
      if(rv) msgs.push(rv);
      msgs.push(...avisosDaObra(obra, hoje));
    }
    const r = msgs.length ? await enviar(msgs) : { aparelhos: 0, enviadas: 0, removidos: 0 };
    console.log("avisos", msgs.length, JSON.stringify(r));
    res.json({ avisos: msgs.map(m=>m.titulo), ...r });
  }catch(e){
    console.error(e);
    res.status(500).send(String(e && e.message || e));
  }
});

// Chamada pelo app logo depois de salvar uma concretagem: confere a obra e avisa na hora.
// Aceita só usuários entrados no app (token do Firebase Auth); o conteúdo do aviso vem
// sempre do que está salvo na nuvem, nunca do pedido.
functions.http("avisoImediato", async (req, res)=>{
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  if(req.method === "OPTIONS"){ res.status(204).send(""); return; }
  try{
    const m = String(req.get("Authorization")||"").match(/^Bearer (.+)$/);
    if(!m){ res.status(401).send("sem token"); return; }
    await admin.auth().verifyIdToken(m[1]);
    const obraId = req.body && typeof req.body.obraId === "string" ? req.body.obraId : "";
    if(!/^[\w-]{1,80}$/.test(obraId)){ res.status(400).send("obra inválida"); return; }
    const d = await db.collection("obras").doc(obraId).get();
    if(!d.exists){ res.status(404).send("obra não encontrada"); return; }
    const obra = Object.assign({ id: d.id }, d.data());
    const msgs = await mudancasConcretagem(obra, hojeSP());
    const r = msgs.length ? await enviar(msgs) : { aparelhos: 0, enviadas: 0, removidos: 0 };
    res.json({ avisos: msgs.map(x=>x.titulo), ...r });
  }catch(e){
    console.error(e);
    res.status(e && e.code && String(e.code).startsWith("auth/") ? 401 : 500).send(String(e && e.message || e));
  }
});
