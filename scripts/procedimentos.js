// Ferramenta PROCEDIMENTOS da Plataforma de Obras Tergos.
// Cada procedimento segue o modelo padrão aprovado em 16/12/2026:
// título, objetivo, condições de início, materiais, passo a passo (com figuras),
// tolerâncias, verificação e, no final, as normas de referência.
// O conteúdo é fixo (vem no próprio código): todos leem, ninguém edita pelo app.
// Para incluir um procedimento novo, basta acrescentar um objeto em PROCEDIMENTOS.

const PROC_CORES = { grafite:"#38384A", coral:"#E5736E", cinza:"#878791", creme:"#EBE3D1" };

// ---------- FIGURAS (desenhos próprios, na identidade Tergos) ----------
const PROC_FIGURAS = {
  mapeamento: { legenda: "Figura 1 – Mapeamento: cada caminhão pintado de uma cor no projeto de fôrmas em A4, com o número da nota fiscal.",
    svg: `<svg viewBox="0 0 340 210" xmlns="http://www.w3.org/2000/svg" font-family="Arial, sans-serif">
      <rect x="0" y="0" width="340" height="210" rx="10" fill="#fff"/>
      <text x="16" y="22" font-size="12" font-weight="700" fill="${PROC_CORES.grafite}">Projeto de fôrmas – laje do 4º pavimento</text>
      <rect x="16" y="34" width="200" height="160" fill="none" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <rect x="18" y="36" width="78" height="156" fill="${PROC_CORES.coral}" opacity=".55"/>
      <rect x="96" y="36" width="66" height="156" fill="${PROC_CORES.grafite}" opacity=".35"/>
      <rect x="162" y="36" width="52" height="156" fill="#D9C48E" opacity=".8"/>
      <g stroke="${PROC_CORES.grafite}" stroke-width="1.4"><line x1="16" y1="114" x2="216" y2="114"/><line x1="96" y1="34" x2="96" y2="194"/><line x1="162" y1="34" x2="162" y2="194"/></g>
      <g fill="${PROC_CORES.grafite}"><rect x="12" y="30" width="9" height="9"/><rect x="92" y="30" width="9" height="9"/><rect x="158" y="30" width="9" height="9"/><rect x="211" y="30" width="9" height="9"/>
        <rect x="12" y="110" width="9" height="9"/><rect x="92" y="110" width="9" height="9"/><rect x="158" y="110" width="9" height="9"/><rect x="211" y="110" width="9" height="9"/>
        <rect x="12" y="189" width="9" height="9"/><rect x="92" y="189" width="9" height="9"/><rect x="158" y="189" width="9" height="9"/><rect x="211" y="189" width="9" height="9"/></g>
      <g font-size="11" font-weight="700" fill="${PROC_CORES.grafite}"><text x="44" y="80">1</text><text x="124" y="80">2</text><text x="184" y="80">3</text></g>
      <g font-size="11" fill="${PROC_CORES.grafite}">
        <rect x="232" y="48" width="14" height="14" fill="${PROC_CORES.coral}" opacity=".55"/><text x="252" y="59">Caminhão 1</text><text x="252" y="72" font-size="10" fill="${PROC_CORES.cinza}">NF 10231 · 8 m³</text>
        <rect x="232" y="92" width="14" height="14" fill="${PROC_CORES.grafite}" opacity=".35"/><text x="252" y="103">Caminhão 2</text><text x="252" y="116" font-size="10" fill="${PROC_CORES.cinza}">NF 10238 · 8 m³</text>
        <rect x="232" y="136" width="14" height="14" fill="#D9C48E" opacity=".8"/><text x="252" y="147">Caminhão 3</text><text x="252" y="160" font-size="10" fill="${PROC_CORES.cinza}">NF 10244 · 6 m³</text></g>
    </svg>` },
  slump: { legenda: "Figura 2 – Slump (NBR 16889): encher o cone em 3 camadas de 25 golpes, retirar o cone em 5 a 10 segundos e medir o abatimento.",
    svg: `<svg viewBox="0 0 340 210" xmlns="http://www.w3.org/2000/svg" font-family="Arial, sans-serif">
      <rect x="0" y="0" width="340" height="210" rx="10" fill="#fff"/>
      <g font-size="11" font-weight="700" fill="${PROC_CORES.coral}"><text x="20" y="22">1. Encher</text><text x="132" y="22">2. Retirar</text><text x="240" y="22">3. Medir</text></g>
      <line x1="10" y1="176" x2="330" y2="176" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <!-- 1: cone com 3 camadas -->
      <polygon points="38,176 92,176 79,66 51,66" fill="#B9B4A6"/>
      <g stroke="#fff" stroke-width="1.5"><line x1="42" y1="139" x2="88" y2="139"/><line x1="47" y1="102" x2="83" y2="102"/></g>
      <polygon points="38,176 92,176 79,66 51,66" fill="none" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <line x1="65" y1="40" x2="65" y2="120" stroke="${PROC_CORES.coral}" stroke-width="3"/>
      <g font-size="10" fill="${PROC_CORES.grafite}"><text x="96" y="162">1ª</text><text x="96" y="126">2ª</text><text x="96" y="90">3ª</text></g>
      <text x="22" y="196" font-size="10" fill="${PROC_CORES.grafite}">3 camadas × 25 golpes</text>
      <!-- 2: cone subindo -->
      <polygon points="145,176 193,176 185,108 153,108" fill="#B9B4A6"/>
      <polygon points="142,140 196,140 183,40 155,40" fill="none" stroke="${PROC_CORES.grafite}" stroke-width="2" stroke-dasharray="5 3"/>
      <line x1="210" y1="122" x2="210" y2="66" stroke="${PROC_CORES.coral}" stroke-width="2.5"/>
      <polygon points="203,68 217,68 210,54" fill="${PROC_CORES.coral}"/>
      <text x="138" y="196" font-size="10" fill="${PROC_CORES.grafite}">subir reto, 5 a 10 s</text>
      <!-- 3: medir -->
      <polygon points="232,176 270,176 262,66 240,66" fill="none" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <path d="M276 176 Q280 120 300 116 Q320 120 324 176 Z" fill="#B9B4A6"/>
      <line x1="262" y1="66" x2="314" y2="66" stroke="${PROC_CORES.cinza}" stroke-dasharray="3 3"/>
      <line x1="300" y1="70" x2="300" y2="112" stroke="${PROC_CORES.coral}" stroke-width="2"/>
      <text x="262" y="58" font-size="10" font-weight="700" fill="${PROC_CORES.coral}">abatimento</text>
      <text x="236" y="196" font-size="10" fill="${PROC_CORES.grafite}">cone ao lado, medir</text>
    </svg>` },
  moldagem: { legenda: "Figura 3 – Moldagem do corpo de prova (NBR 5738): etiqueta no fundo, 2 camadas com 12 golpes cada; na segunda, a haste entra cerca de 2 cm na primeira.",
    svg: `<svg viewBox="0 0 340 210" xmlns="http://www.w3.org/2000/svg" font-family="Arial, sans-serif">
      <rect x="0" y="0" width="340" height="210" rx="10" fill="#fff"/>
      <line x1="10" y1="180" x2="330" y2="180" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <!-- 1ª camada -->
      <g font-size="11" font-weight="700" fill="${PROC_CORES.coral}"><text x="34" y="22">1ª camada</text><text x="146" y="22">2ª camada</text><text x="252" y="22">Rasar</text></g>
      <rect x="40" y="70" width="54" height="110" fill="none" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <rect x="42" y="125" width="50" height="53" fill="#B9B4A6"/>
      <rect x="52" y="172" width="30" height="6" fill="${PROC_CORES.coral}"/>
      <line x1="67" y1="40" x2="67" y2="150" stroke="${PROC_CORES.coral}" stroke-width="3"/>
      <text x="28" y="198" font-size="10" fill="${PROC_CORES.grafite}">12 golpes · etiqueta</text>
      <!-- 2ª camada -->
      <rect x="152" y="70" width="54" height="110" fill="none" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <rect x="154" y="125" width="50" height="53" fill="#B9B4A6"/>
      <rect x="154" y="66" width="50" height="59" fill="#A39E90"/>
      <line x1="154" y1="125" x2="204" y2="125" stroke="#fff" stroke-dasharray="3 2"/>
      <line x1="179" y1="40" x2="179" y2="137" stroke="${PROC_CORES.coral}" stroke-width="3"/>
      <text x="210" y="134" font-size="10" fill="${PROC_CORES.grafite}">≈ 2 cm</text>
      <text x="148" y="198" font-size="10" fill="${PROC_CORES.grafite}">12 golpes</text>
      <!-- rasar -->
      <rect x="258" y="70" width="54" height="110" fill="none" stroke="${PROC_CORES.grafite}" stroke-width="2"/>
      <rect x="260" y="72" width="50" height="106" fill="#A39E90"/>
      <line x1="248" y1="66" x2="324" y2="58" stroke="${PROC_CORES.grafite}" stroke-width="4" stroke-linecap="round"/>
      <text x="250" y="198" font-size="10" fill="${PROC_CORES.grafite}">sem completar</text>
    </svg>` }
};

// ---------- CONTEÚDO ----------
const PROCEDIMENTOS = [
  {
    id: "concretagem",
    titulo: "Concretagem de peças estruturais",
    etapa: "Estrutura",
    revisao: "00", data: "16/12/2026",
    agenda: true, // mostra o botão "Abrir agenda de concretagens"
    objetivo: "Programar, receber, lançar e controlar o concreto de cada concretagem, deixando registradas a rastreabilidade (de qual caminhão veio cada parte da peça) e a resistência obtida.",
    condicoesIntro: "A concretagem só começa com todos os itens abaixo atendidos. A liberação é dada no D-1 pelo engenheiro.",
    condicoes: [
      "FVS de fôrmas e escoramento e de armadura do pavimento concluídas e conformes.",
      "Traço confirmado com o engenheiro ou a coordenação de obras: fck, slump, brita e exigências especiais, como polimento ou desforma rápida.",
      "Embutidos conferidos: shafts, passagens hidráulicas e elétricas, exaustão, telecom, eletrodutos e caixas, barras de aterramento do SPDA.",
      "Esperas no lugar: arranques de pilares que nascem ou mudam de seção, esperas de bandeja, de guarda-corpo de periferia e pontos de ancoragem.",
      "<b>Piso de garagem em concreto armado apoiado no solo:</b> o piso deve ser executado descolado (dessolidarizado) dos pilares e vigas da estrutura do prédio. Antes de concretar, conferir a junta de separação (placa de isopor) em todo o contorno de pilares, vigas e muros, para que o piso se movimente sem trincar e sem transmitir esforços à estrutura. <b>Observação:</b> as placas de isopor devem ser fixadas com argamassa colante nos pilares, vigas e muros, para não se deslocarem durante o lançamento do concreto.",
      "Concreteira, bomba, laboratório e equipe de sarrafeamento agendados (passo a passo, etapa A).",
      "Segurança: periferia protegida, acesso da bomba e do caminhão definido e sem rede elétrica no caminho da lança, equipe com EPI.",
      "Previsão do tempo verificada: não concretar sob chuva forte sem plano de proteção."
    ],
    materiais: [
      "2 vibradores de imersão com mangote de 2,5 m (um é reserva), extensões e mangueira de água.",
      "Kit slump: cone, haste de socamento, base metálica e trena.",
      "Moldes de corpos de prova (por caminhão: 3 em lajes e vigas, 4 em pilares; mais 3 reservas), concha de seção U e caderno de etiquetas do laboratório.",
      "Projeto de fôrmas do pavimento impresso em A4, prancheta e canetas coloridas para o mapeamento.",
      "Réguas e ferramentas de sarrafeamento; equipamento de polimento ou produto de cura química, quando previsto.",
      "EPI: capacete, botas de borracha, luvas, óculos, protetor auricular e cinto paraquedista nas bordas."
    ],
    passosIntro: "O procedimento segue as mesmas datas da agenda de concretagens do app: programação, D-2, D-1, dia D, D+2 e laudos.",
    passos: [
      { titulo: "A. Programação (ao definir a data)", itens: [
        "Definir a data, as peças, o método (bombeado ou convencional) e o volume pelo projeto, com uma margem de sobreconsumo.",
        "Confirmar o traço com o engenheiro: fck, slump, brita, aditivos e exigências especiais.",
        "Agendar a concreteira: volume, traço, bomba e horário do primeiro caminhão.",
        "Agendar o sarrafeamento, o polimento ou a cura química, quando houver.",
        "Agendar com o laboratório a entrega dos moldes (por caminhão: 3 em lajes e vigas, 4 em pilares; mais 3 reservas) e o recolhimento dos corpos de prova no D+2.",
        "Locar os 2 vibradores.",
        "Lançar a concretagem na agenda do app; os lembretes de D-2, D-1, D+2 e dos laudos passam a sair sozinhos."
      ]},
      { titulo: "B. D-2: verificações", itens: [
        "Conferir os embutidos e as passagens: shafts, passagens hidráulicas e elétricas, caixas, bandejas e linha de vida.",
        "Conferir espaçadores, esperas de pilares e barras do SPDA, em quantidade suficiente.",
        "Marcar cada item no checklist do app."
      ]},
      { titulo: "C. D-1: liberação", itens: [
        "Conferir no app se as FVS de fôrmas e de armadura do pavimento estão conformes.",
        "Confirmar por telefone a concreteira, a bomba e o laboratório.",
        "O engenheiro libera a concretagem. Se algo estiver pendente, reprogramar a data no app, que avisa a equipe."
      ]},
      { titulo: "D. Dia D: recebimento e lançamento", figuras: ["mapeamento","slump","moldagem"], itens: [
        "Logo cedo, alinhar com o mestre quem faz cada tarefa: lançamento, vibração, sarrafeamento, carpinteiro de plantão para as fôrmas.",
        "Confirmar que a bomba e os primeiros caminhões saíram; separar o kit slump e os moldes.",
        "Molhar as fôrmas antes do lançamento, sem deixar poças.",
        { t: "Para cada caminhão, antes de descarregar:", sub: [
          "Conferir a nota fiscal: traço, fck, slump, volume, aditivos e horário de carregamento.",
          "Fazer o slump (NBR 16889): 3 camadas de 25 golpes, retirar o cone em 5 a 10 segundos e medir o abatimento (Figura 2).",
          "Slump abaixo do pedido: o motorista ajusta o concreto até chegar ao slump pedido e o ensaio é repetido. A obra não informa quantidade de água: adequar o traço é responsabilidade do motorista. Slump acima do pedido: recusar o caminhão e avisar a concreteira.",
          "Registrar o caminhão no app (nota, horário, slump)."
        ]},
        { t: "Moldar os corpos de prova (NBR 5738), com amostra tirada do meio da descarga (Figura 3):", sub: [
          "Apoiar os moldes em superfície firme, nivelada e sem vibração, onde vão ficar guardados.",
          "Colocar a etiqueta do laboratório no fundo do molde, virada para baixo; todos os moldes do mesmo caminhão levam o mesmo número.",
          "Encher em 2 camadas, com 12 golpes em cada; na segunda, a haste entra cerca de 2 cm na primeira.",
          "Bater de leve na lateral para fechar vazios e rasar o topo. Nunca completar depois do adensamento."
        ]},
        "Lançar seguindo o plano de concretagem, sem passar de 2h30 entre o carregamento do caminhão (horário da nota) e o fim da descarga. <b>Esse limite não tem exceção:</b> passou de 2h30, o concreto que sobrou no caminhão é recusado.",
        "Vibrar em camadas, sem encostar o vibrador na armadura, sem vibrar demais e retirando o mangote devagar.",
        "Mapear cada caminhão no projeto A4, com uma cor por caminhão (Figura 1).",
        "Sarrafear e dar o acabamento previsto (polido, desempenado ou cura química).",
        "Posicionar os arranques de pilares e pilaretes do pavimento seguinte com o concreto ainda fresco.",
        "Interrupção não prevista: avisar o engenheiro, que define onde fica a junta e como ela será tratada antes de retomar."
      ]},
      { titulo: "E. Cura e proteção", itens: [
        "Manter a superfície úmida nos primeiros dias, ou aplicar a cura química, pelo prazo definido pelo engenheiro (NBR 14931).",
        "Proteger e sinalizar as pontas de aço expostas.",
        "Não colocar carga nem estocar material na laje antes da liberação do engenheiro.",
        "Marcar os eixos e colarinhos no dia seguinte, antes de o concreto endurecer demais."
      ]},
      { titulo: "F. D+2 e laudos", itens: [
        "Preencher o caderno de etiquetas com os dados das notas e entregar os corpos de prova ao laboratório no D+2.",
        "Lançar no app os resultados de 5, 12 e 28 dias. O app avisa quando um resultado fica abaixo do fck.",
        "Resultado de 28 dias abaixo do fck: comunicar o engenheiro, que decide sobre extração de testemunhos ou avaliação pelo projetista (NBR 12655)."
      ]}
    ],
    tolerancias: [
      ["Tempo de descarga", "Máximo de 2h30 entre o horário de carregamento da nota e o fim da descarga, sem exceção", "PES Tergos; conferir na NBR 7212:2021"],
      ["Slump", "Dentro da tolerância da classe pedida; acima do pedido, o caminhão é recusado", "NBR 16889:2020 e NBR 7212:2021"],
      ["Nota fiscal", "Traço, fck, slump e volume iguais ao pedido", "NBR 7212:2021"],
      ["Corpos de prova", "Lajes e vigas: 3 por caminhão. Pilares: 4 por caminhão. Mesma etiqueta, amostra do meio da descarga", "PES Tergos; NBR 16886 e NBR 5738"],
      ["Moldagem", "2 camadas de 12 golpes, sem completar depois", "NBR 5738"],
      ["Resistência", "Resultado de 28 dias ≥ fck do projeto; abaixo disso, o engenheiro decide", "NBR 12655:2022"],
      ["Vibração", "Em camadas, sem tocar a armadura, sem excesso", "NBR 14931:2023"],
      ["Rastreabilidade", "Todo caminhão mapeado no projeto A4", "PES Tergos"]
    ],
    verificacao: [
      "<b>Antes:</b> FVS de fôrmas e de armadura do pavimento, conferidas no D-1.",
      "<b>Durante:</b> a agenda de concretagens do app funciona como ficha de verificação da concretagem. Ela guarda os checklists de programação, D-2 e dia D, os caminhões com nota e slump, e os laudos.",
      "<b>Depois:</b> laudos de 5, 12 e 28 dias lançados no app, com aviso automático de resultado abaixo do fck."
    ],
    normas: [
      ["NBR 14931:2023", "Execução de estruturas de concreto armado, protendido e com fibras (lançamento, adensamento, juntas, cura). Norma principal."],
      ["NBR 12655:2022", "Concreto: preparo, controle, recebimento e aceitação (amostragem e aceitação da resistência)."],
      ["NBR 7212:2021", "Concreto dosado em central (nota fiscal, tempo de transporte e de descarga)."],
      ["NBR 16886:2020", "Amostragem de concreto fresco."],
      ["NBR 16889:2020", "Ensaio de abatimento (slump). Substituiu a NBR NM 67."],
      ["NBR 5738", "Moldagem e cura de corpos de prova."],
      ["NBR 5739", "Ensaio de compressão dos corpos de prova (feito pelo laboratório)."],
      ["NBR 6118:2023", "Projeto de estruturas de concreto (fck e cobrimento definidos no projeto)."],
      ["NR-18", "Segurança no canteiro (bomba, periferia, trabalho em altura)."]
    ]
  }
];

// Próximos da fila (aparecem na lista como "em preparação").
const PROC_PROXIMOS = ["Fôrmas e escoramento", "Armadura", "Blocos e cintas", "Laje de piso", "Alvenaria de vedação", "Contrapiso", "Revestimento externo (reboco)", "Peitoris e rufos", "Porcelanatos", "Pintura interna"];

// ---------- MONTAGEM DO HTML (tela e impressão usam o mesmo) ----------
function procItemHtml(it){
  if(typeof it === "string") return `<li>${it}</li>`;
  return `<li>${it.t}<ol type="a">${it.sub.map(s=>`<li>${s}</li>`).join("")}</ol></li>`;
}
function procFiguraHtml(id){
  const f = PROC_FIGURAS[id]; if(!f) return "";
  return `<figure class="proc-fig">${f.svg}<figcaption>${f.legenda}</figcaption></figure>`;
}
function procCorpoHtml(p){
  const sec = (titulo, corpo)=>`<section class="proc-sec chart-card"><h3>${titulo}</h3>${corpo}</section>`;
  let h = "";
  h += sec("Condições de início", `${p.condicoesIntro ? `<p>${p.condicoesIntro}</p>` : ""}<ul>${p.condicoes.map(x=>`<li>${x}</li>`).join("")}</ul>`);
  h += sec("Materiais, ferramentas e EPI", `<ul>${p.materiais.map(x=>`<li>${x}</li>`).join("")}</ul>`);
  h += sec("Passo a passo", `${p.passosIntro ? `<p>${p.passosIntro}</p>` : ""}` + p.passos.map(g=>
    `<h4>${g.titulo}</h4><ol>${g.itens.map(procItemHtml).join("")}</ol>${(g.figuras||[]).map(procFiguraHtml).join("")}`).join(""));
  h += sec("Tolerâncias e pontos críticos", `<div class="proc-tab-wrap"><table class="proc-tab"><thead><tr><th>Ponto</th><th>Critério</th><th>Origem</th></tr></thead><tbody>${
    p.tolerancias.map(r=>`<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</tbody></table></div>`);
  h += sec("Verificação", `<ul>${p.verificacao.map(x=>`<li>${x}</li>`).join("")}</ul>`);
  h += sec("Normas de referência", `<ul>${p.normas.map(n=>`<li><b>${n[0]}</b> – ${n[1]}</li>`).join("")}</ul>`);
  return h;
}

function procEstilos(){
  if(document.getElementById("proc-estilos")) return;
  const s = document.createElement("style"); s.id = "proc-estilos";
  s.textContent = `
    .proc-sec h3{margin:0 0 6px;font-size:16px;}
    .proc-sec h4{margin:14px 0 4px;font-size:14px;color:${PROC_CORES.coral};}
    .proc-sec p{margin:0 0 6px;font-size:14px;}
    .proc-sec ul, .proc-sec ol{margin:0;padding-left:22px;font-size:14px;line-height:1.45;}
    .proc-sec li{margin:4px 0;}
    .proc-sec ol ol{margin-top:4px;}
    .proc-fig{margin:12px 0;text-align:center;}
    .proc-fig svg{width:100%;max-width:460px;height:auto;border:1px solid var(--border,#e6e2d6);border-radius:10px;}
    .proc-fig figcaption{font-size:12px;color:var(--muted);margin-top:4px;}
    .proc-tab-wrap{overflow-x:auto;}
    .proc-tab{width:100%;border-collapse:collapse;font-size:13px;}
    .proc-tab th{background:${PROC_CORES.grafite};color:#fff;text-align:left;padding:6px;}
    .proc-tab td{border-bottom:1px solid var(--border,#e6e2d6);padding:6px;vertical-align:top;}
    .proc-meta{font-size:12px;color:var(--muted);}
    .proc-proximos{font-size:13px;color:var(--muted);line-height:1.6;}
    #print-area .proc-sec{border:none;padding:0;margin:0 0 14px;page-break-inside:auto;}
    #print-area .proc-sec h3{border-bottom:2px solid ${PROC_CORES.coral};padding-bottom:3px;}
    #print-area .proc-fig{page-break-inside:avoid;break-inside:avoid;}
    #print-area .proc-fig svg{max-width:380px;}
    #print-area .proc-tab th{background:#38384A !important;color:#fff !important;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
    #print-area svg *{-webkit-print-color-adjust:exact;print-color-adjust:exact;}`;
  document.head.appendChild(s);
}

// ---------- TELAS ----------
function renderProcedimentos(app){
  procEstilos();
  app.appendChild(header("Procedimentos", ()=>go({ view:"plataforma" })));
  const main = document.createElement("main");
  main.innerHTML = `<div class="titulo-ferramenta" style="margin-bottom:8px;">Procedimentos de execução da Tergos, atrelados às normas da ABNT. Toque para abrir.</div>`;
  const etapas = [...new Set(PROCEDIMENTOS.map(p=>p.etapa))];
  etapas.forEach(et=>{
    const h = document.createElement("h3"); h.style.cssText = "margin:12px 0 4px;font-size:15px;"; h.textContent = et;
    main.appendChild(h);
    PROCEDIMENTOS.filter(p=>p.etapa===et).forEach(p=>{
      const item = document.createElement("div");
      item.className = "list-item ferramenta";
      item.innerHTML = `<div class="icon">${icon('document')}</div>
        <div class="info"><div class="title">${p.titulo}</div><div class="sub">Revisão ${p.revisao} · ${p.data}</div></div>
        <div class="chevron">${icon('chevron')}</div>`;
      item.onclick = ()=>go({ view:"procedimento", procId: p.id });
      main.appendChild(item);
    });
  });
  const prox = document.createElement("div");
  prox.className = "chart-card"; prox.style.marginTop = "14px";
  prox.innerHTML = `<h3 style="margin:0 0 4px;font-size:14px;">Em preparação</h3><div class="proc-proximos">${PROC_PROXIMOS.join(" · ")}</div>`;
  main.appendChild(prox);
  app.appendChild(main);
}

function renderProcedimento(app){
  procEstilos();
  const p = PROCEDIMENTOS.find(x=>x.id===route.procId);
  if(!p){ go({ view:"procedimentos" }); return; }
  const voltar = route.voltar ? route.voltar : { view:"procedimentos" };
  app.appendChild(header("Procedimento", ()=>go(voltar)));
  const main = document.createElement("main");
  const obras = (typeof db !== "undefined" && db && db.obras) || [];
  main.innerHTML = `<div class="chart-card">
      <div class="proc-meta">${p.etapa} · Revisão ${p.revisao} · ${p.data}</div>
      <h2 style="margin:4px 0 6px;">${p.titulo}</h2>
      <p style="margin:0;font-size:14px;">${p.objetivo}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button class="btn" id="proc-imprimir" style="flex:1;border:1px solid var(--primary);background:none;color:var(--primary);">${icon('document')} Imprimir / salvar PDF</button>
        ${p.agenda && obras.length ? `<button class="btn primary" id="proc-agenda" style="flex:1;margin-top:0;">Abrir agenda de concretagens</button>` : ""}
      </div>
      <div id="proc-escolher-obra" style="display:none;margin-top:8px;"></div>
    </div>` + procCorpoHtml(p);
  app.appendChild(main);

  main.querySelector("#proc-imprimir").onclick = ()=>procImprimir(p);
  const ba = main.querySelector("#proc-agenda");
  if(ba) ba.onclick = ()=>{
    if(obras.length === 1){ go({ view:"concretagem", obraId: obras[0].id }); return; }
    const box = main.querySelector("#proc-escolher-obra");
    box.style.display = "block";
    box.innerHTML = `<div style="font-size:13px;color:var(--muted);margin-bottom:4px;">Escolha a obra:</div>` +
      obras.map(o=>`<button class="btn proc-obra" data-id="${o.id}" style="width:100%;margin:4px 0;border:1px solid var(--border);background:none;color:var(--text);text-align:left;">${escapeHtml(o.nome||"Obra")}</button>`).join("");
    box.querySelectorAll(".proc-obra").forEach(b=>b.onclick = ()=>go({ view:"concretagem", obraId: b.dataset.id }));
  };
}

function procImprimir(p){
  procEstilos();
  const area = document.getElementById("print-area");
  if(!area){ window.print(); return; }
  area.innerHTML = `<div class="rel-header"><div class="rel-header-texto">
      <h1>${p.titulo}</h1>
      <div class="meta">Procedimento de execução · ${p.etapa} · Revisão ${p.revisao} · ${p.data}</div>
      <div class="meta" style="margin-top:6px;">${p.objetivo}</div></div>
      <img class="rel-logo" src="assets/logo-tergos-horizontal.webp" alt="Tergos" style="width:120px;height:auto;"></div>` + procCorpoHtml(p);
  setTimeout(()=>window.print(), 150);
}
