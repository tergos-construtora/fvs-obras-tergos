// Agenda de concretagens (procedimento Tergos "Preparação para concretagens").
// Cada obra guarda obra.concretagens = [{ id, peca, pavId, data, hora, metodo, volume,
// caminhoes, fck, slump, agregado, especial, concreteira, obs, status, checks:{id:true},
// cams:[{nf,slump,aceito,serie,local}], laudos:{5:"",12:"",28:""}, historico:[{de,para,em}] }].
// A data é a programada de verdade (a do Tempo x Caminho é só previsão). Os avisos (D-2,
// D-1 liberação, dia D, D+2 recolhimento, D+5/12/28 laudos) saem da rotina das 7h na nuvem;
// concretagem nova, remarcada ou cancelada gera aviso na hora (função avisoImediato).
const CONC_URL_AVISO = "https://southamerica-east1-fvs-obras-tergos.cloudfunctions.net/avisoImediato";
const CONC_FVS_LIBERACAO = ["FVS-10","FVS-11"];
const CONC_IDADES = [5,12,28];
const CONC_PECAS = ["Laje e vigas","Laje, vigas e pilares","Pilares","Escada","Blocos e cintas","Laje de piso","Reservatório","Muro de arrimo"];
// mesmas chaves usadas na função da nuvem (nuvem/avisos/index.js)
const CONC_CHECKS = {
  ag: [
    ["ag_eng", "Traço, volume e peças confirmados com o engenheiro responsável ou coordenação de obras"],
    ["ag_concreteira", "Concreteira agendada: volume, traço e data"],
    ["ag_bomba", "Bomba agendada", c=>c.metodo!=="convencional"],
    ["ag_sarraf", "Sarrafeamento, polimento ou cura química agendados (quando for o caso)"],
    ["ag_lab", c=>"Laboratório: moldes para corpos de prova agendados (" + concMoldes(c) + " moldes = " + concPorCaminhao(c) + " por caminhão" + (concPorCaminhao(c)===4 ? ", peça com pilares" : "") + ")"],
    ["ag_slump", "Kit slump solicitado (quando necessário)"],
    ["ag_vibr", "Locadora: DOIS vibradores solicitados (1 principal + 1 reserva)"]
  ],
  ver: [
    ["v_arm", "Posicionamento, quantidade e especificação das barras conforme o projeto de armação"],
    ["v_esp", "Espaçadores suficientes e posicionados conforme o cobrimento do projeto"],
    ["v_esperas", "Esperas dos pilares corretas e em quantidade (pilares que nascem ou mudam de seção)"],
    ["v_formas", "Dimensões e posicionamento das formas conferidos"],
    ["v_shafts", "Shafts posicionados e com as dimensões do projeto", null, "emb"],
    ["v_elet", "Mangueiramento de elétrica e telecom passado conforme o projeto", null, "emb"],
    ["v_hidr", "Tubulações e passagens hidráulicas e de incêndio previstas, fixadas e com emendas corretas", null, "emb"],
    ["v_caixas", "Caixas hexagonais e de passagem posicionadas e fixadas", null, "emb"],
    ["v_bandeja", "Esperas da linha de vida e ganchos da bandeja de proteção deixados (se houver no pavimento)", null, "emb"],
    ["v_spda", "Aterramento (SPDA): barras e grampos/clips executados conforme o projeto"],
    ["v_vibr", "Recebimento dos vibradores garantido"],
    ["v_slump", "Kit slump em perfeitas condições e de fácil acesso no canteiro"],
    ["v_itens", "Itens de montagem providenciados (espaçadores, arames, calços, grampos, madeira)"],
    ["v_projeto", "Projeto revisado e disponível na obra"]
  ],
  dia: [
    ["d_equipe", "Equipe ajustada e a postos com o mestre (sarrafeamento, carpintaria, vibração)"],
    ["d_caminhoes", "Bomba e primeiros caminhões a caminho; quantidade de caminhões confirmada"],
    ["d_utens", "Utensílios do slump test e moldes de corpos de prova organizados e em quantidade"],
    ["d_a4", "Cópia A4 do projeto de forma plotada para o mapeamento do concreto"]
  ]
};

function concGarantir(obra){ if(!Array.isArray(obra.concretagens)) obra.concretagens = []; return obra.concretagens; }
function concPorCaminhao(c){ return /pilar/i.test(c.peca || "") ? 4 : 3; }
function concMoldes(c){ return concPorCaminhao(c) * (Number(c.caminhoes) || 0); }
function concTexto(item, c){ return typeof item[1] === "function" ? item[1](c) : item[1]; }
function concItensValidos(grupo, c){ return CONC_CHECKS[grupo].filter(it=>!it[2] || it[2](c)); }
function concPav(obra, c){ return c.pavId ? obra.pavimentos.find(p=>p.id===c.pavId) || null : null; }
function concLocal(obra, c){ const p = concPav(obra, c); return (c.peca || "Concretagem") + (p ? " – " + p.nome : ""); }
function concQuando(c){ return cronoFmtDiaSemana(c.data) + (c.hora ? " · " + c.hora : ""); }
function concNum(v){ const n = parseFloat(String(v||"").replace(",", ".")); return isFinite(n) ? n : null; }

// FVS de armadura/forma/concretagem aplicadas no pavimento
function concFvsDoPavimento(obra, pav, codigos){
  const out = [];
  if(!pav) return out;
  if(!pav.unidades) pav.unidades = [];
  garantirEstrutura(pav);
  const add = (amb, rota)=>amb.fvsList.forEach(f=>{ if(codigos.includes(f.codigo)) out.push({ f, amb, rota, aprovada: statusAprovacao(f)==="aprovado", completa: fvsCompleto(f) }); });
  pav.ambientes.forEach(a=>add(a, {view:"ambiente", obraId:obra.id, pavId:pav.id, ambId:a.id}));
  pav.estrutura.forEach(cat=>cat.elementos.forEach(a=>add(a, {view:"ambiente", obraId:obra.id, pavId:pav.id, catId:cat.id, ambId:a.id})));
  pav.unidades.forEach(u=>u.ambientes.forEach(a=>add(a, {view:"ambiente", obraId:obra.id, pavId:pav.id, unidId:u.id, ambId:a.id})));
  return out;
}

function concPendencias(obra, c){
  const ch = c.checks || {}, out = [];
  const ag = concItensValidos("ag", c).filter(it=>!ch[it[0]]);
  const ver = concItensValidos("ver", c).filter(it=>!ch[it[0]]);
  if(ag.length) out.push(ag.length + (ag.length>1 ? " agendamentos pendentes" : " agendamento pendente"));
  const emb = ver.filter(it=>it[3]==="emb").length;
  if(emb) out.push("shafts e passagens embutidas: " + emb + (emb>1 ? " itens abertos" : " item aberto"));
  const outras = ver.length - emb;
  if(outras) out.push(outras + (outras>1 ? " verificações abertas" : " verificação aberta"));
  const pav = concPav(obra, c);
  if(pav){
    CONC_FVS_LIBERACAO.forEach(cod=>{
      const l = concFvsDoPavimento(obra, pav, [cod]);
      const nome = cod + " " + ((window.FVS_CATALOGO||[]).find(f=>f.codigo===cod)||{nome:""}).nome;
      if(!l.length) out.push(nome + " não aplicada no pavimento");
      else { const ap = l.filter(x=>x.aprovada).length; if(ap < l.length) out.push(nome + ": " + ap + " de " + l.length + " aprovadas"); }
    });
  }
  return out;
}

// data prevista no Tempo x Caminho para a estrutura deste pavimento
function concPrevisto(obra, c){
  if(!c.pavId || typeof cronoRevisaoAtual !== "function") return null;
  const rev = cronoRevisaoAtual(obra);
  if(!rev) return null;
  let melhor = null;
  rev.itens.forEach(it=>{
    if(!cronoNormalizar(it.nome).includes("estrutura")) return;
    it.pav.forEach(p=>{ const pav = cronoPavDaLinha(obra, p.l); if(pav && pav.id===c.pavId && (!melhor || p.i < melhor)) melhor = p.i; });
  });
  return melhor;
}

// avisos pendentes depois da concretagem (recolhimento e laudos)
function concPosPendentes(c){
  if(c.status !== "realizada") return [];
  const d = -cronoDiasAte(c.data), out = [];
  if(d >= 2 && !(c.checks||{}).lab_recolheu) out.push("solicitar recolhimento dos CPs ao laboratório");
  CONC_IDADES.forEach(n=>{ if(d >= n && !String((c.laudos||{})[n]||"").trim()) out.push("lançar laudo de " + n + " dias"); });
  return out;
}
function concAbaixoFck(c){
  const r = concNum((c.laudos||{})[28]), f = concNum(c.fck);
  return r!==null && f!==null && r < f;
}

function concSalvar(obra, avisar){
  saveDB(db);
  if(avisar) concAvisarAgora(obra.id);
}
// pede à nuvem para conferir a obra e avisar (nova, remarcada, cancelada, laudo abaixo do fck).
// Espera o envio da obra para a nuvem; se falhar, a rotina das 7h avisa do mesmo jeito.
function concAvisarAgora(obraId){
  const tentar = async ()=>{
    try{
      const { getApps } = await import("https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js");
      const { getAuth } = await import("https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js");
      const app = getApps()[0]; const u = app && getAuth(app).currentUser;
      if(!u) return;
      await fetch(CONC_URL_AVISO, { method:"POST", headers:{ "Content-Type":"application/json", "Authorization":"Bearer " + await u.getIdToken() }, body: JSON.stringify({ obraId }) });
    }catch(e){ console.warn("aviso imediato", e); }
  };
  setTimeout(tentar, 8000); setTimeout(tentar, 40000);
}

function concPill(texto, cor){ return `<span style="display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:10px;background:${cor};color:#fff;">${texto}</span>`; }
function concStatusHtml(obra, c){
  if(c.status==="cancelada") return concPill("Cancelada", "#888");
  if(c.status==="realizada") return concAbaixoFck(c) ? concPill("Concretada · 28 dias abaixo do fck", "var(--nc)") : concPill("Concretada", "var(--ok)");
  if(cronoDiasAte(c.data) < 0) return concPill("Data passou: marque como concretada ou remarque", "var(--chart-warning)");
  const p = concPendencias(obra, c);
  return p.length ? concPill(p.length + (p.length>1 ? " pendências" : " pendência"), "var(--chart-warning)") : concPill("Liberada", "var(--ok)");
}
function concOrdenar(lista){ return lista.slice().sort((a,b)=>(a.data+(a.hora||"")) < (b.data+(b.hora||"")) ? -1 : 1); }

// ---------- card na tela da obra ----------
function cardConcretagens(obra){
  const lista = concGarantir(obra);
  const card = document.createElement("div");
  card.className = "chart-card";
  const proximas = concOrdenar(lista.filter(c=>c.status==="programada"));
  const pos = concOrdenar(lista.filter(c=>concPosPendentes(c).length || (c.status==="realizada" && concAbaixoFck(c))));
  const linha = c=>{
    const d = cronoDiasAte(c.data);
    const quando = c.status!=="programada" ? "" : d===0 ? "Hoje" : d===1 ? "Amanhã" : d>1 ? "Em " + d + " dias" : "";
    const extra = c.status==="realizada" ? concPosPendentes(c).join(" · ") : (d===2 ? "Conferir shafts e passagens embutidas" : "");
    return `<div class="conc-item" data-id="${c.id}" style="cursor:pointer;border-left:4px solid var(--primary);padding:6px 10px;margin:8px 0;background:var(--bg);border-radius:6px;">
      <div style="font-size:12px;font-weight:700;color:${d<=2&&d>=0?"var(--chart-critical)":"var(--muted)"};">${quando ? quando + " · " : ""}${escapeHtml(concQuando(c))}</div>
      <div style="font-weight:600;">${escapeHtml(concLocal(obra, c))}${c.volume ? ` <span style="font-weight:400;color:var(--muted);">· ${escapeHtml(String(c.volume))} m³</span>` : ""}</div>
      <div style="margin-top:3px;">${concStatusHtml(obra, c)}${extra ? ` <span style="font-size:12px;color:var(--muted);">${escapeHtml(extra)}</span>` : ""}</div>
    </div>`;
  };
  card.innerHTML = `<h3>Concretagens</h3>
    ${proximas.length ? proximas.slice(0,4).map(linha).join("") : `<div class="empty" style="padding:8px;">Nenhuma concretagem programada.</div>`}
    ${pos.length ? `<div style="font-size:12px;font-weight:700;margin-top:10px;">Controle tecnológico</div>` + pos.slice(0,3).map(linha).join("") : ""}
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn primary" id="conc-nova" style="flex:1;">+ Programar concretagem</button>
      ${lista.length ? `<button class="btn primary" id="conc-todas" style="flex:1;">${icon('chevron')} Ver todas</button>` : ""}
    </div>`;
  card.querySelector("#conc-nova").onclick = ()=>concFormulario(obra, null);
  const bt = card.querySelector("#conc-todas"); if(bt) bt.onclick = ()=>go({ view:"concretagem", obraId: obra.id });
  card.querySelectorAll(".conc-item").forEach(el=>el.onclick = ()=>go({ view:"concretagem", obraId: obra.id, concId: el.dataset.id }));
  return card;
}

// ---------- formulário (programar / editar / remarcar) ----------
function concFormulario(obra, c){
  const novo = !c;
  const v = c || { metodo:"bombeado" };
  const opPav = obra.pavimentos.map(p=>`<option value="${p.id}" ${v.pavId===p.id?"selected":""}>${escapeHtml(p.nome)}</option>`).join("");
  openModal(`<button class="close-x" id="m-close">×</button>
    <h2>${novo ? "Programar concretagem" : "Editar concretagem"}</h2>
    <label>Peças a concretar</label><input id="cf-peca" list="cf-pecas" value="${escapeHtml(v.peca||"")}" placeholder="Ex.: Laje e vigas">
    <datalist id="cf-pecas">${CONC_PECAS.map(p=>`<option value="${escapeHtml(p)}">`).join("")}</datalist>
    <label>Pavimento</label><select id="cf-pav"><option value="">— sem pavimento —</option>${opPav}</select>
    <div style="display:flex;gap:8px;"><div style="flex:1;"><label>Data</label><input id="cf-data" type="date" value="${v.data||""}"></div>
      <div style="flex:1;"><label>Horário</label><input id="cf-hora" type="time" value="${v.hora||"07:00"}"></div></div>
    <label>Lançamento</label><select id="cf-metodo"><option value="bombeado" ${v.metodo!=="convencional"?"selected":""}>Bombeado</option><option value="convencional" ${v.metodo==="convencional"?"selected":""}>Convencional</option></select>
    <div style="display:flex;gap:8px;"><div style="flex:1;"><label>Volume (m³)</label><input id="cf-vol" inputmode="decimal" value="${escapeHtml(String(v.volume||""))}"></div>
      <div style="flex:1;"><label>Caminhões</label><input id="cf-cam" inputmode="numeric" value="${escapeHtml(String(v.caminhoes||""))}" placeholder="calcula"></div></div>
    <div style="display:flex;gap:8px;"><div style="flex:1;"><label>fck (MPa)</label><input id="cf-fck" inputmode="decimal" value="${escapeHtml(String(v.fck||""))}"></div>
      <div style="flex:1;"><label>Slump (cm)</label><input id="cf-slump" value="${escapeHtml(v.slump||"")}" placeholder="Ex.: 10 ± 2"></div></div>
    <label>Agregado</label><input id="cf-agr" value="${escapeHtml(v.agregado||"")}" placeholder="Ex.: brita 0 e 1">
    <label>Especificidade</label><input id="cf-esp" value="${escapeHtml(v.especial||"")}" placeholder="Polimento, desforma rápida, aditivo...">
    <label>Concreteira</label><input id="cf-conc" value="${escapeHtml(v.concreteira||"")}">
    <label>Observações</label><input id="cf-obs" value="${escapeHtml(v.obs||"")}">
    <p style="font-size:12px;color:var(--muted);">Antes de confirmar na concreteira, valide traço, volume e peças com o engenheiro responsável ou a coordenação de obras.</p>
    <button class="btn primary" id="cf-salvar">${novo ? "Programar" : "Salvar"}</button>`);
  document.getElementById("m-close").onclick = closeModal;
  const vol = document.getElementById("cf-vol"), cam = document.getElementById("cf-cam");
  vol.oninput = ()=>{ if(!cam.dataset.manual){ const n = concNum(vol.value); cam.value = n ? Math.ceil(n/8) : ""; } };
  cam.oninput = ()=>{ cam.dataset.manual = "1"; };
  if(v.caminhoes) cam.dataset.manual = "1";
  document.getElementById("cf-salvar").onclick = ()=>{
    const val = id=>document.getElementById(id).value.trim();
    if(!val("cf-data")){ alert("Informe a data da concretagem."); return; }
    if(!val("cf-peca")){ alert("Informe as peças a concretar."); return; }
    const alvo = c || { id: uid(), status:"programada", checks:{}, cams:[], laudos:{}, historico:[], criadoEm: Date.now() };
    const antes = c ? c.data + " " + (c.hora||"") : null;
    Object.assign(alvo, { peca: val("cf-peca"), pavId: val("cf-pav"), data: val("cf-data"), hora: val("cf-hora"), metodo: val("cf-metodo"),
      volume: val("cf-vol"), caminhoes: val("cf-cam") || (concNum(val("cf-vol")) ? String(Math.ceil(concNum(val("cf-vol"))/8)) : ""),
      fck: val("cf-fck"), slump: val("cf-slump"), agregado: val("cf-agr"), especial: val("cf-esp"), concreteira: val("cf-conc"), obs: val("cf-obs"), atualizadoEm: Date.now() });
    const depois = alvo.data + " " + (alvo.hora||"");
    if(c && antes !== depois){ (alvo.historico = alvo.historico || []).push({ de: antes, para: depois, em: Date.now() }); if(alvo.status!=="realizada") alvo.status = "programada"; }
    if(novo) concGarantir(obra).push(alvo);
    concSalvar(obra, novo || antes !== depois);
    closeModal();
    go({ view:"concretagem", obraId: obra.id, concId: alvo.id });
  };
}

// ---------- telas ----------
function renderConcretagem(app){
  const obra = getObra(route.obraId);
  if(!obra){ go({view:"obras"}); return; }
  const lista = concGarantir(obra);
  const c = route.concId ? lista.find(x=>x.id===route.concId) : null;
  if(route.concId && !c){ go({ view:"concretagem", obraId: obra.id }); return; }
  if(!c){
    app.appendChild(header("Concretagens", ()=>go({ view:"obra", obraId: obra.id })));
    const main = document.createElement("main");
    const bloco = (titulo, itens)=> itens.length ? `<h3 style="margin:14px 0 4px;font-size:15px;">${titulo}</h3>` + itens.map(x=>`<div class="conc-item chart-card" data-id="${x.id}" style="cursor:pointer;margin:8px 0;">
        <div style="font-size:12px;color:var(--muted);">${escapeHtml(concQuando(x))}</div>
        <div style="font-weight:600;">${escapeHtml(concLocal(obra, x))}${x.volume?` · ${escapeHtml(String(x.volume))} m³`:""}</div>
        <div style="margin-top:3px;">${concStatusHtml(obra, x)}</div></div>`).join("") : "";
    main.innerHTML = `<button class="btn primary" id="conc-nova" style="margin-top:0;">+ Programar concretagem</button>
      ${bloco("Programadas", concOrdenar(lista.filter(x=>x.status==="programada")))}
      ${bloco("Concretadas", concOrdenar(lista.filter(x=>x.status==="realizada")).reverse())}
      ${bloco("Canceladas", concOrdenar(lista.filter(x=>x.status==="cancelada")).reverse())}
      ${lista.length ? "" : `<div class="empty">Nenhuma concretagem ainda.</div>`}`;
    app.appendChild(main);
    main.querySelector("#conc-nova").onclick = ()=>concFormulario(obra, null);
    main.querySelectorAll(".conc-item").forEach(el=>el.onclick = ()=>go({ view:"concretagem", obraId: obra.id, concId: el.dataset.id }));
    return;
  }
  app.appendChild(header("Concretagem", ()=>go({ view:"concretagem", obraId: obra.id })));
  const main = document.createElement("main");
  app.appendChild(main);
  concDesenharDetalhe(obra, c, main);
}

function concChecklist(grupo, c, titulo, nota){
  const ch = c.checks || {};
  const itens = concItensValidos(grupo, c);
  const feitos = itens.filter(it=>ch[it[0]]).length;
  let html = `<div class="chart-card" style="margin-top:12px;"><h3>${titulo} <span style="font-weight:400;color:var(--muted);font-size:12px;">${feitos}/${itens.length}</span></h3>${nota ? `<p style="font-size:12px;color:var(--muted);margin:0 0 6px;">${nota}</p>` : ""}`;
  let grupoAtual = null;
  itens.forEach(it=>{
    if(it[3] !== grupoAtual){
      grupoAtual = it[3];
      if(grupoAtual==="emb") html += `<div style="font-size:12px;font-weight:700;color:var(--chart-critical);margin:8px 0 2px;">Shafts e passagens embutidas (lembrete 2 dias antes)</div>`;
      else if(grupoAtual===undefined && itens.some(x=>x[3])) html += `<div style="height:6px;"></div>`;
    }
    html += `<label style="display:flex;gap:10px;align-items:flex-start;margin:6px 0;font-weight:400;cursor:pointer;">
      <input type="checkbox" class="conc-ck" data-ck="${it[0]}" ${ch[it[0]]?"checked":""} style="width:20px;height:20px;flex:0 0 20px;margin:1px 0 0;">
      <span style="font-size:14px;${ch[it[0]]?"color:var(--muted);text-decoration:line-through;":""}">${escapeHtml(concTexto(it, c))}</span></label>`;
  });
  return html + `</div>`;
}

function concDesenharDetalhe(obra, c, main){
  const pav = concPav(obra, c);
  const d = cronoDiasAte(c.data);
  const prev = concPrevisto(obra, c);
  const pend = concPendencias(obra, c);
  const difPrev = prev ? Math.round((cronoData(c.data) - cronoData(prev))/86400000) : null;
  const cat = cod=>((window.FVS_CATALOGO||[]).find(f=>f.codigo===cod)||{nome:""}).nome;
  const fvs = concFvsDoPavimento(obra, pav, ["FVS-10","FVS-11","FVS-12"]);
  const dados = [["Lançamento", c.metodo==="convencional" ? "Convencional" : "Bombeado"], ["Volume", c.volume ? c.volume + " m³" : ""], ["Caminhões", c.caminhoes], ["fck", c.fck ? c.fck + " MPa" : ""],
    ["Slump", c.slump ? c.slump + " cm" : ""], ["Agregado", c.agregado], ["Especificidade", c.especial], ["Concreteira", c.concreteira], ["Obs.", c.obs]].filter(x=>x[1]);
  let html = `<div class="chart-card">
    <div style="font-size:13px;font-weight:700;color:${d>=0&&d<=2&&c.status==="programada"?"var(--chart-critical)":"var(--muted)"};">${escapeHtml(concQuando(c))}${c.status==="programada"&&d>=0 ? " · " + (d===0?"hoje":d===1?"amanhã":"em "+d+" dias") : ""}</div>
    <h2 style="margin:4px 0;">${escapeHtml(concLocal(obra, c))}</h2>
    <div>${concStatusHtml(obra, c)}</div>
    ${prev ? `<div style="font-size:12px;color:var(--muted);margin-top:6px;">Previsto no cronograma (estrutura): ${cronoFmt(prev,true)}${difPrev ? ` · <b style="color:${difPrev>0?"var(--chart-critical)":"var(--ok)"};">${difPrev>0?"+":""}${difPrev} dias</b>` : " · no prazo"}</div>` : ""}
    <div style="font-size:13px;margin-top:8px;">${dados.map(x=>`<div><span style="color:var(--muted);">${x[0]}:</span> ${escapeHtml(String(x[1]))}</div>`).join("")}</div>
    ${(c.historico||[]).length ? `<details style="margin-top:6px;font-size:12px;"><summary style="cursor:pointer;">Remarcada ${c.historico.length}x</summary>${c.historico.map(h=>`<div>• ${escapeHtml(h.de)} → ${escapeHtml(h.para)} <span style="color:var(--muted);">(${new Date(h.em).toLocaleDateString("pt-BR")})</span></div>`).join("")}</details>` : ""}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
      <button class="btn" id="cd-proc" style="flex:1 1 100%;border:1px solid var(--border);background:none;color:var(--text);">${icon('document')} Ver procedimento de concretagem</button>
      <button class="btn" id="cd-editar" style="flex:1;border:1px solid var(--primary);background:none;color:var(--primary);">${icon('pencil')} Editar / remarcar</button>
      ${c.status==="programada" ? `<button class="btn" id="cd-cancelar" style="flex:1;border:1px solid var(--nc);background:none;color:var(--nc);">Cancelar</button>` : `<button class="btn" id="cd-reabrir" style="flex:1;border:1px solid var(--line, #ccc);background:none;">Voltar para programada</button>`}
    </div></div>`;

  if(c.status==="programada"){
    html += `<div class="chart-card" style="margin-top:12px;border:2px solid ${pend.length?"var(--chart-warning)":"var(--ok)"};">
      <h3>Liberação (conferida no dia anterior)</h3>
      ${pend.length ? `<div style="font-size:14px;">${pend.map(p=>`<div>⚠️ ${escapeHtml(p)}</div>`).join("")}</div>` : `<div style="font-size:14px;color:var(--ok);font-weight:600;">✅ Agendamentos, verificações e FVS de armadura e forma em dia.</div>`}
      ${!pav ? `<div style="font-size:12px;color:var(--muted);margin-top:4px;">Escolha o pavimento para o app conferir as FVS de armadura e forma.</div>` : ""}</div>`;
  }
  let prep = concChecklist("ag", c, "1. Agendamentos", "Ao programar.") + concChecklist("ver", c, "2. Verificações", "Até 2 dias antes da concretagem.");

  prep += `<div class="chart-card" style="margin-top:12px;"><h3>FVS do pavimento</h3>${!pav ? `<div class="empty" style="padding:6px;">Sem pavimento escolhido.</div>` :
    ["FVS-10","FVS-11","FVS-12"].map(cod=>{
      const l = fvs.filter(x=>x.f.codigo===cod);
      return `<div style="margin:6px 0;"><b>${cod} ${escapeHtml(cat(cod))}</b>${cod==="FVS-12" ? ` <span style="font-size:11px;color:var(--muted);">(preencher no dia)</span>` : ""}
        ${l.length ? l.map((x,i)=>`<div class="cd-fvs" data-i="${fvs.indexOf(x)}" style="cursor:pointer;font-size:13px;margin:2px 0 2px 10px;color:var(--primary);">• ${escapeHtml(x.amb.nome||"")}: ${x.aprovada ? "✅ aprovada" : x.completa ? "aguardando aprovação" : "em preenchimento"}</div>`).join("")
          : `<div style="font-size:13px;margin-left:10px;color:var(--chart-critical);">não aplicada neste pavimento</div>`}</div>`;
    }).join("")}</div>`;

  prep += concChecklist("dia", c, "3. Dia da concretagem", "Logo pela manhã, com o mestre de obras.");
  html += c.status==="programada" ? prep : `<details style="margin-top:12px;"><summary style="cursor:pointer;font-weight:600;">Preparação (agendamentos, verificações, FVS e dia)</summary>${prep}</details>`;
  const cams = c.cams || [];
  html += `<div class="chart-card" style="margin-top:12px;"><h3>Caminhões recebidos <span style="font-weight:400;color:var(--muted);font-size:12px;">${cams.length}${c.caminhoes?" de "+escapeHtml(String(c.caminhoes)):""}</span></h3>
    <p style="font-size:12px;color:var(--muted);margin:0 0 6px;">Slump test em cada caminhão. Abaixo do pedido: o motorista ajusta até chegar ao slump pedido e o teste é repetido (a obra não informa quantidade de água). Mais fluido que o pedido: recusar e avisar a concreteira. ${concPorCaminhao(c)} corpos de prova por caminhão (3 em lajes e vigas, 4 em pilares), com a amostra tirada na metade da descarga.</p>
    ${cams.map((k,i)=>`<div style="border:1px solid var(--line,#ddd);border-radius:8px;padding:6px 8px;margin:6px 0;font-size:13px;">
      <div style="display:flex;justify-content:space-between;"><b>Caminhão ${i+1}</b><span>${k.aceito==="nao" ? `<span style="color:var(--nc);font-weight:700;">Recusado</span>` : `<span style="color:var(--ok);font-weight:700;">Aceito</span>`} <button class="cd-cam-del" data-i="${i}" style="border:none;background:none;cursor:pointer;">${icon('trash')}</button></span></div>
      <div>NF ${escapeHtml(k.nf||"—")} · slump ${escapeHtml(k.slump||"—")} cm · CPs série ${escapeHtml(k.serie||"—")}</div>${k.local?`<div style="color:var(--muted);">Lançado em: ${escapeHtml(k.local)}</div>`:""}</div>`).join("")}
    <button class="btn primary" id="cd-cam-add" style="margin-top:6px;">+ Registrar caminhão</button>
    ${c.status==="programada" ? `<button class="btn primary" id="cd-realizada" style="background:var(--ok);">✔ Marcar como concretada</button>` : ""}</div>`;

  if(c.status==="realizada"){
    const ch = c.checks || {}, dd = -d;
    html += `<div class="chart-card" style="margin-top:12px;"><h3>4. Controle tecnológico</h3>
      <label style="display:flex;gap:10px;align-items:flex-start;margin:6px 0;font-weight:400;cursor:pointer;">
        <input type="checkbox" class="conc-ck" data-ck="lab_recolheu" ${ch.lab_recolheu?"checked":""} style="width:20px;height:20px;flex:0 0 20px;margin:1px 0 0;">
        <span style="font-size:14px;">Laboratório recolheu os corpos de prova (pedir no mínimo 2 dias após a moldagem · ${cronoFmt(cronoIso(new Date(cronoData(c.data).getTime()+2*86400000)))})</span></label>
      ${CONC_IDADES.map(n=>{ const dt = cronoIso(new Date(cronoData(c.data).getTime()+n*86400000)); return `<div style="display:flex;gap:8px;align-items:center;margin:6px 0;">
        <span style="flex:1;font-size:14px;">Rompimento ${n} dias <span style="color:var(--muted);font-size:12px;">(${cronoFmt(dt)})</span></span>
        <input class="cd-laudo" data-n="${n}" inputmode="decimal" value="${escapeHtml(String((c.laudos||{})[n]||""))}" placeholder="${dd>=n?"MPa":"—"}" style="width:90px;margin:0;"> <span style="font-size:12px;">MPa</span></div>`; }).join("")}
      ${concAbaixoFck(c) ? `<div style="color:var(--nc);font-weight:700;margin-top:6px;">⚠️ Resistência aos 28 dias (${escapeHtml(String(c.laudos[28]))} MPa) abaixo do fck ${escapeHtml(String(c.fck))} MPa. Acione o engenheiro responsável e o laboratório.</div>` : ""}
      ${c.fck ? "" : `<div style="font-size:12px;color:var(--muted);">Informe o fck em "Editar" para o app comparar os laudos.</div>`}</div>`;
  }
  html += `<button class="btn ghost" id="cd-excluir" style="margin-top:16px;">${icon('trash')} Excluir concretagem</button>`;
  main.innerHTML = html;

  const redesenhar = ()=>{ const y = window.scrollY; concDesenharDetalhe(obra, c, main); window.scrollTo(0, y); };
  main.querySelectorAll(".conc-ck").forEach(el=>el.onchange = ()=>{ c.checks = c.checks || {}; c.checks[el.dataset.ck] = el.checked; c.atualizadoEm = Date.now(); concSalvar(obra, false); redesenhar(); });
  main.querySelectorAll(".cd-fvs").forEach(el=>el.onclick = ()=>go(fvs[+el.dataset.i].rota));
  main.querySelectorAll(".cd-laudo").forEach(el=>el.onchange = ()=>{ c.laudos = c.laudos || {}; c.laudos[el.dataset.n] = el.value.trim(); c.atualizadoEm = Date.now(); concSalvar(obra, el.dataset.n==="28"); redesenhar(); });
  main.querySelectorAll(".cd-cam-del").forEach(el=>el.onclick = (e)=>{ e.stopPropagation(); if(!confirm("Excluir o registro deste caminhão?")) return; c.cams.splice(+el.dataset.i, 1); concSalvar(obra, false); redesenhar(); });
  main.querySelector("#cd-editar").onclick = ()=>concFormulario(obra, c);
  const bp = main.querySelector("#cd-proc"); if(bp) bp.onclick = ()=>go({ view:"procedimento", procId:"concretagem", voltar:{ view:"concretagem", obraId: obra.id, concId: c.id } });
  const bc = main.querySelector("#cd-cancelar"); if(bc) bc.onclick = ()=>{ if(!confirm("Cancelar esta concretagem? Todos serão avisados.\n\nLembre de cancelar também na concreteira, dentro do prazo dela.")) return; c.status = "cancelada"; c.atualizadoEm = Date.now(); concSalvar(obra, true); redesenhar(); };
  const br = main.querySelector("#cd-reabrir"); if(br) br.onclick = ()=>{ c.status = "programada"; c.atualizadoEm = Date.now(); concSalvar(obra, true); redesenhar(); };
  const bz = main.querySelector("#cd-realizada"); if(bz) bz.onclick = ()=>{ if(!confirm("Marcar como concretada em " + cronoFmt(c.data, true) + "? A partir daí o app lembra do recolhimento dos CPs e dos laudos de 5, 12 e 28 dias.")) return; c.status = "realizada"; c.atualizadoEm = Date.now(); concSalvar(obra, false); redesenhar(); };
  main.querySelector("#cd-cam-add").onclick = ()=>concCaminhao(obra, c, redesenhar);
  main.querySelector("#cd-excluir").onclick = ()=>{ if(!confirm("Excluir esta concretagem e todos os registros dela?")) return; obra.concretagens = obra.concretagens.filter(x=>x!==c); obra.concExcluidas = Array.from(new Set([].concat(obra.concExcluidas || [], [c.id]))); concSalvar(obra, false); go({ view:"concretagem", obraId: obra.id }); };
}

function concCaminhao(obra, c, depois){
  const n = (c.cams||[]).length + 1;
  openModal(`<button class="close-x" id="m-close">×</button><h2>Caminhão ${n}</h2>
    <label>Nota fiscal</label><input id="ck-nf" inputmode="numeric">
    <label>Slump medido (cm)</label><input id="ck-slump" inputmode="decimal">
    <label>Resultado</label><select id="ck-aceito"><option value="sim">Aceito</option><option value="nao">Recusado (mais fluido que o pedido)</option></select>
    <label>Série dos corpos de prova (${concPorCaminhao(c)} moldes)</label><input id="ck-serie" value="${String(n).padStart(2,"0")}">
    <label>Onde foi lançado (mapeamento)</label><input id="ck-local" placeholder="Ex.: vigas V1 a V6 e laje L1">
    <button class="btn primary" id="ck-salvar">Registrar</button>`);
  document.getElementById("m-close").onclick = closeModal;
  document.getElementById("ck-salvar").onclick = ()=>{
    const val = id=>document.getElementById(id).value.trim();
    (c.cams = c.cams || []).push({ nf: val("ck-nf"), slump: val("ck-slump"), aceito: val("ck-aceito"), serie: val("ck-serie"), local: val("ck-local"), em: Date.now() });
    c.atualizadoEm = Date.now();
    concSalvar(obra, false);
    closeModal();
    depois();
  };
}
