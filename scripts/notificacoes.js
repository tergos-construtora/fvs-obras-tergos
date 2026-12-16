// Notificações no celular (Firebase Cloud Messaging).
// Cada aparelho que ativa as notificações fica registrado em Firestore "notificacoes/{id}"
// com o token de envio e o e-mail de quem ativou. A rotina diária na nuvem (Google Cloud,
// função "avisosDiarios", todo dia às 7h) lê o cronograma de cada obra e manda os avisos
// para todos os aparelhos registrados. A notificação é mostrada pelo sw.js (evento "push").
import { getApps } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-firestore.js";
import { getMessaging, getToken, isSupported } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-messaging.js";

const VAPID_PUBLICA = "BN_UBpwAuCSxLMLmSgEKY2st8VaihFbXhZQMTg0DCwzTSWIahmFx8fR_Oqihf5l5mkS6UsWblmafAwLE4_xS0cU";
const CHAVE_LOCAL = "fvs_notif_token_v1";

function idDoToken(t){
  let h1 = 0x811c9dc5, h2 = 0x1234567;
  for(let i=0;i<t.length;i++){ const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 + c, 2654435761); }
  return "a" + (h1>>>0).toString(36) + (h2>>>0).toString(36) + t.length.toString(36);
}
function ehIOS(){ return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1); }
function instaladoNaTela(){ return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }

async function registrarAparelho(pedirPermissao){
  if(!("Notification" in window) || !("serviceWorker" in navigator)) throw new Error("este navegador não recebe notificações");
  if(!(await isSupported())) throw new Error(ehIOS() && !instaladoNaTela() ? "no iPhone, instale o app na Tela de Início primeiro" : "este navegador não recebe notificações");
  const app = getApps()[0];
  if(!app) throw new Error("o app ainda está conectando à nuvem; tente de novo em alguns segundos");
  const usuario = getAuth(app).currentUser;
  if(!usuario) throw new Error("entre com seu e-mail da Tergos para ativar");
  let perm = Notification.permission;
  if(perm !== "granted" && pedirPermissao) perm = await Notification.requestPermission();
  if(perm !== "granted") throw new Error(perm === "denied" ? "as notificações foram bloqueadas nas configurações do aparelho/navegador" : "permissão não concedida");
  const reg = await navigator.serviceWorker.ready;
  let token;
  try{
    token = await getToken(getMessaging(app), { vapidKey: VAPID_PUBLICA, serviceWorkerRegistration: reg });
  }catch(e){
    // "Registration failed - push service error": costuma ser uma inscrição antiga presa no
    // Chrome do Android. Apaga a inscrição e tenta mais uma vez antes de desistir.
    if(!/push service|registration failed|abort/i.test(String(e && e.message || e))) throw e;
    try{ const sub = await reg.pushManager.getSubscription(); if(sub) await sub.unsubscribe(); }catch(e2){}
    await new Promise(r=>setTimeout(r, 1500));
    try{ token = await getToken(getMessaging(app), { vapidKey: VAPID_PUBLICA, serviceWorkerRegistration: reg }); }
    catch(e3){ const err = new Error("o Chrome deste aparelho não conseguiu falar com o serviço de notificações do Google"); err.android = true; throw err; }
  }
  if(!token) throw new Error("não consegui registrar este aparelho");
  await setDoc(doc(getFirestore(app), "notificacoes", idDoToken(token)), {
    token, email: usuario.email || "", aparelho: navigator.userAgent.slice(0, 180), atualizadoEm: Date.now()
  });
  try{ localStorage.setItem(CHAVE_LOCAL, token); }catch(e){}
  return token;
}

function notificacoesAtivas(){
  let t = null; try{ t = localStorage.getItem(CHAVE_LOCAL); }catch(e){}
  return !!t && ("Notification" in window) && Notification.permission === "granted";
}

// Botão/aviso mostrado no quadro "Próximas etapas".
window.botaoNotificacoes = function(){
  const box = document.createElement("div");
  box.style.cssText = "margin-top:8px;font-size:12px;";
  if(notificacoesAtivas()){
    box.innerHTML = `<span style="color:var(--chart-good);font-weight:600;">🔔 Notificações ativas neste aparelho</span>`;
    return box;
  }
  if(ehIOS() && !instaladoNaTela()){
    box.innerHTML = `<span style="color:var(--muted);">🔔 Para receber notificações no iPhone, abra este site no Safari, toque em Compartilhar → <b>Adicionar à Tela de Início</b> e ative pelo app instalado.</span>`;
    return box;
  }
  const b = document.createElement("button");
  b.className = "btn";
  b.style.cssText = "width:100%;background:none;border:1px solid var(--primary);color:var(--primary);margin-top:0;";
  b.textContent = "🔔 Ativar notificações neste aparelho";
  b.onclick = async ()=>{
    b.disabled = true; b.textContent = "Ativando...";
    try{
      await registrarAparelho(true);
      box.innerHTML = `<span style="color:var(--chart-good);font-weight:600;">🔔 Notificações ativas neste aparelho</span>`;
    }catch(e){
      b.disabled = false; b.textContent = "🔔 Ativar notificações neste aparelho";
      alert("Não consegui ativar as notificações: " + (e && e.message || e) + (e && e.android ? ".\n\nNo celular, confira:\n1. Configurações > Apps > Chrome > Notificações: permitidas.\n2. Configurações > Apps > Chrome e Google Play Services > Bateria: sem restrições (e Início automático ligado, em Xiaomi).\n3. Dados móveis/Wi-Fi em segundo plano liberados para o Chrome.\n4. Play Store: atualizar Chrome e Google Play Services.\nDepois feche o Chrome por completo e tente de novo." : ""));
    }
  };
  box.appendChild(b);
  return box;
};

// Mantém o registro do aparelho em dia (o token de envio pode mudar com o tempo).
(function renovar(tentativas){
  if(!notificacoesAtivas()) return;
  if(!(window.fvsLogado && window.fvsLogado()) || !getApps().length){ if(tentativas < 30) setTimeout(()=>renovar(tentativas+1), 2000); return; }
  registrarAparelho(false).catch(e=>console.warn("Notificações:", e && e.message || e));
})(0);
