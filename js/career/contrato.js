const CT_GRACE=30,CT_SPLIT_FALLBACK=180,CT_IDS=Object.freeze(["yes","neg","o90","o80","o70","back","sign","later","close"]),CT_OFFERS=Object.freeze({o90:.9,o80:.8,o70:.7}),CT={chat:null,want:"",tok:0},ctOk=()=>!!(CAR.ready&&CAR.me&&Array.isArray(CAR.me.players)&&!CAR.job),ctDate=()=>num(CAR.date,0,1e15,0),ctBegin=t=>num(t&&t.since,0,1e15,0)||num(t&&t.from,0,1e15,0),ctEnd=t=>{const e=t&&t.contract;if(!e||typeof e!="object")return 0;const n=ctBegin(e);return n?n+num(e.months,1,120,12)*30*_DAY:0},ctDays=t=>(ctEnsure(t),Math.ceil((ctEnd(t)-ctDate())/_DAY));function ctEnsure(t){if(!t||typeof t!="object"||typeof t.name!="string")return null;const e=t.contract&&typeof t.contract=="object"?t.contract:null;if(e&&ctBegin(e))return e;const n=sqRnd(t.name,"ct0"),o=n[0]<.4?12:n[0]<.8?24:36,s=Math.floor(n[1]*.5*o*30)*_DAY,c=e?num(e.wage,0,1e8,0):0;return t.contract={wage:c>0?c:carWage(t),months:o,from:e?num(e.from,0,1e15,0):0,since:Math.max(Date.UTC(SEASON_FIRST_YEAR,0,1),ctDate()-s),w:0},t.contract}const ctAll=()=>{ctOk()&&CAR.me.players.forEach(ctEnsure)},ctWage=t=>{const e=ctEnsure(t);return e?num(e.wage,0,1e8,0):carWage(t)};function ctLeftTxt(t){const e=ctDays(t);if(e<=0)return"Vencido";if(e<60)return e+(e===1?" dia":" dias");const n=Math.round(e/30);if(n<12)return n+" meses";const o=Math.floor(n/12),s=n%12;return o+(o===1?" ano":" anos")+(s?" e "+s+(s===1?" m\xEAs":" meses"):"")}function ctSplitDays(t){const e=SEASON_STAGES.indexOf(t);if(e<0)return 180;let n=-1;for(let i=1;i<=SEASON_STAGES.length&&n<0;i++)SEASON_STAGES[(e+i)%SEASON_STAGES.length].kind==="split"&&(n=(e+i)%SEASON_STAGES.length);if(n<0)return 180;const o=SEASON_STAGES[e].start,s=SEASON_STAGES[n].start,c=Math.round((s[0]*30.4+s[1]-(o[0]*30.4+o[1])+365)%365);return c>0?c:180}const ctWarnNow=t=>ctDays(t)<=ctSplitDays(SEASON_STAGES[num(CAR.stage,0,SEASON_STAGES.length-1,0)])+30,ctStageK=()=>Number.isInteger(CAR.stage)&&CAR.stage>=0&&CAR.stage<SEASON_STAGES.length?CAR.stage:0,ctYear=()=>Math.round(num(CAR.year,2e3,9e3,SEASON_FIRST_YEAR));function ctMsgPush(t){MK.msg.push(t),MK.msg.length>MK_MSG_MAX&&MK.msg.splice(0,MK.msg.length-MK_MSG_MAX)}const ctMsgDrop=t=>{const e=String(t.name).slice(0,40);MK.msg=MK.msg.filter(n=>!(n.t===9&&n.n===e))};function ctMsgWarn(t,e,n){ctRival(t),ctMsgDrop(t),ctMsgPush({n:String(t.name).slice(0,40),a:Math.round(num(e,0,100,0)),b:Math.round(num(n,1,5,1)),t:9,v:0,k:ctStageK(),y:ctYear()})}function ctMsgOut(t,e){const n=e?ALL_TEAMS.indexOf(e):-1;ctMsgPush({n:String(t.name).slice(0,40),a:0,b:0,t:n>=0?11:10,v:n>=0?Math.min(1e6,n):0,k:ctStageK(),y:ctYear()})}function ctLeave(t){const e=CAR.me,n=ctOk()?e.players.indexOf(t):-1;if(n<0)return!1;const o=!!t.isStarter,s=t.lane,c=sqRnd(String(t.name)+"|"+ctYear()+"|"+ctStageK(),"ctl");rtForget(t),e.players.splice(n,1),ctMsgDrop(t),typeof t.ico=="number"&&Number.isFinite(t.ico)&&(IMG.extraPhotos[String(t.name).toUpperCase()]=IMG.profileIcon(t.ico));const v=ctRivalOf(t);delete t.contract;let i=null;const l=v||(c[0]<.6&&typeof iaBuyer=="function"?iaBuyer(e,t,0,c[1]):null);if(l){const r=l.players.find(f=>f.isStarter&&f.lane===t.lane),a=!r||num(t.over,0,100,0)>num(r.over,0,100,0);r&&a&&(r.isStarter=!1);const u=mkNewPlayer(t,a,e);l.players.push(u),r&&a&&l.players.length>MK_ROSTER&&typeof iaDismiss=="function"&&iaDismiss(l,r),MK.seq=Math.min(1e6,MK.seq+1),iaNews(0,l,e,u,0),i=l}else iaNews(4,e,null,t,0,!0),iaFaAdd(t,e);if(o&&LANES.indexOf(s)>=0){const r=e.players.filter(a=>!a.isStarter&&a.lane===s).sort((a,u)=>num(u.over,0,100,0)-num(a.over,0,100,0))[0];r&&(r.isStarter=!0)}return ctMsgOut(t,i),roFinance(),!0}function ctStage(t){if(!ctOk()||!t||(ctAll(),CAR.me.players.slice().forEach(n=>{ctEnd(n)-ctDate()<=30*_DAY&&ctLeave(n)}),t.kind!=="split"))return;const e=ctSplitDays(t)+30;CAR.me.players.forEach(n=>{const o=n.contract,s=ctDays(n);o&&s<=e&&num(o.w,0,5,0)<1&&(o.w=1,ctMsgWarn(n,s,1))})}function ctDaily(){ctOk()&&(ctAll(),CAR.me.players.forEach(t=>{const e=t.contract,n=ctDays(t);if(!e||n<=0)return;const o=n<=7?5:n<=14?4:n<=30?3:n<=60?2:0;o>num(e.w,0,5,0)&&(e.w=o,ctMsgWarn(t,n,o))}))}const CT_MAX_DAYS=365,ctAskWage=t=>ctAskAdj(t,carWageOf(t.over)*1.1),ctAskMonths=t=>{const e=Math.floor(num(t.age,14,60,20));return e<=21?36:e<=26?24:12},ctChance=t=>t>=1?1:t>=.9?.75:t>=.8?.45:t>=.7?.2:0,ctRoll=t=>sqRnd(String(t.name)+"|ctn|"+Math.floor(ctDate()/(30*_DAY)),"ctn")[0],ctAccepts=(t,e,n)=>n>=e||ctRoll(t)<ctChance(n/e);function ctSign(t){const e=t&&t.p;if(!ctOk()||!e||CAR.me.players.indexOf(e)<0)return!1;const n=Math.round(num(t.offer,0,1e8,0)),o=ctEnsure(e);if(n<1e3||!o||ctDays(e)>CT_MAX_DAYS)return!1;const s=Math.ceil(Math.max(0,ctEnd(e)-ctDate())/_DAY/30);return e.contract={wage:n,months:Math.min(120,s+Math.max(12,Math.round(num(t.months,1,120,12)))),from:num(o.from,0,1e15,0),since:Math.max(1,ctDate()),w:0},ctMsgDrop(e),roFinance(),!0}const ctOpt=(t,e,n,o)=>({id:t,label:e,k:n||"",dis:!!o}),ctSnap=(t,e,n)=>({prof:{over:Math.round(num(t.p.over,0,100,50)),age:Math.floor(num(t.p.age,14,60,20)),pot:plPotOf(t.p),wage:e,months:t.months},r:{lane:t.p.lane},nick:t.nick,cst:n,cfrom:ctDate()}),ctNew=t=>({p:t,nick:t.name,ask:ctAskWage(t),months:ctAskMonths(t),offer:0,msgs:[],opts:[],busy:!1,typing:!1,rn:0,tok:++CT.tok,started:!1}),ctFocus=()=>setTimeout(()=>{const t=document.querySelector("#ct-foot .sq-o:not(:disabled)");t&&t.focus({preventScroll:!0})},0);function ctMsgHtml(t,e){return t.w==="k"?sqcCardHtml(t.snap):t.w==="s"?html`<div class="sq-m sys"><p>${t.t}</p></div>`:t.w==="c"?html`<div class="sq-m me"><p>${t.t}</p></div>`:html`<div class="sq-m them">${_img(IMG.playerPhotoHD(e.nick),"sq-mav",!0)}<p>${t.t}</p></div>`}function ctMsgsHtml(){const t=CT.chat;return html`${_j(t.msgs.map(e=>ctMsgHtml(e,t)))}${t.typing?html`<div class="sq-m them">${_img(IMG.playerPhotoHD(t.nick),"sq-mav",!0)}<span class="sq-dots" aria-label="digitando"><i></i><i></i><i></i></span></div>`:""}`}function ctFootHtml(){const t=CT.chat;return t.busy||!t.opts.length?html`<p class="sq-wait" aria-hidden="true"></p>`:html`<div class="sq-os">${_j(t.opts.map(e=>html`<button type="button" class="sq-o ${e.k}" data-act="ctopt" data-o="${e.id}" ${e.dis?raw("disabled"):""}>${e.label}</button>`))}</div>`}function ctPhoneHtml(){const t=CT.chat;if(!t)return html`<aside class="sq-ph" id="ct-ph" hidden></aside>`;const e=hasOwn(SQ_LNAME,t.p.lane)?SQ_LNAME[t.p.lane]:"";return html`<aside class="sq-ph on" id="ct-ph" aria-label="${"Celular: renova\xE7\xE3o de "+t.nick}">
    <div class="sq-scr">
      <div class="sq-sb" aria-hidden="true"><span id="ct-clk">${sqcTime()}</span><i class="sq-bat"></i></div>
      <header class="sq-ch">
        ${_img(IMG.playerPhotoHD(t.nick),"sq-hav")}
        <span class="sq-hn"><b>${t.nick}</b><small><i class="sq-on" aria-hidden="true"></i>online · ${e} · renovação</small></span>
        <button type="button" class="sq-x x-btn" data-act="ctclose" aria-label="Fechar o celular" title="Fechar">×</button>
      </header>
      <div class="sq-msgs" id="ct-msgs" role="log" aria-live="polite">${ctMsgsHtml()}</div>
      <footer class="sq-foot" id="ct-foot">${ctFootHtml()}</footer>
    </div>
    ${_img(SQC_FRAME,"sq-frame")}
  </aside>`}function ctDraw(t){const e=CT.chat,n=$("ct-msgs"),o=$("ct-foot");if(e){if(!n||!o){const s=$("ct-ph");s&&(s.outerHTML=String(ctPhoneHtml()));return}n.style.setProperty("--bl",(t?0:Math.pow(SQC_DECAY,num(e.rn,0,99,0))).toFixed(3)),n.innerHTML=String(ctMsgsHtml()),o.innerHTML=String(ctFootHtml()),n.scrollTop=n.scrollHeight}}function ctPlay(t,e){const n=CT.chat;if(!n)return;const o=n.tok,s=t.slice(),c=()=>CT.chat===n&&n.tok===o&&APP.screen==="roster";let i=!1;n.busy=!0,n.opts=[],ctDraw();const l=a=>{n.msgs.push(a),n.msgs.length>SQC_CAP&&n.msgs.shift()},r=()=>{if(!c())return;const a=s.shift();if(!a){n.busy=!1,n.typing=!1,e&&e(),ctDraw(i);return}a.w==="p"?(n.typing=!0,ctDraw(),setTimeout(()=>{c()&&(n.typing=!1,l(a),ctDraw(),n.rn++,r())},sqcWait(a.t))):(a.w==="k"&&(i=!0),l(a),ctDraw(i),setTimeout(r,420))};r()}const ctMain=t=>[ctOpt("yes","Aceitar o que ele pede","pri"),ctOpt("neg","Negociar o sal\xE1rio"),ctOpt("later","Agora n\xE3o")],ctOffer=(t,e)=>Math.round(t.ask*CT_OFFERS[e]/1e3)*1e3,ctOffers=t=>Object.keys(CT_OFFERS).map(e=>ctOpt(e,"Oferecer "+_usd(ctOffer(t,e)))).concat([ctOpt("back","Voltar")]);function ctSignOpts(t){t.opts=[ctOpt("sign","Assinar a renova\xE7\xE3o","pri"),ctOpt("later","Agora n\xE3o")],ctFocus()}const ctEndOpts=t=>{t.opts=[ctOpt("close","Fechar o celular","pri")],ctFocus()};function ctStart(){const t=CT.chat;if(!t||t.started)return;t.started=!0;const e=t.p,n=ctDays(e),o=_cap(_fmt(ctEnd(e),{month:"long",year:"numeric"})),s=(n>0?"Meu contrato vai at\xE9 "+o+". Quero continuar aqui, mas preciso de um sal\xE1rio justo.":"Meu contrato j\xE1 venceu, coach. Quero continuar aqui, mas preciso de um sal\xE1rio justo.")+" Pelo que eu rendo, pe\xE7o "+_usd(t.ask)+" por m\xEAs, por "+t.months+" meses.";if(n>CT_MAX_DAYS){ctPlay([{w:"c",t:"Oi, "+t.nick+". Vamos falar da renova\xE7\xE3o do seu contrato?"},{w:"p",t:"Meu contrato vai at\xE9 "+o+", ainda falta bastante tempo, coach. Prefiro conversar sobre a renova\xE7\xE3o quando faltar menos de 1 ano."}],()=>ctEndOpts(t));return}ctPlay([{w:"c",t:"Oi, "+t.nick+". Vamos falar da renova\xE7\xE3o do seu contrato?"},{w:"p",t:s}].concat(ctTalk(e),[{w:"k",snap:ctSnap(t,t.ask,"open")}]),()=>{t.opts=ctMain(t),ctFocus()})}function ctOpenChat(t){const e=ctOk()?CAR.me.players[t]:null;if(!e||typeof e.name!="string")return;ctEnsure(e),CT.chat=ctNew(e);const n=$("ct-ph");n&&(n.outerHTML=String(ctPhoneHtml())),ctStart()}function ctBuild(){CT.chat=null;const t=CT.want;if(CT.want="",!t||!ctOk())return-1;const e=CAR.me.players.findIndex(n=>n&&n.name===t);return e<0?-1:(ctEnsure(CAR.me.players[e]),CT.chat=ctNew(CAR.me.players[e]),e)}function ctClose(){CT.chat=null;const t=$("ct-ph");t&&(t.outerHTML=String(ctPhoneHtml()))}function ctChoose(t){const e=CT.chat;if(!e)return;const n=e.p;if(t==="close"){ctClose();return}if(t==="later"){ctPlay([{w:"c",t:"Agora n\xE3o. Voltamos a falar disso depois."},{w:"p",t:"Tudo bem, coach, mas n\xE3o demore. Meu contrato continua correndo."}],()=>ctEndOpts(e));return}if(t==="back"){ctPlay([{w:"c",t:"Deixa eu pensar melhor."},{w:"p",t:"Sem problema. Me diga o que prefere."}],()=>{e.opts=ctMain(e),ctFocus()});return}if(t==="yes"){e.offer=e.ask,ctPlay([{w:"c",t:"Aceito o valor que voc\xEA pediu."},{w:"p",t:"Fechado, coach! Vamos assinar."}],()=>ctSignOpts(e));return}if(t==="neg"){ctPlay([{w:"c",t:"Podemos negociar o sal\xE1rio?"},{w:"p",t:"Posso ouvir uma proposta. Quanto voc\xEA oferece por m\xEAs?"}],()=>{e.opts=ctOffers(e),ctFocus()});return}if(hasOwn(CT_OFFERS,t)){const o=ctOffer(e,t),s=ctAccepts(n,e.ask,o);ctPlay([{w:"c",t:"Posso pagar "+_usd(o)+" por m\xEAs."}].concat(s?[{w:"p",t:"Esse valor est\xE1 \xF3timo. Fechado!"},{w:"k",snap:ctSnap(e,o,"open")}]:[{w:"p",t:"Esse valor est\xE1 abaixo do que eu valho. Preciso de mais."}]),()=>{s?(e.offer=o,ctSignOpts(e)):(e.opts=ctOffers(e),ctFocus())});return}if(t==="sign"){if(!ctSign(e)){navToast("N\xE3o foi poss\xEDvel renovar: jogador fora do elenco."),e.opts=[ctOpt("close","Fechar o celular")],ctDraw();return}AUDIO.play("menu-confirm"),e.months=num(n.contract&&n.contract.months,1,120,e.months),typeof roUpdate=="function"&&roUpdate(),ctPlay([{w:"c",t:"Ent\xE3o est\xE1 combinado. Assino a renova\xE7\xE3o."},{w:"p",t:"Obrigado pela confian\xE7a, coach! Vou dar o meu melhor."},{w:"k",snap:ctSnap(e,e.offer,"signed")}],()=>ctEndOpts(e))}}const CT_ACTS={ctclose:()=>ctClose(),ctopt:t=>{const e=CT.chat;if(!e||e.busy)return;const n=String(t.dataset.o||""),o=e.opts.find(s=>s.id===n);!o||o.dis||CT_IDS.indexOf(n)<0||ctChoose(n)}};$("app").addEventListener("click",t=>{if(APP.screen!=="roster"||!t.target.closest)return;const e=t.target.closest("[data-act]");if(!e||e.disabled||!e.closest("#ct-ph"))return;const n=e.dataset.act;hasOwn(CT_ACTS,n)&&CT_ACTS[n](e)}),document.addEventListener("screenshown",()=>{APP.screen==="roster"&&CT.chat&&!CT.chat.started&&ctStart()}),setInterval(()=>{const t=$("ct-clk");t&&(t.textContent=sqcTime())},1e4);

// --- Cạnh tranh gia hạn (rv/rw/nr nằm trong p.contract; ctSign tạo hợp đồng mới nên tự xóa) ---
// rv: 0 chưa xét · -1 không có đội hỏi · n>0 là ALL_TEAMS[n-1]. rw: lương đội đó đề nghị. nr: 1 sau khi HLV từ chối đơn xin đi.
const CT_RIVAL_MAX = 2,
  CT_RIVAL_P = 0.6,
  CT_NR_MUL = 1.3,
  CT_LOYAL_DAYS = 540;
const ctRivalTeamOf = (c) => {
  const i = Math.round(num(c && c.rv, -1, 1e6, 0)) - 1;
  return i >= 0 && i < ALL_TEAMS.length ? ALL_TEAMS[i] : null;
};
const ctWonRecent = () =>
  !!(CAR.me && typeof tfTeamList == "function" && tfTeamList(CAR.me.id, 0).some((x) => x.y >= ctYear() - 1));
// Tham vọng suy từ tuổi, OVR, thời gian gắn bó; chỉ là hệ số nhân vào mức đòi.
function ctAmb(p) {
  const age = Math.floor(num(p.age, 14, 60, 20)),
    ov = num(p.over, 0, 100, 50),
    won = ctWonRecent(),
    jd = num(p.jd, 0, 1e15, 0);
  // shortcut: không có jd (đội hình ban đầu) thì tính từ năm đầu sự nghiệp; sai nếu HLV đã đổi đội.
  const days = jd ? (ctDate() - jd) / _DAY : (ctYear() - SEASON_FIRST_YEAR) * 365;
  if (days >= CT_LOYAL_DAYS) return { k: "loyal", m: 0.9 };
  if (ov >= 80 && age >= 20 && age <= 26 && !won) return { k: "hunt", m: 1.2 };
  return won ? { k: "won", m: 0.9 } : { k: "", m: 1 };
}
function ctAskAdj(p, base) {
  const c = p.contract || {},
    a = ctAmb(p);
  let w = base * a.m * (c.nr ? CT_NR_MUL : 1);
  if (ctRivalTeamOf(c)) w = Math.max(w, num(c.rw, 0, 1e8, 0) * (a.k === "loyal" ? 0.9 : 1));
  return Math.max(1e3, Math.round(w / 1e3) * 1e3);
}
// Gọi lúc gửi cảnh báo hết hạn: chọn sẵn một lần, cố định theo tuyển thủ + split để tải lại trang không đổi kết quả.
function ctRival(p) {
  const c = ctEnsure(p);
  if (!c || c.rv || !ctOk() || typeof iaBuyer != "function") return;
  const ov = num(p.over, 0, 100, 50),
    star = !!p.isStarter && (ov >= 75 || (Math.floor(num(p.age, 14, 60, 20)) <= 21 && num(plPotOf(p), 0, 100, 0) >= ov + 8)),
    // shortcut: giới hạn theo số ca đang mở trong đội, không theo split; đủ để không spam.
    busy = CAR.me.players.filter((x) => x && x.contract && x.contract.rv > 0).length,
    r = sqRnd(String(p.name).slice(0, 24) + "|" + ctYear() + "|" + ctStageK(), "ctr"),
    tm = star && busy < CT_RIVAL_MAX && r[0] < CT_RIVAL_P ? iaBuyer(CAR.me, p, 0, r[1]) : null;
  c.rv = tm ? ALL_TEAMS.indexOf(tm) + 1 : -1;
  if (tm) c.rw = Math.round((carWageOf(p.over) * (1.15 + 0.25 * r[2])) / 1e3) * 1e3;
}
// Hết hạn mà không gia hạn: sang đúng đội đã hỏi, nếu đội đó vẫn còn chỗ.
function ctRivalOf(p) {
  const tm = ctRivalTeamOf(p && p.contract);
  return tm && !mkMine(tm) && Array.isArray(tm.players) && mkRoomFor(tm, p) && !mkHasName(tm, p) ? tm : null;
}
function ctRefused(p) {
  const c = ctEnsure(p);
  c && (c.nr = 1);
}
const ctTitle = () => {
  ctOk() && CAR.me.players.forEach((p) => p && p.contract && (p.contract.nr = 0));
};
function ctRivalNote(p) {
  const tm = p && ctRivalTeamOf(p.contract);
  return tm ? " " + I18N.t("{0} ofereceu {1} por mês para tirá-lo do time.", tm.name, _usd(num(p.contract.rw, 0, 1e8, 0))) : "";
}
// Câu thoại thêm khi mở chat gia hạn.
function ctTalk(p) {
  const c = p.contract || {},
    a = ctAmb(p),
    tm = ctRivalTeamOf(c),
    out = [];
  c.nr && out.push(I18N.t("Depois que você recusou minha saída, perdi a vontade de ficar. Só renovo com uma proposta bem melhor."));
  tm && out.push(I18N.t("O {0} me ofereceu {1} por mês. Se você cobrir, eu fico.", tm.name, _usd(num(c.rw, 0, 1e8, 0))));
  a.k === "hunt" && out.push(I18N.t("Quero disputar títulos. Sem troféus recentes aqui, preciso de mais motivos para ficar."));
  a.k === "loyal" && out.push(I18N.t("Gosto muito daqui, então faço um desconto para continuar."));
  a.k === "won" && out.push(I18N.t("O time está ganhando títulos, isso pesa a favor de ficar."));
  return out.map((t) => ({ w: "p", t }));
}
