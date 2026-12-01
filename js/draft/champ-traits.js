"use strict";
const CT_TAGS=Object.freeze(["knockup","yasuo","dash","antiDash","tankBuster","antiEngage","hardEngage","dive","aoeUlt","hypercarry","enchanter","antiAssassin","sustain","burst","global","reset","hook","poke","juggernaut","shield","antiShield"]);
const CHAMP_TRAITS=Object.freeze((()=>{
  const m={
    Aatrox:["knockup","sustain","juggernaut","dive"],
    Ahri:["dash","burst"],
    Akali:["dash","burst","dive"],
    Akshan:["dash","burst","reset"],
    Alistar:["knockup","hardEngage","antiEngage","dive"],
    Ambessa:["dash","dive","hardEngage","burst"],
    Amumu:["hardEngage","aoeUlt","dive","tankBuster"],
    Anivia:["antiEngage","antiDash","aoeUlt"],
    Annie:["burst","hardEngage","aoeUlt","shield"],
    Aphelios:["hypercarry","aoeUlt"],
    Ashe:["hardEngage","global","poke"],
    AurelionSol:["hypercarry","aoeUlt","global"],
    Aurora:["dash","aoeUlt","burst"],
    Azir:["knockup","antiEngage","dash","hypercarry","aoeUlt"],
    Bard:["aoeUlt","hardEngage","sustain"],
    Belveth:["knockup","dash","tankBuster","reset"],
    Blitzcrank:["hook","knockup","antiShield","burst"],
    Brand:["tankBuster","aoeUlt","poke"],
    Braum:["knockup","antiEngage","antiAssassin","shield"],
    Briar:["dive","hardEngage","sustain","global"],
    Caitlyn:["poke","antiDash"],
    Camille:["dive","hardEngage","tankBuster","dash"],
    Cassiopeia:["antiDash","antiEngage","tankBuster","aoeUlt"],
    Chogath:["knockup","tankBuster","sustain","antiAssassin"],
    Corki:["poke","dash","burst"],
    Darius:["juggernaut","hook","sustain","reset"],
    Diana:["dive","hardEngage","aoeUlt","dash","shield"],
    DrMundo:["juggernaut","sustain"],
    Draven:["global","burst"],
    Ekko:["dash","dive","burst"],
    Elise:["dive","burst"],
    Evelynn:["burst","antiTank","tankBuster"],
    Ezreal:["dash","poke","global"],
    Fiddlesticks:["aoeUlt","hardEngage","sustain","antiAssassin"],
    Fiora:["dash","tankBuster","sustain"],
    Fizz:["dash","dive","burst"],
    Galio:["knockup","hardEngage","antiEngage","global","antiAssassin","shield"],
    Gangplank:["global","aoeUlt","poke","sustain"],
    Garen:["juggernaut","tankBuster","sustain"],
    Gnar:["knockup","hardEngage","aoeUlt","dash","tankBuster"],
    Gragas:["knockup","antiEngage","hardEngage","dash","sustain"],
    Graves:["dash","burst"],
    Gwen:["tankBuster","dash","sustain"],
    Hecarim:["hardEngage","dive","knockup","sustain"],
    Heimerdinger:["antiEngage","poke"],
    Hwei:["poke","aoeUlt","antiEngage","shield"],
    Illaoi:["juggernaut","sustain","antiEngage"],
    Irelia:["dash","dive","sustain","reset"],
    Ivern:["enchanter","shield","knockup","antiAssassin"],
    Janna:["knockup","antiEngage","antiDash","enchanter","shield","antiAssassin"],
    JarvanIV:["knockup","hardEngage","dive","dash","aoeUlt"],
    Jax:["dash","dive","tankBuster"],
    Jayce:["poke","burst","dash"],
    Jhin:["poke","burst"],
    Jinx:["hypercarry","reset","global"],
    KSante:["knockup","dash","antiEngage","juggernaut","shield"],
    Kaisa:["dash","hypercarry","tankBuster","dive"],
    Kalista:["knockup","dash","hardEngage"],
    Karma:["poke","enchanter","shield"],
    Karthus:["global","aoeUlt","poke"],
    Kassadin:["dash","burst"],
    Katarina:["dash","reset","burst","aoeUlt"],
    Kayle:["hypercarry","antiAssassin","sustain"],
    Kayn:["dash","dive","sustain","tankBuster","burst"],
    Kennen:["hardEngage","aoeUlt","poke"],
    Khazix:["dash","burst","reset"],
    Kindred:["dash","antiAssassin","tankBuster"],
    Kled:["hardEngage","dive","dash"],
    KogMaw:["hypercarry","tankBuster","poke"],
    Leblanc:["dash","burst"],
    LeeSin:["knockup","dash","dive","antiEngage"],
    Leona:["hardEngage","dive","antiAssassin"],
    Lillia:["aoeUlt","tankBuster"],
    Lissandra:["antiDash","antiAssassin","hardEngage","aoeUlt"],
    Locke:["dash","burst","dive"],
    Lucian:["dash","burst"],
    Lulu:["knockup","enchanter","antiAssassin","shield"],
    Lux:["poke","burst","shield"],
    Malphite:["knockup","hardEngage","aoeUlt","shield"],
    Malzahar:["antiDash","antiAssassin","tankBuster"],
    Maokai:["hardEngage","antiEngage","aoeUlt","sustain"],
    MasterYi:["dash","reset","tankBuster","hypercarry"],
    Mel:["antiEngage","poke","burst","aoeUlt"],
    Milio:["enchanter","antiEngage","shield","sustain"],
    MissFortune:["aoeUlt","poke","burst"],
    Mordekaiser:["juggernaut","sustain","tankBuster"],
    Morgana:["antiEngage","shield","aoeUlt"],
    Naafiri:["dash","dive","burst"],
    Nami:["knockup","enchanter","sustain","aoeUlt"],
    Nasus:["juggernaut","sustain","antiDash"],
    Nautilus:["hook","knockup","hardEngage","antiDash","shield"],
    Neeko:["knockup","hardEngage","aoeUlt"],
    Nidalee:["poke","sustain","dash"],
    Nilah:["dash","aoeUlt","hypercarry","sustain"],
    Nocturne:["dive","global","hardEngage"],
    Nunu:["knockup","hardEngage","sustain"],
    Olaf:["juggernaut","dive","sustain"],
    Orianna:["knockup","aoeUlt","shield","poke"],
    Ornn:["knockup","hardEngage","aoeUlt"],
    Pantheon:["global","dive","burst","antiAssassin"],
    Poppy:["antiDash","antiEngage","knockup","shield"],
    Pyke:["hook","dash","reset","burst"],
    Qiyana:["dash","burst","aoeUlt"],
    Quinn:["dash","burst","antiDash"],
    Rakan:["knockup","hardEngage","dash","enchanter","shield"],
    Rammus:["hardEngage","antiDash","antiAssassin"],
    RekSai:["knockup","dash","dive"],
    Rell:["knockup","hardEngage","aoeUlt","antiShield","dash"],
    Renata:["antiEngage","enchanter","aoeUlt","shield"],
    Renekton:["dash","dive","sustain","antiShield"],
    Rengar:["dive","burst","sustain"],
    Riven:["knockup","dash","dive","shield","burst"],
    Rumble:["aoeUlt","poke","shield"],
    Ryze:["global","burst","hypercarry"],
    Samira:["dash","reset","aoeUlt"],
    Sejuani:["knockup","hardEngage","dive"],
    Senna:["global","poke","enchanter","sustain","hypercarry"],
    Seraphine:["aoeUlt","enchanter","shield","sustain","poke"],
    Sett:["juggernaut","hardEngage","shield","tankBuster"],
    Shaco:["dash","burst"],
    Shen:["global","antiAssassin","shield","dive"],
    Shyvana:["dive","aoeUlt","juggernaut"],
    Singed:["juggernaut","antiDash"],
    Sion:["knockup","hardEngage","juggernaut","shield"],
    Sivir:["hypercarry","aoeUlt"],
    Skarner:["hardEngage","knockup","juggernaut","shield"],
    Smolder:["hypercarry","poke","aoeUlt"],
    Sona:["enchanter","aoeUlt","shield","sustain"],
    Soraka:["enchanter","global","sustain","antiEngage"],
    Swain:["hook","sustain","aoeUlt","juggernaut"],
    Sylas:["dash","dive","sustain","burst"],
    Syndra:["antiDash","burst","poke"],
    TahmKench:["knockup","antiAssassin","shield","sustain"],
    Taliyah:["antiDash","knockup","global","poke"],
    Talon:["dash","burst","dive"],
    Taric:["antiEngage","antiAssassin","enchanter","sustain","shield"],
    Teemo:["poke","antiDash"],
    Thresh:["hook","knockup","antiEngage","shield"],
    Tristana:["dash","reset","hypercarry","antiEngage"],
    Trundle:["tankBuster","juggernaut","sustain"],
    Tryndamere:["dash","dive","sustain"],
    TwistedFate:["global","burst","antiDash"],
    Twitch:["hypercarry","aoeUlt"],
    Udyr:["juggernaut","sustain","shield"],
    Urgot:["juggernaut","tankBuster","shield"],
    Varus:["poke","tankBuster","aoeUlt","hardEngage"],
    Vayne:["tankBuster","hypercarry","dash","antiEngage"],
    Veigar:["antiDash","burst","aoeUlt"],
    Velkoz:["poke","tankBuster","aoeUlt"],
    Vex:["antiDash","burst","dive","aoeUlt"],
    Vi:["knockup","hardEngage","dive","dash","tankBuster"],
    Viego:["reset","dash","dive","tankBuster"],
    Viktor:["aoeUlt","poke","hypercarry"],
    Vladimir:["sustain","aoeUlt","burst"],
    Volibear:["juggernaut","dive","sustain","shield"],
    Warwick:["dive","sustain","hardEngage"],
    MonkeyKing:["knockup","hardEngage","dive","dash","aoeUlt"],
    Xayah:["antiEngage","antiAssassin","hypercarry"],
    Xerath:["poke","global"],
    XinZhao:["knockup","dive","hardEngage","dash","antiEngage"],
    Yasuo:["yasuo","knockup","dash","hypercarry"],
    Yone:["knockup","dash","dive","aoeUlt","hypercarry"],
    Yorick:["juggernaut","sustain","antiDash"],
    Yunara:["hypercarry","dash"],
    Yuumi:["enchanter","sustain","shield"],
    Zaahen:["dash","dive","juggernaut"],
    Zac:["knockup","hardEngage","dive","dash","sustain"],
    Zed:["dash","burst"],
    Zeri:["dash","hypercarry","aoeUlt"],
    Ziggs:["poke","aoeUlt","global"],
    Zilean:["antiAssassin","enchanter","aoeUlt"],
    Zoe:["poke","burst"],
    Zyra:["knockup","antiEngage","poke","aoeUlt"]
  };
  const out=Object.create(null);
  for(const k of Object.keys(m))out[k]=Object.freeze(m[k].filter(t=>CT_TAGS.indexOf(t)>=0));
  return out;
})());

function ctTraits(id){return hasOwn(CHAMP_TRAITS,id)?CHAMP_TRAITS[id]:[]}
function ctHas(c,tag){
  if(!c)return!1;
  const id=typeof c=="string"?c:c.id;
  if(ctTraits(id).indexOf(tag)>=0)return!0;
  if(typeof c=="object"&&typeof c.has=="function")return c.has(tag);
  const p=typeof CHAMP_PROFILES<"u"&&hasOwn(CHAMP_PROFILES,id)?CHAMP_PROFILES[id]:null;
  return!!(p&&Array.isArray(p[5])&&p[5].indexOf(tag)>=0);
}

const CT_CNT_CAP=4.5,CT_CMB_CAP=4.0;
const CT_COUNTERS=Object.freeze([
  {id:"anti_dash",fx:"antiDash",title:"Anti-Dash",desc:"Trava campe\xF5es com alta mobilidade.",atk:["antiDash"],def:["dash"],minDef:2,base:1.3,step:.45,max:2.2},
  {id:"tank_buster",fx:"tankBuster",title:"Derrete Tank",desc:"Causa muito dano contra comps pesadas.",atk:["tankBuster"],def:["tank","juggernaut"],minDef:2,base:1.4,step:.45,max:2.3},
  {id:"anti_engage",fx:"antiEngage",title:"Desengaje",desc:"Anula inicia\xE7\xF5es fortes e dive inimigo.",atk:["antiEngage"],def:["hardEngage","dive"],minDef:2,base:1.3,step:.45,max:2.2},
  {id:"anti_assassin",fx:"antiAssassin",title:"Anti-Assassino",desc:"Protege os carrys contra burst e abate r\xE1pido.",atk:["antiAssassin"],def:["assassin"],minDef:1,base:1.2,step:.4,max:2.0},
  {id:"engage_poke",fx:"engagePoke",title:"Engage vs Poke",desc:"Pune composi\xE7\xF5es de poke sem desengaje.",atk:["hardEngage"],def:["poke"],minDef:2,base:1.3,step:.35,max:2.0,needNoDef:"antiEngage"},
  {id:"poke_jugg",fx:"pokeJugg",title:"Poke vs Colosso",desc:"Mant\xE9m lutadores lentos \xE0 dist\xE2ncia.",atk:["poke"],def:["juggernaut"],minDef:2,base:1.2,step:.35,max:1.8,maxDefTag:["hardEngage",1]},
  {id:"anti_shield",fx:"antiShield",title:"Quebra-Escudo",desc:"Anula escudos e prote\xE7\xE3o inimiga.",atk:["antiShield"],def:["shield","enchanter"],minDef:2,base:1.2,step:.35,max:1.8},
  {id:"burst_sustain",fx:"antiSustain",title:"Explos\xE3o vs Cura",desc:"Finaliza alvos antes que se curem na luta.",atk:["burst","tankBuster"],minAtk:2,def:["sustain"],minDef:3,base:1.1,step:.35,max:1.7}
]);

const CT_COMBOS=Object.freeze([
  {id:"combo_knockup",fx:"knockup",name:"Tempestade de A\xE7o",desc:"Yasuo comba sua ultimate com m\xFAltiplos arremessos ao ar.",eval(L){
    const y=L.filter(c=>ctHas(c,"yasuo")),k=L.filter(c=>ctHas(c,"knockup")&&!ctHas(c,"yasuo"));
    if(!y.length||!k.length)return null;
    const cs=y.concat(k);
    return{pts:k.length>=2?2.3:1.5,champs:cs};
  }},
  {id:"combo_wombo",fx:"wombo",name:"Wombo Combo AoE",desc:"Inicia\xE7\xE3o em \xE1rea alinhada com ultimates devastadoras.",eval(L){
    const e=L.filter(c=>ctHas(c,"hardEngage")),a=L.filter(c=>ctHas(c,"aoeUlt"));
    if(!e.length||!a.length)return null;
    const u=[];e.concat(a).forEach(c=>{u.indexOf(c)<0&&u.push(c)});
    if(u.length<3||(e.length<2&&a.length<2))return null;
    return{pts:u.length>=4?2.3:1.8,champs:u};
  }},
  {id:"combo_protect",fx:"protect",name:"Proteger o Hypercarry",desc:"Peel, escudos e frontline sustentam o carry no late game.",eval(L){
    const h=L.filter(c=>ctHas(c,"hypercarry")),e=L.filter(c=>ctHas(c,"enchanter")),p=L.filter(c=>ctHas(c,"antiEngage")||ctHas(c,"tank"));
    if(!h.length||!e.length||!p.length)return null;
    const u=[];h.concat(e,p).forEach(c=>{u.indexOf(c)<0&&u.push(c)});
    if(u.length<3)return null;
    return{pts:e.length>=2?2.2:1.8,champs:u};
  }},
  {id:"combo_global",fx:"global",name:"Press\xE3o Global",desc:"Ultimates globais criam superioridade num\xE9rica em qualquer lado.",eval(L){
    const g=L.filter(c=>ctHas(c,"global")),d=L.filter(c=>ctHas(c,"dive")||ctHas(c,"hardEngage"));
    if(g.length<2||!d.length)return null;
    const u=[];g.concat(d).forEach(c=>{u.indexOf(c)<0&&u.push(c)});
    if(u.length<3)return null;
    return{pts:g.length>=3?2.2:1.7,champs:u};
  }},
  {id:"combo_reset",fx:"reset",name:"Correntes de Reset",desc:"Um abate dispara uma cascata de resets na luta.",eval(L){
    const r=L.filter(c=>ctHas(c,"reset")),e=L.filter(c=>ctHas(c,"hardEngage")),b=L.filter(c=>ctHas(c,"burst")||ctHas(c,"dive")||ctHas(c,"enchanter"));
    if(!r.length||!e.length||!b.length)return null;
    const u=[];r.concat(e,b).forEach(c=>{u.indexOf(c)<0&&u.push(c)});
    if(u.length<3)return null;
    return{pts:r.length>=2?2.0:1.6,champs:u};
  }},
  {id:"combo_pickoff",fx:"pickoff",name:"Combo de Pickoff",desc:"Gancho ou pris\xE3o seguido de explos\xE3o imediata no alvo.",eval(L){
    const h=L.filter(c=>ctHas(c,"hook")),b=L.filter(c=>ctHas(c,"burst")||ctHas(c,"antiDash"));
    if(!h.length||!b.length)return null;
    const u=[];h.concat(b).forEach(c=>{u.indexOf(c)<0&&u.push(c)});
    if(u.length<2)return null;
    return{pts:1.4,champs:u};
  }},
  {id:"combo_poke_dis",fx:"pokeDis",name:"Cerco e Desengaje",desc:"Desgasta o inimigo de longe e impede o contra-ataque.",eval(L){
    const p=L.filter(c=>ctHas(c,"poke")),d=L.filter(c=>ctHas(c,"antiEngage"));
    if(p.length<2||!d.length)return null;
    const u=[];p.concat(d).forEach(c=>{u.indexOf(c)<0&&u.push(c)});
    if(u.length<3)return null;
    return{pts:1.6,champs:u};
  }},
  {id:"combo_dive_shield",fx:"diveShield",name:"Dive Blindado",desc:"Mergulho agressivo protegido por escudos e buffs.",eval(L){
    const d=L.filter(c=>ctHas(c,"dive")),s=L.filter(c=>ctHas(c,"shield")||ctHas(c,"enchanter"));
    if(d.length<2||!s.length)return null;
    const u=[];d.concat(s).forEach(c=>{u.indexOf(c)<0&&u.push(c)});
    if(u.length<3)return null;
    return{pts:1.5,champs:u};
  }}
]);

function ctEvaluateCounters(teamA,teamB){
  if(!Array.isArray(teamA)||!Array.isArray(teamB)||!teamA.length||!teamB.length)return[];
  const hasAny=(c,tags)=>tags.some(t=>ctHas(c,t)),out=[];
  let total=0;
  for(let i=0;i<CT_COUNTERS.length;i++){
    const r=CT_COUNTERS[i];
    if(r.needNoDef&&teamB.some(c=>ctHas(c,r.needNoDef)))continue;
    if(r.maxDefTag&&teamB.filter(c=>ctHas(c,r.maxDefTag[0])).length>r.maxDefTag[1])continue;
    const a=teamA.filter(c=>hasAny(c,r.atk)),b=teamB.filter(c=>hasAny(c,r.def));
    if(a.length<(r.minAtk||1)||b.length<r.minDef)continue;
    const extra=(b.length-r.minDef)+(a.length-(r.minAtk||1))*.5;
    let pts=Math.min(r.max,r.base+extra*r.step);
    pts=Math.round(Math.min(pts,CT_CNT_CAP-total)*10)/10;
    if(pts<=0)continue;
    total+=pts;
    out.push({id:r.id,fx:r.fx,pts:pts,a:a,b:b,title:r.title,desc:r.desc});
    if(total>=CT_CNT_CAP)break;
  }
  return out;
}

function ctEvaluateCombos(team){
  if(!Array.isArray(team)||team.length<2)return[];
  const list=[];
  for(let i=0;i<CT_COMBOS.length;i++){
    const c=CT_COMBOS[i],res=c.eval(team);
    if(res&&res.pts>0)list.push({id:c.id,fx:c.fx,pts:res.pts,champs:res.champs,name:c.name,desc:c.desc});
  }
  list.sort((a,b)=>b.pts-a.pts);
  const out=[];
  let total=0;
  for(let i=0;i<list.length&&out.length<3;i++){
    const pts=Math.round(Math.min(list[i].pts,CT_CMB_CAP-total)*10)/10;
    if(pts<=0)break;
    total+=pts;
    out.push(Object.assign({},list[i],{pts:pts}));
  }
  return out;
}

function ctHintCounters(candId,enemyIds){
  if(!candId||!Array.isArray(enemyIds)||!enemyIds.length)return[];
  const hasAny=(id,tags)=>tags.some(t=>ctHas(id,t)),out=[];
  for(let i=0;i<CT_COUNTERS.length;i++){
    const r=CT_COUNTERS[i];
    if(!hasAny(candId,r.atk))continue;
    if(r.needNoDef&&enemyIds.some(e=>ctHas(e,r.needNoDef)))continue;
    if(r.maxDefTag&&enemyIds.filter(e=>ctHas(e,r.maxDefTag[0])).length>r.maxDefTag[1])continue;
    const targets=enemyIds.filter(e=>hasAny(e,r.def));
    if(targets.length>=r.minDef)out.push({id:r.id,title:r.title,targets:targets});
  }
  return out;
}

function ctHintCombos(myIds,isUsedFn,champLookup){
  if(!Array.isArray(myIds)||!myIds.length||typeof champLookup!="function")return[];
  const base=ctEvaluateCombos(myIds).reduce((s,c)=>s+c.pts,0),baseIds=Object.create(null);
  ctEvaluateCombos(myIds).forEach(c=>{baseIds[c.id]=c.pts});
  const pool=Object.keys(CHAMP_TRAITS),cands=[];
  for(let i=0;i<pool.length;i++){
    const id=pool[i];
    if(myIds.indexOf(id)>=0||(typeof isUsedFn=="function"&&isUsedFn(id)))continue;
    const ch=champLookup(id);
    if(!ch)continue;
    const next=ctEvaluateCombos(myIds.concat([id]));
    let best=null,gain=0;
    for(let j=0;j<next.length;j++){
      const g=next[j].pts-(baseIds[next[j].id]||0);
      if(g>gain&&next[j].champs.indexOf(id)>=0){gain=g,best=next[j]}
    }
    if(best&&gain>=1.0){
      const anchorId=best.champs.find(x=>x!==id)||myIds[0],anchor=champLookup(anchorId);
      anchor&&cands.push({a:anchor,b:ch,g:best.name,gain:gain});
    }
  }
  cands.sort((a,b)=>b.gain-a.gain);
  return cands.slice(0,3);
}
