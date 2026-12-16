// Cronograma da obra (Tempo x Caminho / linha de balanço).
// Lê o PDF do cronograma (modelo da Tergos: grade de pavimentos x semanas como imagem, com
// as linhas coloridas de cada serviço e as barras/caixas de texto desenhadas por cima),
// calcula em que semana cada serviço chega a cada pavimento, liga os serviços às FVS e
// mostra as próximas etapas. Cada nova revisão do cronograma é importada do mesmo jeito; o
// app guarda o histórico e mostra o que mudou.
//
// Dados em obra.cronograma:
//   molde: { mesInicial:"2026-02", linhas:[pavimentos de cima p/ baixo], linhasEntrega:[...], vinculos:{linha: pavId} }
//   nomes: { chaveDaLinha: "Nome do serviço" }   (chave = cor + "-t" se tracejada + "#ordem")
//   fvs:   { nomeNormalizado: ["FVS-18", ...] }  (só quando alguém ajusta à mão; senão vale a sugestão automática)
//   revisoes: [{ id, nome, data, arquivo, itens:[{ chave, nome, tipo:"linha"|"barra", cor, desce, pav:[{l, i, f}] }], entregas:[{apto, i, f, nome}] }]
//   atual: id da revisão em uso

const CRONO_DIAS_AVISO = [7, 3];

const CRONO_MOLDE_PADRAO = {
  mesInicial: "2026-02",
  linhas: ["Laje Elevada","Caixa d'água","11º Pavto - Cob. Linear","10º Pavto - 2º Duplex","9º Pavto - 1º Duplex","8º Pavto","7º Pavto","6º Pavto","5º Pavto","4º Pavto","3º Pavto","2º Pavto - Privativa","1º Pavto - Térreo","Rampa 1ºSS - Térreo","1º Subsolo - Garagem","Rampa 2ºSS - 1ºSS","2º Subsolo - Garagem","Fundação Rasa","Fundação Profunda","Demolição/Terraplenagem"],
  linhasEntrega: ["Apto 1000","Apto 902","Apto 901","Apto 802","Apto 801","Apto 702","Apto 701","Apto 602","Apto 601","Apto 502","Apto 501","Apto 402","Apto 401","Apto 302","Apto 301","Apto 202","Apto 201","Pilotis - Térreo","1º Subsolo - Garagem","2º SS Garagem / Quintal"],
  linhasGerais: ["Fundação Rasa","Fundação Profunda","Demolição/Terraplenagem"],
  vinculos: {}
};

// Nomes das linhas do cronograma do Quintais (as cores se mantêm em todas as revisões).
const CRONO_NOMES_PADRAO = {
  "163e64#1": "Estrutura",
  "ff0000#1": "Alvenaria",
  "00b050#1": "Encunhamento, chapisco, mestra e reboco",
  "ffc000#1": "Tubulação elétrica, hidráulica, ar-condicionado e contramarco",
  "00b0f0#1": "Gesso liso parede e teto",
  "7030a0#1": "Gás, contrapiso, impermeabilização polimérica e shaft",
  "275317#1": "Revestimento interno porcelanato",
  "ff0000#2": "Forro de gesso",
  "0070c0#1": "Emassamento e pintura",
  "d86ecc#1": "Bancadas e louças",
  "7030a0-t#1": "Marco PCF e gesso da escada",
  "ff0000-t#1": "Prumada de incêndio, corrimão e shaft do hall",
  "80350e-t#1": "Portas de vidro, madeira e vinílico"
};

// Sugestão automática de FVS pelo nome do serviço (palavras-chave, sem acento e minúsculas).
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

function cronoNormalizar(t){
  return String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ +/g," ").trim();
}
function cronoFvsSugeridas(nome){
  const n = cronoNormalizar(nome);
  const out = [];
  CRONO_REGRAS_FVS.forEach(([chave, codigos])=>{ if(n.includes(chave)) codigos.forEach(c=>{ if(!out.includes(c)) out.push(c); }); });
  return out.sort();
}
function cronoFvsDoServico(crono, nome){
  const n = cronoNormalizar(nome);
  if(crono && crono.fvs && crono.fvs[n]) return crono.fvs[n];
  return cronoFvsSugeridas(nome);
}

function cronoGarantir(obra){
  if(!obra.cronograma) obra.cronograma = { molde: JSON.parse(JSON.stringify(CRONO_MOLDE_PADRAO)), nomes: Object.assign({}, CRONO_NOMES_PADRAO), fvs:{}, revisoes:[], atual:null };
  const c = obra.cronograma;
  if(!c.molde) c.molde = JSON.parse(JSON.stringify(CRONO_MOLDE_PADRAO));
  if(!c.molde.vinculos) c.molde.vinculos = {};
  if(!c.molde.linhasGerais) c.molde.linhasGerais = CRONO_MOLDE_PADRAO.linhasGerais.slice();
  if(!c.nomes) c.nomes = {};
  if(!c.fvs) c.fvs = {};
  if(!c.revisoes) c.revisoes = [];
  return c;
}
function cronoRevisaoAtual(obra){
  const c = obra.cronograma;
  if(!c || !c.revisoes || !c.revisoes.length) return null;
  return c.revisoes.find(r=>r.id===c.atual) || c.revisoes[c.revisoes.length-1];
}

// ---------- datas ----------
function cronoIso(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function cronoData(iso){ const [a,m,d] = iso.split("-").map(Number); return new Date(a, m-1, d); }
function cronoFmt(iso, comAno){
  const d = cronoData(iso);
  return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0")+(comAno? "/"+String(d.getFullYear()).slice(2) : "");
}
function cronoFmtDiaSemana(iso){
  const dias = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
  return dias[cronoData(iso).getDay()]+", "+cronoFmt(iso);
}
function cronoHoje(){ const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function cronoDiasAte(iso){ return Math.round((cronoData(iso) - cronoHoje())/86400000); }
// Semana k (a partir do mês inicial): 4 semanas por mês, começando nos dias 1, 8, 15 e 22.
function cronoSemanaInicio(mesInicial, k){
  const [a,m] = mesInicial.split("-").map(Number);
  return new Date(a, m-1+Math.floor(k/4), 1+7*(k%4));
}
function cronoSemanaFim(mesInicial, k){
  const d = cronoSemanaInicio(mesInicial, k);
  if(k%4===3){ return new Date(d.getFullYear(), d.getMonth()+1, 0); } // 4ª semana vai até o fim do mês
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()+6);
}
const CRONO_MESES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
function cronoNomeMes(mesInicial, mi){
  const [a,m] = mesInicial.split("-").map(Number);
  const d = new Date(a, m-1+mi, 1);
  return CRONO_MESES[d.getMonth()]+"/"+String(d.getFullYear()).slice(2);
}

// ---------- leitura do PDF ----------
function cronoAgrupar(valores, folga){
  const out = []; let ant = -1e9;
  valores.forEach(v=>{ if(v-ant>folga) out.push(v); ant = v; });
  return out;
}
function cronoMultiplicar(m, n){
  return [m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1], m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3], m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5]];
}
function cronoHex(cor){
  if(!cor) return null;
  if(typeof cor==="string") return cor.replace("#","").toLowerCase();
  const v = Array.from(cor).slice(0,3).map(x=>Math.round(x<=1 && Array.from(cor).every(y=>y<=1) ? x*255 : x));
  return v.map(x=>Math.max(0,Math.min(255,x)).toString(16).padStart(2,"0")).join("");
}

async function cronoLerPdf(buf, molde){
  const pdfjsLib = await carregarPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const page = await pdf.getPage(1);
  const larguraPt = page.view[2]-page.view[0];
  const escala = Math.min(100/72, 6000/larguraPt);
  const vp = page.getViewport({ scale: escala });
  const W = Math.ceil(vp.width), H = Math.ceil(vp.height);

  // 1) Grade: renderiza a página e procura as linhas pretas da tabela.
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff"; ctx.fillRect(0,0,W,H);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const px = ctx.getImageData(0,0,W,H).data;
  const lum = (x,y)=>{ const i=(y*W+x)*4; return (px[i]*3+px[i+1]*6+px[i+2])/10; };

  // linhas horizontais, olhando uma faixa estreita perto da borda esquerda da tabela
  // (coluna dos nomes dos pavimentos, onde não há linhas nem barras por cima)
  let xEsq = 0;
  for(let x=0; x<W/3; x++){ let esc=0; for(let y=0;y<H;y+=2) if(lum(x,y)<100) esc++; if(esc > H/2*0.6){ xEsq = x; break; } }
  const verticais = [];
  for(let x=0; x<W; x++){
    let esc=0, tot=0;
    for(let y=Math.floor(H*0.3); y<H*0.95; y+=2){ tot++; if(lum(x,y)<100) esc++; }
    if(esc/tot > 0.6) verticais.push(x);
  }
  const vx = cronoAgrupar(verticais, 2);
  if(vx.length < 6) throw new Error("não encontrei a grade do cronograma neste PDF");
  // Meses = sequências de linhas verticais igualmente espaçadas.
  const difs = vx.slice(1).map((x,i)=>x-vx[i]).sort((a,b)=>a-b);
  const passo = difs[Math.floor(difs.length/2)];
  const blocos = []; let atual = [vx[0]];
  for(let i=1;i<vx.length;i++){
    if(Math.abs((vx[i]-vx[i-1]) - passo) <= Math.max(3, passo*0.04)) atual.push(vx[i]);
    else { if(atual.length>1) blocos.push(atual); atual = [vx[i]]; }
  }
  if(atual.length>1) blocos.push(atual);
  blocos.sort((a,b)=>b.length-a.length);
  const principal = blocos[0];
  const entregaBloco = blocos.slice(1).filter(b=>b[0]>principal[principal.length-1]).sort((a,b)=>a[0]-b[0])[0] || null;
  const xColNomes = Math.max(xEsq+3, principal[0]-12);
  const horizontais = [];
  for(let y=0; y<H; y++){
    let esc=0, tot=0;
    for(let x=xEsq+4; x<xColNomes; x++){ tot++; if(lum(x,y)<120) esc++; }
    if(tot && esc/tot > 0.6) horizontais.push(y);
  }
  const hy = cronoAgrupar(horizontais, 2);
  const nLinhas = molde.linhas.length;
  if(hy.length < nLinhas+1) throw new Error("o cronograma tem menos linhas de pavimento ("+(hy.length-1)+") do que o molde ("+nLinhas+")");
  const faixas = hy.slice(hy.length-nLinhas-1); // as últimas N linhas da tabela são os pavimentos
  const nMeses = principal.length-1;

  const semanaDeX = (x, bloco, offsetMeses)=>{
    if(x < bloco[0]-2 || x > bloco[bloco.length-1]+2) return null;
    let mi = 0;
    while(mi < bloco.length-2 && x >= bloco[mi+1]) mi++;
    const w = Math.max(0, Math.min(3, Math.floor((x - bloco[mi]) / ((bloco[mi+1]-bloco[mi])/4))));
    return (offsetMeses+mi)*4 + w;
  };

  // 2) Desenhos vetoriais: linhas coloridas (serviços) e retângulos preenchidos (barras).
  const ol = await page.getOperatorList();
  const OPS = pdfjsLib.OPS;
  let est = { ctm:[1,0,0,1,0,0], traco:null, preench:null, tracejado:false };
  const pilha = [];
  let caminho = null;
  const linhasDesenho = [], retangulos = [];
  const paraTela = (x,y)=>{ const m = est.ctm; const X = m[0]*x+m[2]*y+m[4], Y = m[1]*x+m[3]*y+m[5]; return vp.convertToViewportPoint(X, Y); };
  for(let i=0;i<ol.fnArray.length;i++){
    const fn = ol.fnArray[i], a = ol.argsArray[i];
    if(fn===OPS.save){ pilha.push(Object.assign({}, est)); }
    else if(fn===OPS.restore){ if(pilha.length) est = pilha.pop(); }
    else if(fn===OPS.transform){ est.ctm = cronoMultiplicar(est.ctm, a); }
    else if(fn===OPS.setStrokeRGBColor || fn===OPS.setStrokeColor){ est.traco = cronoHex(a); }
    else if(fn===OPS.setFillRGBColor || fn===OPS.setFillColor){ est.preench = cronoHex(a); }
    else if(fn===OPS.setDash){ est.tracejado = !!(a && a[0] && a[0].length); }
    else if(fn===OPS.constructPath){
      const ops = a[0], co = a[1];
      const pts = []; let j = 0;
      ops.forEach(op=>{
        if(op===OPS.moveTo || op===OPS.lineTo){ pts.push(paraTela(co[j],co[j+1])); j+=2; }
        else if(op===OPS.curveTo){ pts.push(paraTela(co[j+4],co[j+5])); j+=6; }
        else if(op===OPS.curveTo2 || op===OPS.curveTo3){ pts.push(paraTela(co[j+2],co[j+3])); j+=4; }
        else if(op===OPS.rectangle){ const [x,y,w,h]=[co[j],co[j+1],co[j+2],co[j+3]]; pts.push(paraTela(x,y), paraTela(x+w,y), paraTela(x+w,y+h), paraTela(x,y+h)); j+=4; }
      });
      caminho = pts;
    }
    else if(fn===OPS.stroke || fn===OPS.closeStroke){
      if(caminho && caminho.length>1 && est.traco && est.traco!=="000000" && est.traco!=="ffffff")
        linhasDesenho.push({ cor: est.traco, tracejada: est.tracejado, pts: caminho });
      caminho = null;
    }
    else if(fn===OPS.fill || fn===OPS.eoFill || fn===OPS.fillStroke || fn===OPS.eoFillStroke){
      if(caminho && caminho.length>2 && est.preench && est.preench!=="000000" && est.preench!=="ffffff"){
        const xs = caminho.map(p=>p[0]), ys = caminho.map(p=>p[1]);
        const r = { x0:Math.min(...xs), x1:Math.max(...xs), y0:Math.min(...ys), y1:Math.max(...ys), cor: est.preench, textos: [] };
        if(r.x1-r.x0 > 4 && r.y1-r.y0 > 4 && (r.x1-r.x0) < W*0.8) retangulos.push(r);
      }
      caminho = null;
    }
    else if(fn===OPS.endPath){ caminho = null; }
  }

  // textos (nomes das barras)
  const tc = await page.getTextContent();
  const vistosTxt = [];
  tc.items.forEach(it=>{
    const s = (it.str||"").trim(); if(!s) return;
    const t = it.transform, lu = Math.hypot(t[0],t[1])||1, lv = Math.hypot(t[2],t[3])||1;
    const ux = t[0]/lu, uy = t[1]/lu, wx = t[2]/lv, wy = t[3]/lv, w = it.width||0, h = it.height||0;
    const [x,y] = vp.convertToViewportPoint(t[4] + ux*w/2 + wx*h/3, t[5] + uy*w/2 + wy*h/3);
    if(vistosTxt.some(v=>v.s===s && Math.abs(v.x-x)<4 && Math.abs(v.y-y)<4)) return;
    vistosTxt.push({ s, x, y });
    const girado = Math.abs(uy) > Math.abs(ux);
    const alturaPx = h*escala;
    const dentro = retangulos.filter(r=>x>=r.x0-1 && x<=r.x1+1 && y>=r.y0-1 && y<=r.y1+1).sort((p,q)=>(p.x1-p.x0)*(p.y1-p.y0)-(q.x1-q.x0)*(q.y1-q.y0))[0];
    if(dentro) dentro.textos.push({ x, y, s, girado, alturaPx });
  });

  const faixa = (idx)=>[faixas[idx], faixas[idx+1]];
  const dataI = (k)=>cronoIso(cronoSemanaInicio(molde.mesInicial, k));
  const dataF = (k)=>cronoIso(cronoSemanaFim(molde.mesInicial, k));

  // 3) Serviços em linha: em que semana a linha passa por cada pavimento.
  const contagem = {};
  const ordenadas = linhasDesenho.map(l=>Object.assign(l, { xmin: Math.min(...l.pts.map(p=>p[0])) })).sort((a,b)=>a.xmin-b.xmin);
  const itens = [];
  ordenadas.forEach(l=>{
    const base = l.cor + (l.tracejada?"-t":"");
    contagem[base] = (contagem[base]||0)+1;
    const chave = base+"#"+contagem[base];
    const pav = [];
    for(let r=0;r<nLinhas;r++){
      const [yt, yb] = faixa(r);
      const t = yt+1.5, b = yb-1.5;
      const mt = yt+(yb-yt)*0.3, mb = yb-(yb-yt)*0.3;
      const passaNoMiolo = l.pts.some((p0,s)=>{ const p1 = l.pts[s+1]; if(!p1) return false; return Math.max(p0[1],p1[1]) >= mt && Math.min(p0[1],p1[1]) <= mb; });
      if(!passaNoMiolo) continue;
      const xsDentro = [];
      for(let s=0;s<l.pts.length-1;s++){
        const [x1,y1] = l.pts[s], [x2,y2] = l.pts[s+1];
        const ymin = Math.min(y1,y2), ymax = Math.max(y1,y2);
        if(ymax < t || ymin > b) continue;
        const naFaixa = (y)=> y1===y2 ? [x1,x2] : [x1+(x2-x1)*(y-y1)/(y2-y1)];
        if(y1>=t && y1<=b) xsDentro.push(x1);
        if(y2>=t && y2<=b) xsDentro.push(x2);
        if(y1!==y2){ [t,b].forEach(y=>{ if(y>=ymin && y<=ymax) xsDentro.push(...naFaixa(y)); }); }
      }
      if(!xsDentro.length) continue;
      const ki = semanaDeX(Math.min(...xsDentro), principal, 0), kf = semanaDeX(Math.max(...xsDentro), principal, 0);
      if(ki===null || kf===null) continue;
      pav.push({ l: molde.linhas[r], i: dataI(ki), f: dataF(kf) });
    }
    if(!pav.length) return;
    // sobe (pavimento de baixo primeiro) ou desce (de cima para baixo)?
    const topo = pav[0], fundo = pav[pav.length-1];
    itens.push({ chave, tipo:"linha", cor:l.cor, tracejada:l.tracejada, desce: topo.i < fundo.i, pav: pav.reverse() });
  });

  // 4) Barras (retângulos com texto) dentro da área principal e, à parte, as entregas.
  const barrasPorNome = {};
  const entregas = [];
  retangulos.forEach(r=>{
    const girados = r.textos.length && r.textos.every(t=>t.girado);
    const ord = girados ? r.textos.sort((a,b)=>(a.x-b.x)||(b.y-a.y)) : r.textos.sort((a,b)=>(a.y-b.y)||(a.x-b.x));
    const nome = ord.reduce((acc,t,idx,arr)=>{
      if(idx===0) return t.s;
      const ant = arr[idx-1];
      const salto = girados ? Math.abs(t.x-ant.x) : Math.abs(t.y-ant.y);
      const mesmaLinha = salto <= 3;
      const paragrafo = salto > Math.max(ant.alturaPx||10, 8)*1.6;
      return acc + (mesmaLinha ? " " : paragrafo ? " / " : " ") + t.s;
    }, "").replace(/ +/g," ").replace(/ ?\/ ?/g," / ").replace(/( \/ )+/g," / ").trim();
    const linhasR = [];
    for(let k=0;k<nLinhas;k++){
      const [yt,yb] = faixa(k);
      const sobre = Math.min(yb, r.y1) - Math.max(yt, r.y0);
      if(sobre >= (yb-yt)*0.45) linhasR.push(k);
    }
    if(!linhasR.length) return;
    const naEntrega = entregaBloco && r.x0 >= entregaBloco[0]-2;
    if(naEntrega){
      const ki = semanaDeX(r.x0+1, entregaBloco, nMeses), kf = semanaDeX(r.x1-1, entregaBloco, nMeses);
      if(ki===null || kf===null) return;
      linhasR.forEach(k=>entregas.push({ apto: (molde.linhasEntrega||[])[k] || ("Linha "+(k+1)), i: dataI(ki), f: dataF(kf), nome }));
      return;
    }
    if(!nome) return;
    const ki = semanaDeX(r.x0+1, principal, 0), kf = semanaDeX(r.x1-1, principal, 0);
    if(ki===null || kf===null) return;
    const chave = "barra:"+cronoNormalizar(nome);
    if(!barrasPorNome[chave]) barrasPorNome[chave] = { chave, tipo:"barra", nome, cor:r.cor, pav:[] };
    linhasR.forEach(k=>barrasPorNome[chave].pav.push({ l: molde.linhas[k], i: dataI(ki), f: dataF(kf) }));
  });
  Object.values(barrasPorNome).forEach(b=>{ b.pav.sort((p,q)=>p.i<q.i?-1:p.i>q.i?1:0); itens.push(b); });

  return { itens, entregas, nMeses, nMesesEntrega: entregaBloco ? entregaBloco.length-1 : 0, linhasEncontradas: hy.length-1 };
}

// ---------- comparação entre revisões ----------
function cronoComparar(antiga, nova){
  const mudancas = [];
  if(!antiga) return mudancas;
  const mapa = {};
  const chaves = (rev)=>{ const out = {}, cont = {}; rev.itens.forEach(it=>it.pav.slice().sort((a,b)=>a.i<b.i?-1:a.i>b.i?1:0).forEach(p=>{ const b = cronoNormalizar(it.nome)+"|"+p.l; cont[b] = (cont[b]||0)+1; out[b+"|"+cont[b]] = p; })); return out; }; Object.assign(mapa, chaves(antiga)); const novas = chaves(nova);
  const vistos = new Set();
  nova.itens.forEach(it=>it.pav.forEach(p=>{
    const k = Object.keys(novas).find(x=>novas[x]===p); vistos.add(k);
    const v = mapa[k];
    if(!v) mudancas.push({ tipo:"novo", nome:it.nome, l:p.l, i:p.i });
    else if(v.i!==p.i){ const dias = Math.round((cronoData(p.i)-cronoData(v.i))/86400000); mudancas.push({ tipo:"data", nome:it.nome, l:p.l, de:v.i, para:p.i, dias }); }
  }));
  Object.keys(mapa).forEach(k=>{ if(!vistos.has(k)){ const [n,l] = k.split("|"); const it = antiga.itens.find(x=>cronoNormalizar(x.nome)===n); mudancas.push({ tipo:"removido", nome: it?it.nome:n, l, i: mapa[k].i }); } });
  return mudancas.sort((a,b)=>Math.abs(b.dias||0)-Math.abs(a.dias||0));
}

// ---------- pavimentos do app x linhas do cronograma ----------
function cronoAssinatura(t){
  const n = cronoNormalizar(t);
  const num = (n.match(/[0-9]+/)||[""])[0];
  let tipo = "pav";
  if(n.includes("subsolo") || n.includes("ss ")) tipo = "ss";
  if(n.includes("rampa")) tipo = "rampa";
  if(n.includes("terreo") && !num) tipo = "terreo";
  if(n.includes("caixa")) tipo = "caixa";
  if(n.includes("laje")) tipo = "laje";
  if(n.includes("cobertura") && !num) tipo = "cob";
  if(n.includes("funda")) tipo = "fund";
  if(n.includes("demoli")) tipo = "demol";
  return tipo+":"+num;
}
function cronoPavDaLinha(obra, linha){
  const c = obra.cronograma;
  const id = c && c.molde && c.molde.vinculos && c.molde.vinculos[linha];
  if(id === "") return null;
  if(id) return obra.pavimentos.find(p=>p.id===id) || null;
  const ass = cronoAssinatura(linha);
  if(ass.endsWith(":")) return null;
  return obra.pavimentos.find(p=>cronoAssinatura(p.nome)===ass) || null;
}
function cronoStatusFvs(obra, linha, codigos){
  const pav = cronoPavDaLinha(obra, linha);
  if(!pav || !codigos.length) return null;
  const insts = todosAmbientesDoPavimento(pav).flatMap(a=>a.fvsList).filter(f=>codigos.includes(f.codigo));
  return { pav, total: insts.length, completas: insts.filter(fvsCompleto).length, aprovadas: insts.filter(f=>statusAprovacao(f)==="aprovado").length };
}

// ---------- próximas etapas ----------
function cronoProximas(obra, dias){
  const rev = cronoRevisaoAtual(obra);
  if(!rev) return [];
  const out = [];
  rev.itens.forEach(it=>it.pav.forEach(p=>{
    const d = cronoDiasAte(p.i);
    if(d >= 0 && d <= dias) out.push({ item: it, p, dias: d, fvs: cronoFvsDoServico(obra.cronograma, it.nome) });
  }));
  return out.sort((a,b)=>a.dias-b.dias || (a.item.nome<b.item.nome?-1:1));
}
function cronoProximaDepois(obra, dias){
  const rev = cronoRevisaoAtual(obra);
  if(!rev) return null;
  let melhor = null;
  rev.itens.forEach(it=>it.pav.forEach(p=>{ const d = cronoDiasAte(p.i); if(d > dias && (!melhor || d < melhor.dias)) melhor = { item: it, p, dias: d }; }));
  return melhor;
}
function cronoAgruparPorItem(lista){
  // junta o mesmo serviço começando no mesmo dia em vários pavimentos
  const grupos = {};
  lista.forEach(x=>{ const k = x.item.nome+"|"+x.p.i; (grupos[k] = grupos[k] || { item:x.item, i:x.p.i, dias:x.dias, fvs:x.fvs, linhas:[] }).linhas.push(x.p.l); });
  return Object.values(grupos).sort((a,b)=>a.dias-b.dias);
}
function cronoHtmlFvs(obra, codigos, linhas){
  if(!codigos.length) return `<span style="color:var(--muted);">sem FVS ligada</span>`;
  return codigos.map(cod=>{
    let st = null;
    linhas.forEach(l=>{ const s = cronoStatusFvs(obra, l, [cod]); if(s){ st = st || {total:0,completas:0}; st.total += s.total; st.completas += s.completas; } });
    const fvs = (window.FVS_CATALOGO||[]).find(f=>f.codigo===cod);
    const titulo = escapeHtml(cod + (fvs? " " + fvs.nome : ""));
    let extra = "";
    if(st){ extra = st.total ? ` <span style="color:var(--muted);">(${st.completas}/${st.total} concluídas)</span>` : ` <span style="color:var(--chart-critical);">(não aplicada)</span>`; }
    return `<div style="margin-top:2px;">• ${titulo}${extra}</div>`;
  }).join("");
}
function cronoHtmlListaProximas(obra, dias){
  const grupos = cronoAgruparPorItem(cronoProximas(obra, dias));
  if(!grupos.length){
    const prox = cronoProximaDepois(obra, dias);
    return `<div class="empty" style="padding:8px;">Nenhuma etapa começa nos próximos ${dias} dias.${prox? `<br>Próxima: <b>${escapeHtml(prox.item.nome)}</b> (${escapeHtml(cronoLocal(obra,prox.item,prox.p.l))}) em ${cronoFmt(prox.p.i, true)}.` : ""}</div>`;
  }
  return grupos.map(g=>{
    const quando = g.dias===0 ? "Hoje" : g.dias===1 ? "Amanhã" : `Em ${g.dias} dias`;
    const cor = g.dias<=3 ? "var(--chart-critical)" : "var(--chart-warning)";
    return `<div style="border-left:4px solid #${g.item.cor||"999"};padding:6px 10px;margin:8px 0;background:var(--bg);border-radius:6px;">
      <div style="font-size:12px;font-weight:700;color:${cor};">${quando} · ${cronoFmtDiaSemana(g.i)}</div>
      <div style="font-weight:600;">${escapeHtml(g.item.nome)}</div>
      <div style="font-size:12px;color:var(--muted);">${[...new Set(g.linhas.map(l=>cronoLocal(obra,g.item,l)))].map(escapeHtml).join(", ")}</div>
      <div style="font-size:12px;margin-top:3px;">${cronoHtmlFvs(obra, g.fvs, g.linhas)}</div>
    </div>`;
  }).join("");
}

// ---------- card na tela da obra ----------
function cardCronograma(obra){
  const card = document.createElement("div");
  card.className = "chart-card";
  const rev = cronoRevisaoAtual(obra);
  if(!rev){
    card.innerHTML = `<h3>Cronograma da obra</h3>
      <p style="font-size:13px;color:var(--muted);margin:0 0 6px;">Importe o cronograma Tempo x Caminho (PDF) para o app avisar quais fichas são necessárias a cada etapa.</p>
      <button class="btn primary" style="margin-top:6px;">${icon('document')} Importar cronograma (PDF)</button>`;
    card.querySelector("button").onclick = ()=>cronoImportar(obra);
    return card;
  }
  card.innerHTML = `<h3>Próximas etapas <span style="font-weight:400;color:var(--muted);font-size:12px;">· ${escapeHtml(rev.nome)}</span></h3>
    <div>${cronoHtmlListaProximas(obra, CRONO_DIAS_AVISO[0])}</div>
    <button class="btn primary" style="margin-top:8px;">${icon('chevron')} Abrir cronograma</button>`;
  card.querySelector("button").onclick = ()=>go({ view:"cronograma", obraId: obra.id }); if(window.botaoNotificacoes) card.appendChild(window.botaoNotificacoes());
  return card;
}

// ---------- importação ----------
function cronoImportar(obra){
  abrirSeletorArquivo("application/pdf,.pdf", async (file)=>{
    const crono = cronoGarantir(obra);
    openModal(`<h2>Lendo o cronograma...</h2><p style="color:var(--muted);">${escapeHtml(file.name)}</p>`);
    let lido;
    try{
      lido = await cronoLerPdf(await file.arrayBuffer(), crono.molde);
    }catch(e){
      console.warn(e);
      openModal(`<button class="close-x" id="m-close">×</button><h2>Não consegui ler o cronograma</h2>
        <p>${escapeHtml(e && e.message || String(e))}</p>
        <p style="font-size:13px;color:var(--muted);">Confira se é o PDF do gráfico Tempo x Caminho no modelo de sempre. Se o número de pavimentos ou o mês inicial mudou, ajuste em "Configurar" na tela do cronograma.</p>`);
      document.getElementById("m-close").onclick = closeModal;
      return;
    }
    cronoConfirmarImportacao(obra, file.name, lido);
  });
}

function cronoConfirmarImportacao(obra, arquivo, lido){
  const crono = cronoGarantir(obra);
  const anterior = cronoRevisaoAtual(obra);
  lido.itens.forEach(it=>{ if(it.tipo==="linha") it.nome = crono.nomes[it.chave] || ""; });
  const numero = crono.revisoes.length;
  const nomePadrao = "Rev " + String(numero).padStart(2,"0") + " – " + new Date().toLocaleDateString("pt-BR");
  const linhas = lido.itens.filter(i=>i.tipo==="linha");
  const barras = lido.itens.filter(i=>i.tipo==="barra");
  const html = `<button class="close-x" id="m-close">×</button>
    <h2>Confirmar cronograma</h2>
    <label>Nome desta revisão</label><input id="cr-nome" value="${escapeHtml(nomePadrao)}">
    <p style="font-size:13px;color:var(--muted);">Encontrei <b>${linhas.length}</b> serviços em linha, <b>${barras.length}</b> barras/marcos e <b>${lido.entregas.length}</b> entregas programadas. Confira os nomes das linhas (pela cor):</p>
    ${linhas.map((it,idx)=>`<div style="display:flex;gap:8px;align-items:center;margin:6px 0;">
        <span style="flex:0 0 26px;height:6px;border-radius:3px;background:#${it.cor};${it.tracejada?`background:repeating-linear-gradient(90deg,#${it.cor} 0 6px,transparent 6px 10px);`:""}"></span>
        <input data-idx="${idx}" class="cr-nome-linha" value="${escapeHtml(it.nome)}" placeholder="Nome do serviço" style="flex:1;margin:0;">
        <span style="font-size:11px;color:var(--muted);white-space:nowrap;">${cronoFmt(it.pav[0].i,true)} → ${cronoFmt(it.pav[it.pav.length-1].i,true)}</span>
      </div>`).join("")}
    <details style="margin-top:8px;"><summary style="cursor:pointer;font-size:13px;">Ver barras e marcos (${barras.length})</summary>
      <div style="font-size:12px;">${barras.map(b=>`<div style="margin:3px 0;"><span style="display:inline-block;width:10px;height:10px;background:#${b.cor};border-radius:2px;"></span> ${escapeHtml(b.nome)} — ${cronoFmt(b.pav[0].i,true)}</div>`).join("")}</div>
    </details>
    <div id="cr-mudancas"></div>
    <button class="btn primary" id="cr-salvar">Salvar cronograma</button>`;
  openModal(html);
  document.getElementById("m-close").onclick = closeModal;
  const atualizarMudancas = ()=>{
    document.querySelectorAll(".cr-nome-linha").forEach(inp=>{ linhas[+inp.dataset.idx].nome = inp.value.trim(); });
    const mud = cronoComparar(anterior, { itens: lido.itens.filter(i=>i.nome) });
    const box = document.getElementById("cr-mudancas");
    if(!anterior){ box.innerHTML = ""; return; }
    const datas = mud.filter(m=>m.tipo==="data");
    box.innerHTML = `<h3 style="margin:12px 0 4px;font-size:14px;">O que mudou desde ${escapeHtml(anterior.nome)}</h3>` + (mud.length ?
      `<div style="font-size:12px;max-height:200px;overflow:auto;">${mud.slice(0,60).map(m=> m.tipo==="data"
        ? `<div>• ${escapeHtml(m.nome)} – ${escapeHtml(m.l)}: ${cronoFmt(m.de,true)} → <b>${cronoFmt(m.para,true)}</b> (${m.dias>0?"+":""}${Math.round(m.dias/7)} sem.)</div>`
        : m.tipo==="novo" ? `<div>• Novo: ${escapeHtml(m.nome)} – ${escapeHtml(m.l)} (${cronoFmt(m.i,true)})</div>`
        : `<div>• Saiu: ${escapeHtml(m.nome)} – ${escapeHtml(m.l)}</div>`).join("")}${mud.length>60?`<div>… e mais ${mud.length-60}</div>`:""}</div>
       <div style="font-size:12px;color:var(--muted);margin-top:4px;">${datas.length} data(s) alterada(s).</div>`
      : `<div style="font-size:12px;color:var(--muted);">Nenhuma data mudou.</div>`);
  };
  document.querySelectorAll(".cr-nome-linha").forEach(inp=>inp.onchange = atualizarMudancas);
  atualizarMudancas();
  document.getElementById("cr-salvar").onclick = ()=>{
    atualizarMudancas();
    const semNome = linhas.filter(l=>!l.nome);
    if(semNome.length && !confirm(semNome.length+" linha(s) ficaram sem nome e não vão gerar avisos. Salvar mesmo assim?")) return;
    linhas.forEach(l=>{ if(l.nome) crono.nomes[l.chave] = l.nome; });
    const rev = { id: uid(), nome: document.getElementById("cr-nome").value.trim() || nomePadrao, data: Date.now(), arquivo,
      itens: lido.itens.filter(i=>i.nome).map(i=>({ chave:i.chave, nome:i.nome, tipo:i.tipo, cor:i.cor, tracejada:!!i.tracejada, desce:!!i.desce, pav:i.pav })),
      entregas: lido.entregas, nMeses: lido.nMeses, nMesesEntrega: lido.nMesesEntrega };
    crono.revisoes.push(rev);
    crono.atual = rev.id;
    saveDB(db);
    closeModal();
    go({ view:"cronograma", obraId: obra.id });
  };
}

// ---------- tela do cronograma ----------
function renderCronograma(app){
  const obra = getObra(route.obraId);
  if(!obra){ go({view:"obras"}); return; }
  const crono = cronoGarantir(obra);
  app.appendChild(header("Cronograma", ()=>go({ view:"obra", obraId: obra.id })));
  const main = document.createElement("main");
  const rev = cronoRevisaoAtual(obra);

  const barra = document.createElement("div");
  barra.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;";
  barra.innerHTML = `
    ${crono.revisoes.length ? `<select id="cr-rev" style="flex:1;min-width:160px;margin:0;">${crono.revisoes.map(r=>`<option value="${r.id}" ${rev&&r.id===rev.id?"selected":""}>${escapeHtml(r.nome)}</option>`).join("")}</select>` : ""}
    <button class="btn" id="cr-importar" style="background:var(--primary);color:#fff;">${icon('document')} ${crono.revisoes.length?"Nova revisão":"Importar PDF"}</button>
    <button class="btn" id="cr-config" style="background:none;border:1px solid var(--border);color:var(--text);">Configurar</button>`;
  main.appendChild(barra);
  setTimeout(()=>{
    const sel = document.getElementById("cr-rev");
    if(sel) sel.onchange = ()=>{ crono.atual = sel.value; saveDB(db); render(); };
    document.getElementById("cr-importar").onclick = ()=>cronoImportar(obra);
    document.getElementById("cr-config").onclick = ()=>cronoConfigurar(obra);
  });

  if(!rev){
    const v = document.createElement("div"); v.className = "empty";
    v.innerHTML = "Nenhum cronograma importado ainda.<br>Toque em \"Importar PDF\" e escolha o PDF do gráfico Tempo x Caminho.";
    main.appendChild(v); app.appendChild(main); return;
  }

  const cardProx = document.createElement("div"); cardProx.className = "chart-card";
  cardProx.innerHTML = `<h3>Próximas etapas (30 dias)</h3>${cronoHtmlListaProximas(obra, 30)}`;
  main.appendChild(cardProx);

  const cardG = document.createElement("div"); cardG.className = "chart-card";
  cardG.innerHTML = `<h3>Tempo x Caminho · ${escapeHtml(rev.nome)}</h3>`;
  cardG.appendChild(cronoDesenharGantt(obra, rev));
  main.appendChild(cardG);

  const cardS = document.createElement("div"); cardS.className = "chart-card";
  cardS.innerHTML = `<h3>Serviços e fichas</h3>` + rev.itens.filter(i=>i.tipo==="linha").concat(rev.itens.filter(i=>i.tipo==="barra")).map(it=>{
    const fvs = cronoFvsDoServico(crono, it.nome);
    return `<div style="display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--border);">
      <span style="flex:0 0 14px;height:14px;border-radius:3px;background:#${it.cor};margin-top:2px;"></span>
      <div style="flex:1;font-size:13px;"><b>${escapeHtml(it.nome)}</b> <span style="color:var(--muted);">${cronoFmt(it.pav[0].i,true)} → ${cronoFmt(it.pav[it.pav.length-1].f,true)}</span>
        <div style="font-size:12px;color:var(--muted);">${fvs.length? fvs.map(escapeHtml).join(", ") : "sem FVS ligada"}</div></div>
      <button class="btn cr-edit-fvs" data-nome="${escapeHtml(it.nome)}" style="padding:4px 10px;font-size:12px;background:none;border:1px solid var(--border);color:var(--text);">FVS</button>
    </div>`;
  }).join("");
  main.appendChild(cardS);
  setTimeout(()=>document.querySelectorAll(".cr-edit-fvs").forEach(b=>b.onclick = ()=>cronoEditarFvs(obra, b.dataset.nome)));

  if(rev.entregas && rev.entregas.length){
    const cardE = document.createElement("div"); cardE.className = "chart-card";
    cardE.innerHTML = `<h3>Entregas dos apartamentos</h3>` + rev.entregas.slice().sort((a,b)=>a.i<b.i?-1:1).map(e=>`<div style="font-size:13px;padding:3px 0;">${escapeHtml(e.apto)}: <b>${cronoFmt(e.i,true)}</b>${e.f!==e.i?` a ${cronoFmt(e.f,true)}`:""}${e.nome?` <span style="color:var(--muted);">· ${escapeHtml(e.nome)}</span>`:""}</div>`).join("");
    main.appendChild(cardE);
  }

  const idx = crono.revisoes.indexOf(rev);
  if(idx > 0){
    const mud = cronoComparar(crono.revisoes[idx-1], rev).filter(m=>m.tipo==="data");
    const cardM = document.createElement("div"); cardM.className = "chart-card";
    const atrasos = mud.filter(m=>m.dias>0).length, adiant = mud.filter(m=>m.dias<0).length;
    cardM.innerHTML = `<h3>Reprogramação em relação a ${escapeHtml(crono.revisoes[idx-1].nome)}</h3>
      <div style="font-size:13px;margin-bottom:6px;">${atrasos} data(s) adiada(s) · ${adiant} antecipada(s)</div>
      <div style="font-size:12px;max-height:240px;overflow:auto;">${mud.slice(0,80).map(m=>`<div>• ${escapeHtml(m.nome)} – ${escapeHtml(m.l)}: ${cronoFmt(m.de,true)} → <b>${cronoFmt(m.para,true)}</b> (${m.dias>0?"+":""}${Math.round(m.dias/7)} sem.)</div>`).join("") || "Nenhuma data mudou."}</div>`;
    main.appendChild(cardM);
  }

  const btnExcluir = document.createElement("button");
  btnExcluir.className = "btn ghost";
  btnExcluir.textContent = "Excluir esta revisão";
  btnExcluir.onclick = ()=>{
    if(!confirm(`Excluir a revisão "${rev.nome}"? As outras revisões continuam salvas.`)) return;
    crono.revisoes = crono.revisoes.filter(r=>r.id!==rev.id);
    crono.atual = crono.revisoes.length ? crono.revisoes[crono.revisoes.length-1].id : null;
    saveDB(db); render();
  };
  main.appendChild(btnExcluir);
  app.appendChild(main);
}

function cronoDesenharGantt(obra, rev){
  const molde = obra.cronograma.molde;
  const nSem = (rev.nMeses || 32)*4 + (rev.nMesesEntrega||0)*4;
  const LW = 120, SW = 9, RH = 18, TOPO = 30;
  const larg = LW + nSem*SW + 10, alt = TOPO + molde.linhas.length*RH + 4;
  const semanaIdx = (iso)=>{
    const d = cronoData(iso); const [a,m] = molde.mesInicial.split("-").map(Number);
    const mi = (d.getFullYear()-a)*12 + d.getMonth()-(m-1);
    return mi*4 + Math.min(3, Math.floor((d.getDate()-1)/7));
  };
  const xI = (iso)=>LW + semanaIdx(iso)*SW;
  const xF = (iso)=>LW + (semanaIdx(iso)+1)*SW;
  const linhaIdx = {}; molde.linhas.forEach((l,i)=>linhaIdx[l]=i);
  const yT = (l)=>TOPO + linhaIdx[l]*RH, yB = (l)=>TOPO + (linhaIdx[l]+1)*RH;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${larg}" height="${alt}" style="font-family:sans-serif;">`;
  for(let mi=0; mi<nSem/4; mi++){
    const x = LW + mi*4*SW;
    s += `<rect x="${x}" y="${TOPO}" width="${4*SW}" height="${molde.linhas.length*RH}" fill="${mi%2?"#f4f4f6":"#fff"}"/>`;
    s += `<text x="${x+2*SW}" y="${TOPO-8}" font-size="8" text-anchor="middle" fill="#666">${cronoNomeMes(molde.mesInicial, mi)}</text>`;
  }
  molde.linhas.forEach((l,i)=>{
    s += `<line x1="0" x2="${larg}" y1="${TOPO+i*RH}" y2="${TOPO+i*RH}" stroke="#ddd" stroke-width="0.5"/>`;
    s += `<text x="4" y="${TOPO+i*RH+12}" font-size="8.5" fill="#333">${escapeHtml(l.length>24?l.slice(0,23)+"…":l)}</text>`;
  });
  rev.itens.filter(i=>i.tipo==="barra").forEach(b=>b.pav.forEach(p=>{
    if(linhaIdx[p.l]===undefined) return;
    s += `<rect x="${xI(p.i)}" y="${yT(p.l)+1}" width="${Math.max(3,xF(p.f)-xI(p.i))}" height="${RH-2}" fill="#${b.cor}" opacity="0.75"><title>${escapeHtml(b.nome)} · ${escapeHtml(p.l)} · ${cronoFmt(p.i,true)}–${cronoFmt(p.f,true)}</title></rect>`;
  }));
  rev.itens.filter(i=>i.tipo==="linha").forEach(it=>{
    // um ponto por pavimento (início do serviço na borda de entrada) + o fim no último
    const pts = [];
    const ord = it.pav.filter(p=>linhaIdx[p.l]!==undefined).sort((a,b)=>a.i<b.i?-1:a.i>b.i?1:0);
    ord.forEach(p=>pts.push([xI(p.i), it.desce ? yT(p.l) : yB(p.l)]));
    if(ord.length){ const u = ord[ord.length-1]; pts.push([xF(u.f), it.desce ? yB(u.l) : yT(u.l)]); }
    if(pts.length) s += `<polyline points="${pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="#${it.cor}" stroke-width="2" ${it.tracejada?'stroke-dasharray="4 3"':""}><title>${escapeHtml(it.nome)}</title></polyline>`;
  });
  const hoje = cronoIso(cronoHoje());
  const xh = LW + (semanaIdx(hoje) + (((cronoHoje().getDate()-1)%7)/7))*SW;
  if(xh > LW && xh < larg) s += `<line x1="${xh}" x2="${xh}" y1="${TOPO-4}" y2="${alt}" stroke="#d03b3b" stroke-width="1.5" stroke-dasharray="3 2"/><text x="${xh+2}" y="${TOPO-2}" font-size="8" fill="#d03b3b">hoje</text>`;
  s += `</svg>`;
  const wrap = document.createElement("div");
  wrap.style.cssText = "overflow-x:auto;border:1px solid var(--border);border-radius:8px;background:#fff;";
  wrap.innerHTML = s;
  setTimeout(()=>{ if(xh > LW) wrap.scrollLeft = Math.max(0, xh - LW - 60); });
  const leg = document.createElement("div");
  leg.style.cssText = "display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:11px;";
  leg.innerHTML = rev.itens.filter(i=>i.tipo==="linha").map(it=>`<span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:16px;height:3px;background:#${it.cor};display:inline-block;"></span>${escapeHtml(it.nome)}</span>`).join("");
  const box = document.createElement("div"); box.appendChild(wrap); box.appendChild(leg);
  return box;
}

function cronoEditarFvs(obra, nome){
  const crono = cronoGarantir(obra);
  const atuais = cronoFvsDoServico(crono, nome);
  const lista = (window.FVS_CATALOGO||[]).map(f=>`<label style="display:flex;gap:8px;align-items:center;margin:4px 0;font-size:13px;font-weight:400;"><input type="checkbox" value="${f.codigo}" ${atuais.includes(f.codigo)?"checked":""} style="width:auto;margin:0;"> ${escapeHtml(f.codigo+" "+f.nome)}</label>`).join("");
  openModal(`<button class="close-x" id="m-close">×</button><h2>FVS de "${escapeHtml(nome)}"</h2>
    <p style="font-size:13px;color:var(--muted);">Marque as fichas necessárias quando este serviço começa.</p>
    <div style="max-height:50vh;overflow:auto;">${lista}</div>
    <button class="btn primary" id="cr-fvs-ok">Salvar</button>`);
  document.getElementById("m-close").onclick = closeModal;
  document.getElementById("cr-fvs-ok").onclick = ()=>{
    crono.fvs[cronoNormalizar(nome)] = Array.from(document.querySelectorAll('.modal input[type="checkbox"]:checked')).map(i=>i.value);
    saveDB(db); closeModal(); render();
  };
}

function cronoConfigurar(obra){
  const crono = cronoGarantir(obra);
  const m = crono.molde;
  const opcoesPav = (sel)=>`<option value="">— nenhum —</option>` + obra.pavimentos.map(p=>`<option value="${p.id}" ${sel===p.id?"selected":""}>${escapeHtml(p.nome)}</option>`).join("");
  openModal(`<button class="close-x" id="m-close">×</button><h2>Configurar cronograma</h2>
    <label>Primeiro mês do gráfico</label><input id="cr-mes" type="month" value="${m.mesInicial}">
    <label>Linhas de pavimento (de cima para baixo, uma por linha)</label>
    <textarea id="cr-linhas" rows="8">${escapeHtml(m.linhas.join("\n"))}</textarea>
    <label>Linhas do bloco de entregas (de cima para baixo)</label>
    <textarea id="cr-entregas" rows="5">${escapeHtml((m.linhasEntrega||[]).join("\n"))}</textarea>
    <h3 style="font-size:14px;margin:14px 0 4px;">Pavimento do app ligado a cada linha</h3>
    <p style="font-size:12px;color:var(--muted);margin:0 0 6px;">Serve para mostrar a situação das FVS de cada pavimento nas próximas etapas.</p>
    ${m.linhas.map(l=>{ const p = cronoPavDaLinha(obra, l); return `<div style="display:flex;gap:6px;align-items:center;margin:3px 0;font-size:12px;"><span style="flex:1;">${escapeHtml(l)}</span><select class="cr-vinc" data-l="${escapeHtml(l)}" style="flex:1;margin:0;">${opcoesPav(p?p.id:"")}</select></div>`; }).join("")}
    <button class="btn primary" id="cr-cfg-ok">Salvar</button>`);
  document.getElementById("m-close").onclick = closeModal;
  document.getElementById("cr-cfg-ok").onclick = ()=>{
    m.mesInicial = document.getElementById("cr-mes").value || m.mesInicial;
    m.linhas = document.getElementById("cr-linhas").value.split("\n").map(s=>s.trim()).filter(Boolean);
    m.linhasEntrega = document.getElementById("cr-entregas").value.split("\n").map(s=>s.trim()).filter(Boolean);
    document.querySelectorAll(".cr-vinc").forEach(s=>{ m.vinculos[s.dataset.l] = s.value; });
    saveDB(db); closeModal(); render();
  };
}

// Barras desenhadas nas faixas de fundação/demolição valem para a obra toda (fachadas,
// esquadrias, cremalheira...), não para aquele "pavimento".
function cronoLocal(obra, item, linha){
  const g = obra.cronograma && obra.cronograma.molde && obra.cronograma.molde.linhasGerais || [];
  if(item.tipo==="barra" && g.includes(linha) && !/funda|estaca|bloco|terraplan|demoli/.test(cronoNormalizar(item.nome))) return "Obra (geral)";
  return linha;
}
