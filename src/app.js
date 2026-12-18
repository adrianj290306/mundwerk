{
const D=window.MW, L=D.langs, CATS=D.cats, CON=D.concepts;
const KEY="mundwerk.v1";
const INT={1:0,2:1,3:3,4:7,5:14};           /* Leitner: Fach → Tage bis zur nächsten Abfrage */
const LEARNED=3;                            /* ab Fach 3 gilt ein Wort als „gelernt“ */
const CONTS=["Europa","Asien","Afrika","Nordamerika","Südamerika","Ozeanien"];
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>fmt(new Date());
const addDays=(s,n)=>{const [y,m,d]=s.split("-").map(Number);return fmt(new Date(y,m-1,d+n))};
const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim(); /* für Tipp-Quiz (Etappe 2) */
const ready=c=>!!L[c];
const isHome=c=>!!L[c]?.home;
const words=c=>ready(c)?CON.filter(k=>L[c].words[k.id]):[];
const nameOf=c=>D.names[c]||c;
/* alle lernbaren Sprachen, alphabetisch */
const LANGS=Object.keys(L).filter(c=>!isHome(c)).sort((a,b)=>nameOf(a).localeCompare(nameOf(b),"de"));
/* Kontinente je Sprache (über die Länder) */
const LCONT={};
for(const c of D.countries)for(const l of [...c.langs,...(c.also||[])])for(const ct of c.cont.split("/")){(LCONT[l]=LCONT[l]||new Set()).add(ct)}
const countriesOf=l=>D.countries.filter(c=>c.langs.includes(l)||(c.also||[]).includes(l));

/* ---------- Speicher ---------- */
const fresh=()=>({v:1,cards:{},days:{},quiz:{},trips:[],set:{dir:"de",lang:"sq",cat:"all",newPer:10,region:"Welt",sf:"Alle"}});
let S=fresh(), storeOk=true;
try{const raw=localStorage.getItem(KEY);if(raw){const o=JSON.parse(raw);S={...fresh(),...o,set:{...fresh().set,...(o.set||{})}}}}catch(e){storeOk=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));storeOk=true}catch(e){if(storeOk)toast("Speichern nicht möglich – Fortschritt nur bis zum Schließen. Backup exportieren!");storeOk=false}}

/* ---------- Leitner ---------- */
const ck=(l,id,dir)=>l+"|"+id+"|"+dir;
const boxOf=(l,id,dir)=>S.cards[ck(l,id,dir)]?.b||0;
const bestBox=(l,id)=>Math.max(boxOf(l,id,"de"),boxOf(l,id,"x"));
const learned=(l,id)=>bestBox(l,id)>=LEARNED;
const learnedCount=l=>words(l).filter(w=>learned(l,w.id)).length;
function grade(l,id,dir,ok){
  const k=ck(l,id,dir),c=S.cards[k]||{b:1,n:0};
  c.b=ok?Math.min(5,c.b+1):1;c.due=addDays(today(),INT[c.b]);c.n=(c.n||0)+1;
  S.cards[k]=c;S.days[today()]=(S.days[today()]||0)+1;save();
}
function level(l){
  if(isHome(l))return "home";
  if(!ready(l))return "off";
  const ws=words(l),basics=ws.filter(w=>w.cat==="basics");
  const bronze=basics.length>0&&basics.every(w=>learned(l,w.id));
  const silver=bronze&&ws.every(w=>learned(l,w.id));
  const gold=silver&&(S.quiz[l]?.perfect||0)>=3;
  return gold?"gold":silver?"silver":bronze?"bronze":learnedCount(l)?"progress":"none";
}
const LVL={home:"Heimat",gold:"Gold",silver:"Silber",bronze:"Bronze",progress:"begonnen",none:"offen",off:"fehlt"};
const RANK={off:-1,none:0,progress:1,bronze:2,silver:3,gold:4,home:5};
const lvlColor=v=>({gold:"var(--gold)",silver:"var(--silver)",bronze:"var(--bronze)",progress:"var(--terra2)",home:"var(--ink)"}[v]||"");
/* Heimat nur, wenn Deutsch Hauptsprache ist – nicht wegen einer Nebensprache (BE, LU, IT …) */
const bestLevel=c=>[...c.langs,...(c.also||[])].map(l=>{const v=level(l);return v==="home"&&!c.langs.includes(l)?"none":v}).sort((a,b)=>RANK[b]-RANK[a])[0];

/* ---------- Aussprache ---------- */
const ALIAS={nb:["nb","no","nn"],fil:["fil","tl"],he:["he","iw"],id:["id","in"],zh:["zh","cmn","yue"]};
let voices=[];
const synth=("speechSynthesis" in window)?window.speechSynthesis:null;
function loadVoices(){try{voices=synth?synth.getVoices():[]}catch(e){voices=[]}}
const vcache={};
function voiceFor(l){
  if(!L[l]||!voices.length)return null;
  if(l in vcache)return vcache[l];
  const own=ALIAS[l]||[l];
  const tags=L[l].tts.map(t=>t.toLowerCase()).filter(t=>own.includes(t.split("-")[0])); /* nur Stimmen der Sprache selbst, keine Ersatzsprache */
  const vl=v=>v.lang.toLowerCase().replace("_","-");
  let v=null;
  for(const t of tags){v=voices.find(x=>vl(x)===t);if(v)break}
  if(!v)v=voices.find(x=>own.includes(vl(x).split("-")[0]))||null;
  return vcache[l]=v;
}
function say(l,id){
  const v=voiceFor(l);if(!synth||!v){toast("Keine Stimme für "+nameOf(l)+" auf diesem Gerät – nutze die Aussprachehilfe.");return}
  try{synth.cancel();const u=new SpeechSynthesisUtterance(L[l].words[id].o.replace(/…/g,"").replace(/\(.*?\)/g,""));u.voice=v;u.lang=v.lang;u.rate=.85;synth.speak(u)}catch(e){toast("Wiedergabe nicht möglich.")}
}
const ICON_SAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';
function sayBtn(l,id){
  const v=voiceFor(l);
  return `<button class="say" data-act="say" data-l="${l}" data-id="${id}" ${v?"":"disabled"} aria-label="${v?"Anhören":"Keine Stimme auf diesem Gerät"}" title="${v?"Anhören":"Keine Stimme auf diesem Gerät – Aussprachehilfe nutzen"}">${ICON_SAY}</button>`;
}

/* ---------- Navigation ---------- */
const TABS=[
  ["pass","Pass",'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/>'],
  ["learn","Lernen",'<rect x="3" y="6" width="14" height="12" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v10"/>'],
  ["quiz","Quiz",'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14M12 17h.01"/>'],
  ["trip","Reise",'<path d="M3 12l18-8-6 18-3-7-9-3z"/>'],
  ["more","Mehr",'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>']];
let V={tab:"pass",sub:null,arg:null};
let sess=null;
function go(tab,sub=null,arg=null){V={tab,sub,arg};if(tab!=="learn")sess=null;render();window.scrollTo(0,0)}
function renderTabs(){
  $("#tabs").innerHTML=TABS.map(([id,lab,ic])=>`<button data-act="tab" data-tab="${id}" ${V.tab===id?'aria-current="page"':""}><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${lab}</button>`).join("");
}
function renderHead(){
  const back=V.sub?`<button class="back" data-act="back">← Zurück</button>`:"";
  $("#head").innerHTML=`${back}<span class="brand">MUND<b>WERK</b></span><span class="sp"></span>`;
}

/* ---------- Pass: Karte, Stempel, Länder ---------- */
function stamp(l,i){
  const v=level(l),rot=((i*37)%17)-8,cls=v==="progress"?"none":v;
  const clickable=v!=="off"&&v!=="home";
  return `<button class="stamp ${cls}" style="--r:${rot}deg" ${clickable?`data-act="lang" data-l="${l}"`:"disabled"} aria-label="${esc(nameOf(l))}: ${LVL[v]}">
    <div><b>${esc(l.toUpperCase())}</b><span>${esc(nameOf(l))}</span><i>${v==="progress"?learnedCount(l)+"/"+words(l).length:LVL[v].toUpperCase()}</i></div></button>`;
}
const MAPCLS={progress:"p",bronze:"b",silver:"s",gold:"g",home:"h"};
function mapSvg(){
  const m=D.map;if(!m)return "";
  const known=new Set(D.countries.map(c=>c.iso));
  const lv={};for(const c of D.countries)lv[c.iso]=bestLevel(c);
  const vb=(m.v[S.set.region]||m.v.Welt).join(" ");
  return `<div class="map"><svg id="worldmap" viewBox="${vb}" role="img" aria-label="Weltkarte – Länder färben sich nach deinem Fortschritt">${
    Object.entries(m.p).map(([iso,d])=>known.has(iso)
      ?`<path d="${d}" data-act="country" data-iso="${iso}" class="${MAPCLS[lv[iso]]||""}"><title>${esc(D.countries.find(c=>c.iso===iso).name)}</title></path>`
      :`<path d="${d}" class="x"/>`).join("")}</svg></div>`;
}
function vPass(){
  const lv=LANGS.map(level),n=k=>lv.filter(x=>x===k).length;
  const sf=S.set.sf;
  const shown=LANGS.filter(l=>sf==="Alle"||(sf==="Begonnen"?RANK[level(l)]>=1:LCONT[l]?.has(sf)));
  const byCont={};
  for(const c of D.countries)(byCont[c.cont.split("/")[0]]=byCont[c.cont.split("/")[0]]||[]).push(c);
  const list=CONTS.filter(ct=>byCont[ct]).map(ct=>`<div class="cont" data-cont>${esc(ct)}</div>`+byCont[ct].sort((a,b)=>a.name.localeCompare(b.name,"de")).map(c=>{
      const all=[...c.langs,...(c.also||[])];
      return `<button class="ctry" data-act="country" data-iso="${c.iso}" data-name="${esc(c.name.toLowerCase())}" style="--lc:${lvlColor(bestLevel(c))||"var(--line)"}">
        <span class="iso">${c.iso}</span><span class="grow"><span class="nm">${esc(c.name)}</span>
        <span class="chips">${all.map(l=>{const v=level(l);return `<span class="chip ${v==="off"?"off":""}" style="--c:${lvlColor(v)||"var(--mut)"}">${esc(nameOf(l))}</span>`}).join("")}</span></span>
        <span aria-hidden="true">›</span></button>`}).join("")).join("");
  return `<section class="cover"><small>SPRACH-REISEPASS · ${D.countries.length} LÄNDER</small>
    <h1>Dein Reisepass</h1><p>${LANGS.length} Sprachen freigeschaltet · ${LANGS.reduce((s,l)=>s+words(l).length,0).toLocaleString("de-DE")} Wörter</p>
    <div class="tally"><span>● ${n("gold")} Gold</span><span>● ${n("silver")} Silber</span><span>● ${n("bronze")} Bronze</span><span>● ${n("progress")} begonnen</span></div></section>
  <section class="sec"><h2>Weltkarte</h2>
    <div class="pills" role="group" aria-label="Kartenausschnitt">${Object.keys(D.map?.v||{}).map(r=>`<button data-act="region" data-r="${r}" aria-pressed="${S.set.region===r}">${r}</button>`).join("")}</div>
    ${mapSvg()}
    <div class="legend"><span><i style="background:var(--ink)"></i>Heimat</span><span><i style="background:#8a4a30"></i>begonnen</span><span><i style="background:var(--bronze)"></i>Bronze</span><span><i style="background:var(--silver)"></i>Silber</span><span><i style="background:var(--gold)"></i>Gold</span></div>
    <p class="hint">Sehr kleine Staaten fehlen auf der Karte – sie sind unten in der Liste.</p></section>
  <section class="sec"><h2>Stempel</h2><p class="hint">Bronze = Basics gelernt · Silber = alle Kategorien · Gold = zusätzlich Quiz 3× fehlerfrei. „Gelernt“ heißt: Karte mindestens in Fach ${LEARNED}. Fehlende Wörter zählen nicht.</p>
    <div class="pills" role="group" aria-label="Stempel filtern">${["Alle","Begonnen",...CONTS].map(f=>`<button data-act="sf" data-f="${f}" aria-pressed="${sf===f}">${f}</button>`).join("")}</div>
    <div class="stamps">${shown.map(stamp).join("")||`<p class="hint">Noch nichts begonnen – leg los!</p>`}</div></section>
  <section class="sec"><h2>Länder</h2>
    <input type="search" id="csearch" placeholder="Land suchen …" aria-label="Land suchen">
    <div id="clist">${list}</div></section>`;
}
function vCountry(iso){
  const c=D.countries.find(x=>x.iso===iso);if(!c)return "<p>Land nicht gefunden.</p>";
  const row=(l,role)=>{const v=level(l),ws=words(l),done=learnedCount(l);
    let body;
    if(v==="home")body=`<span class="hint">Deine Muttersprache – hier brauchst du keinen Pass.</span>`;
    else if(!ready(l))body=`<span class="hint">Nicht im Pass – für diese Sprache gibt es (noch) keine verlässlich geprüften Vokabeln.</span>`;
    else body=`<span class="hint">${done}/${ws.length} gelernt · Stempel: ${LVL[v]}</span>`;
    return `<div class="card" style="margin-top:10px"><div class="row"><div class="grow"><b>${esc(nameOf(l))}</b> <span class="hint">· ${role}</span><br>${body}</div>
      ${ready(l)&&!isHome(l)?`<button class="btn ghost" data-act="lang" data-l="${l}">Wörter</button><button class="btn" data-act="learnlang" data-l="${l}">Lernen</button>`:""}</div>
      ${ready(l)&&!isHome(l)?`<div class="bar" style="margin-top:10px"><i style="width:${Math.round(done/ws.length*100)}%"></i></div>`:""}</div>`};
  return `<h1 style="font-size:clamp(32px,9vw,44px)">${esc(c.name)}</h1><p class="hint mono">${c.iso} · ${esc(c.cont)}</p>
    ${c.culture.length?`<section class="sec"><div class="culture"><h3>Kultur-Kärtchen</h3><ul>${c.culture.map(s=>`<li>${esc(s)}</li>`).join("")}</ul>${c.c?'<span class="chk">⚠ prüfen</span>':""}</div></section>`:""}
    <section class="sec"><h2>Sprachen</h2>${c.langs.map(l=>row(l,"Hauptsprache")).join("")}${(c.also||[]).map(l=>row(l,"weitere Amts- oder Verkehrssprache")).join("")}</section>`;
}
function wordRow(l,k){
  const w=L[l].words[k.id],b=bestBox(l,k.id);
  return `<div class="w"><div><div class="de">${esc(k.de)}</div><div class="o" lang="${l}" dir="auto">${esc(w.o)}</div>
    ${w.t?`<div class="t">${esc(w.t)}</div>`:""}${w.a?`<div class="a">${esc(w.a)}</div>`:""}
    ${w.n?`<div class="n">${esc(w.n)}</div>`:""}${w.f?`<div class="trap">Falle: ${esc(w.f)}</div>`:""}${w.c?`<div><span class="chk">⚠ prüfen</span></div>`:""}</div>
    <div>${sayBtn(l,k.id)}<div class="dots" title="Fach ${b}/5">${[1,2,3,4,5].map(i=>`<i class="${i<=b?"on":""}"></i>`).join("")}</div></div></div>`;
}
function vLang(l){
  if(!ready(l)||isHome(l))return "<p>Sprache nicht verfügbar.</p>";
  const g=L[l],ws=words(l),done=learnedCount(l),hasV=!!voiceFor(l);
  const traps=ws.filter(w=>g.words[w.id].f).length,checks=ws.filter(w=>g.words[w.id].c).length;
  return `<div class="row"><div class="grow"><h1 style="font-size:clamp(32px,9vw,44px)">${esc(g.name)}</h1>
      <p class="hint"><span lang="${l}" dir="auto">${esc(g.native)}</span> · ${esc(countriesOf(l).map(c=>c.name).join(", "))}</p></div>${stamp(l,3).replace('class="stamp','style="width:92px" class="stamp')}</div>
    <div class="bar" style="margin:12px 0 6px"><i style="width:${Math.round(done/ws.length*100)}%"></i></div>
    <p class="hint">${done}/${ws.length} gelernt · ${CON.length-ws.length} fehlen · ${traps} Falle${traps===1?"":"n"} · ${checks}× ⚠ prüfen · ${hasV?"Stimme verfügbar":"keine Stimme auf diesem Gerät"}</p>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="learnlang" data-l="${l}">Karteikarten starten</button></div>
    <div class="card" style="margin-top:16px"><b>So liest du die Aussprachehilfe</b><p class="hint" style="margin:6px 0 0">${g.tone?"Keine Betonung im deutschen Sinn – Silben gleichmäßig sprechen.":"Betonte Silbe in GROSSBUCHSTABEN."} ${esc(g.hint)}</p></div>
    ${CATS.map(cat=>{const all=CON.filter(w=>w.cat===cat.id),ks=all.filter(w=>g.words[w.id]),miss=all.filter(w=>!g.words[w.id]);
      const d=ks.filter(w=>learned(l,w.id)).length;
      return `<section class="cat"><h3>${esc(cat.de)}<small>${d}/${ks.length}</small></h3>${ks.map(k=>wordRow(l,k)).join("")}
        ${miss.length?`<div class="miss">Nicht verlässlich belegt, daher leer: ${esc(miss.map(w=>w.de).join(", "))}</div>`:""}</section>`}).join("")}`;
}

/* ---------- Lernen / Karteikarten ---------- */
function pool(l,cat){return words(l).filter(w=>cat==="all"||w.cat===cat)}
function counts(l,dir,cat){
  const t=today(),ids=pool(l,cat);let due=0,neu=0;const box=[0,0,0,0,0];
  for(const w of ids){const c=S.cards[ck(l,w.id,dir)];if(!c)neu++;else{box[c.b-1]++;if(c.due<=t)due++}}
  return {due,neu,box,total:ids.length};
}
function startSession(){
  const {lang:l,dir,cat}=S.set,t=today(),ids=pool(l,cat);
  const due=ids.filter(w=>{const c=S.cards[ck(l,w.id,dir)];return c&&c.due<=t}).sort((a,b)=>boxOf(l,a.id,dir)-boxOf(l,b.id,dir));
  const neu=ids.filter(w=>!S.cards[ck(l,w.id,dir)]).slice(0,S.set.newPer);
  const q=[...due,...neu].map(w=>w.id);
  if(!q.length){toast("Heute nichts fällig – morgen wieder!");return}
  sess={l,dir,q,i:0,flip:false,ok:0,bad:0,retry:new Set()};render();
}
function vLearn(){
  if(!LANGS.includes(S.set.lang))S.set.lang=LANGS[0];
  if(sess){
    const {l,dir,q,i}=sess;
    if(i>=q.length){
      const k=counts(l,dir,S.set.cat);
      return `<h1>Runde geschafft</h1><p class="hint">${sess.ok} gewusst · ${sess.bad} daneben</p>
        <div class="boxes">${k.box.map((n,j)=>`<div><b>${n}</b>Fach ${j+1}</div>`).join("")}</div>
        <div class="row" style="margin-top:16px"><button class="btn" data-act="again">Noch eine Runde</button><button class="btn ghost" data-act="endsess">Fertig</button></div>`;
    }
    const id=q[i],w=L[l].words[id],k=CON.find(c=>c.id===id),de2x=dir==="de";
    const orig=`<div class="big" lang="${l}" dir="auto">${esc(w.o)}</div>${w.t?`<div class="t">${esc(w.t)}</div>`:""}`;
    const front=de2x?`<div class="lab">DEUTSCH → ${esc(nameOf(l).toUpperCase())}</div><div class="big">${esc(k.de)}</div>`
      :`<div class="lab">${esc(nameOf(l).toUpperCase())} → DEUTSCH</div>${orig}`;
    const back=de2x?`<hr>${orig}${w.a?`<div class="a">${esc(w.a)}</div>`:""}`
      :`<hr><div class="big">${esc(k.de)}</div>${w.a?`<div class="a">${esc(w.a)}</div>`:""}`;
    return `<div class="row" style="margin-bottom:10px"><span class="hint grow">Karte ${i+1} von ${q.length} · Fach ${boxOf(l,id,dir)||"neu"}</span>${sayBtn(l,id)}</div>
      <button class="flash" data-act="flip" aria-live="polite"><div>${front}${sess.flip?back+(w.f?`<div class="trap" style="margin-top:12px">Falle: ${esc(w.f)}</div>`:""):'<div class="tap">Tippen zum Umdrehen</div>'}</div></button>
      ${sess.flip?`<div class="grade"><button class="btn no" data-act="grade" data-ok="0">Nicht gewusst</button><button class="btn yes" data-act="grade" data-ok="1">Gewusst</button></div>`:""}
      <div class="row" style="margin-top:14px"><button class="btn ghost" data-act="endsess">Runde abbrechen</button></div>`;
  }
  const {lang:l,dir,cat}=S.set,k=counts(l,dir,cat);
  return `<h1>Karteikarten</h1><p class="hint">Leitner-System mit 5 Fächern: richtig = ein Fach weiter, falsch = zurück in Fach 1. Fach 1 täglich, dann nach 1, 3, 7 und 14 Tagen.</p>
    <div class="sec"><label class="f" for="slang">Sprache</label><select id="slang">${LANGS.map(c=>`<option value="${c}" ${c===l?"selected":""}>${esc(nameOf(c))} (${words(c).length})</option>`).join("")}</select></div>
    <div class="sec" style="margin-top:14px"><span class="f" style="display:block;font-size:14px;color:var(--mut);margin-bottom:6px">Richtung</span>
      <div class="seg"><button data-act="dir" data-dir="de" aria-pressed="${dir==="de"}">Deutsch → ${esc(nameOf(l))}</button><button data-act="dir" data-dir="x" aria-pressed="${dir==="x"}">${esc(nameOf(l))} → Deutsch</button></div></div>
    <div class="sec" style="margin-top:14px"><label class="f" for="scat">Kategorie</label><select id="scat"><option value="all">Alle Kategorien</option>${CATS.map(c=>`<option value="${c.id}" ${c.id===cat?"selected":""}>${esc(c.de)}</option>`).join("")}</select></div>
    <div class="boxes" style="margin-top:18px">${k.box.map((n,j)=>`<div><b>${n}</b>Fach ${j+1}</div>`).join("")}</div>
    <p class="hint">${k.due} fällig · ${k.neu} neu (max. ${S.set.newPer} neue pro Runde) · ${k.total} gesamt</p>
    <button class="btn" style="width:100%;margin-top:6px" data-act="start" ${k.due+k.neu?"":"disabled"}>Runde starten (${k.due+Math.min(k.neu,S.set.newPer)} Karten)</button>`;
}

/* ---------- Platzhalter für die nächste Etappe ---------- */
function vTodo(title,items){
  return `<h1>${title}</h1><p class="hint">Kommt in der nächsten Etappe. Daten, Speicher und Fortschritt sind schon darauf vorbereitet.</p>
    ${items.map(([h,p])=>`<div class="todo"><h3>${h}</h3><p class="hint" style="margin:0">${p}</p></div>`).join("")}`;
}

/* ---------- Mehr: Statistik + Backup ---------- */
function streak(){let d=today(),n=0;if(!S.days[d])d=addDays(d,-1);while(S.days[d]){n++;d=addDays(d,-1)}return n}
function vMore(){
  let total=0;const started=new Set();
  for(const l of LANGS){const n=learnedCount(l);total+=n;if(n)started.add(l)}
  const conts=Object.fromEntries(CONTS.map(c=>[c,{s:0,t:0}]));
  for(const l of LANGS)for(const ct of (LCONT[l]||[])){conts[ct].t++;if(started.has(l))conts[ct].s++}
  return `<h1>Statistik</h1>
    <div class="kpis" style="margin-top:14px"><div class="kpi"><b>${streak()}</b><span>Tage Streak</span></div>
      <div class="kpi"><b>${total}</b><span>Wörter gelernt</span></div><div class="kpi"><b>${started.size}</b><span>Sprachen begonnen</span></div></div>
    <section class="sec"><h2>Sprachen pro Kontinent</h2><p class="hint">Begonnene Sprachen (mind. ein Wort gelernt) von allen, die dort gesprochen werden.</p>
      ${CONTS.map(ct=>`<div class="brow"><span>${esc(ct)}</span><div class="bar"><i style="width:${conts[ct].t?conts[ct].s/conts[ct].t*100:0}%"></i></div><b class="mono">${conts[ct].s}/${conts[ct].t}</b></div>`).join("")}</section>
    <section class="sec"><h2>Backup</h2><p class="hint">Fortschritt liegt nur in diesem Browser. Exportiere ab und zu ein Backup.${storeOk?"":" <b style='color:var(--bad)'>Achtung: Speichern ist hier gerade nicht möglich.</b>"}</p>
      <div class="row"><button class="btn" data-act="export">Exportieren</button><button class="btn ghost" data-act="import">Importieren</button></div></section>
    <section class="sec"><h2>Einstellungen</h2><label class="f" for="snew">Neue Karten pro Runde</label>
      <select id="snew">${[5,10,15,20,45].map(n=>`<option ${n===S.set.newPer?"selected":""}>${n}</option>`).join("")}</select>
      <button class="btn ghost" style="margin-top:14px" data-act="reset">Fortschritt zurücksetzen</button></section>
    <section class="sec"><h2>Über die Daten</h2><p class="hint">Pro Land ist die Hauptsprache im Pass; weitere Amtssprachen erscheinen, wenn sie in einem anderen Land Hauptsprache sind. Einträge mit <span class="chk">⚠ prüfen</span> sind unsicher. Wörter, die sich nicht verlässlich belegen lassen, bleiben leer statt erfunden. Aussprachehilfen sind deutsche Näherungen, keine Lautschrift. Karte: Natural Earth (gemeinfrei).</p></section>`;
}

/* ---------- Modal / Toast ---------- */
let tt;
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),2600)}
function modal(html){$("#mbody").innerHTML=html;$("#modal").classList.add("open")}
function closeModal(){$("#modal").classList.remove("open");$("#mbody").innerHTML=""}
const exportJSON=()=>JSON.stringify({app:"mundwerk",v:1,exported:new Date().toISOString(),state:S});
function doExport(){
  modal(`<h3>Backup exportieren</h3><p class="hint">Kopieren und z. B. in Notizen sichern – oder als Datei speichern (klappt, wenn die App als lokale Datei geöffnet ist).</p>
    <textarea id="exp" readonly>${esc(exportJSON())}</textarea>
    <div class="row" style="margin-top:12px"><button class="btn" data-act="copyexp">Kopieren</button><button class="btn ghost" data-act="dlexp">Als Datei</button><button class="btn ghost" data-act="close">Schließen</button></div>`);
}
function doImport(){
  modal(`<h3>Backup importieren</h3><p class="hint">JSON-Datei wählen oder Text einfügen. Der aktuelle Fortschritt wird ersetzt.</p>
    <input type="file" id="impfile" accept="application/json,.json" style="margin-bottom:10px">
    <textarea id="imptext" placeholder='{"app":"mundwerk", …}'></textarea>
    <div class="row" style="margin-top:12px"><button class="btn" data-act="impgo">Importieren</button><button class="btn ghost" data-act="close">Abbrechen</button></div>`);
}
function applyImport(txt){
  try{const o=JSON.parse(txt),st=o.state||o;
    if(typeof st!=="object"||typeof st.cards!=="object")throw 0;
    S={...fresh(),...st,set:{...fresh().set,...(st.set||{})}};save();closeModal();render();toast("Backup importiert.");
  }catch(e){toast("Das ist kein gültiges MUNDWERK-Backup.")}
}

/* ---------- Render ---------- */
function render(){
  renderHead();renderTabs();
  const a=$("#app");
  if(V.sub==="country")a.innerHTML=vCountry(V.arg);
  else if(V.sub==="lang")a.innerHTML=vLang(V.arg);
  else if(V.tab==="pass")a.innerHTML=vPass();
  else if(V.tab==="learn")a.innerHTML=vLearn();
  else if(V.tab==="quiz")a.innerHTML=vTodo("Quiz",[["Multiple Choice","4 Antworten, eine richtig."],["Tippen","Tolerant bei Akzenten und Groß-/Kleinschreibung."],["Hören & erkennen","Nur mit verfügbarer Stimme."],["Sprachroulette","Zufällige Sprache, 5 Wörter."],["Gold-Stempel","Zählt fehlerfreie Quiz-Runden."]]);
  else if(V.tab==="trip")a.innerHTML=vTodo("Reise",[["Trip anlegen","Land + Abreisedatum, Countdown und Wörter pro Tag."],["Survival-Check","2-Minuten-Test mit Ampel: Kommst du durch?"],["Spickzettel","Druckbare A4-Seite pro Land."]]);
  else a.innerHTML=vMore();
}

/* ---------- Events ---------- */
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-act]");
  if(!b){if(e.target.id==="modal")closeModal();return}
  const d=b.dataset;
  switch(d.act){
    case "tab":go(d.tab);break;
    case "back":go(V.tab);break;
    case "country":go("pass","country",d.iso);break;
    case "lang":go(V.tab,"lang",d.l);break;
    case "learnlang":S.set.lang=d.l;save();go("learn");break;
    case "say":say(d.l,d.id);break;
    case "region":{S.set.region=d.r;save();const m=$("#worldmap");if(m)m.setAttribute("viewBox",D.map.v[d.r].join(" "));
      document.querySelectorAll("[data-act=region]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.r===d.r));break}
    case "sf":S.set.sf=d.f;save();{const y=window.scrollY;render();window.scrollTo(0,y)}break;
    case "dir":S.set.dir=d.dir;save();render();break;
    case "start":startSession();break;
    case "flip":if(sess&&!sess.flip){sess.flip=true;render()}break;
    case "grade":{const ok=d.ok==="1",id=sess.q[sess.i];grade(sess.l,id,sess.dir,ok);
      if(ok)sess.ok++;else{sess.bad++;if(!sess.retry.has(id)){sess.retry.add(id);sess.q.push(id)}}
      sess.i++;sess.flip=false;render();break}
    case "again":startSession();break;
    case "endsess":sess=null;render();break;
    case "export":doExport();break;
    case "import":doImport();break;
    case "copyexp":navigator.clipboard.writeText(exportJSON()).then(()=>toast("Kopiert."),()=>{const t=$("#exp");t.select();toast("Text markiert – bitte manuell kopieren.")});break;
    case "dlexp":try{const u=URL.createObjectURL(new Blob([exportJSON()],{type:"application/json"})),x=document.createElement("a");
      x.href=u;x.download="mundwerk-backup-"+today()+".json";document.body.appendChild(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}catch(err){toast("Download hier nicht erlaubt – bitte kopieren.")}break;
    case "impgo":{const f=$("#impfile").files[0];if(f){f.text().then(applyImport)}else applyImport($("#imptext").value);break}
    case "reset":modal(`<h3>Alles zurücksetzen?</h3><p class="hint">Alle Karten, Stempel und die Streak werden gelöscht. Vorher ein Backup exportieren?</p>
      <div class="row"><button class="btn" style="background:var(--bad);color:#fff" data-act="resetgo">Ja, löschen</button><button class="btn ghost" data-act="close">Abbrechen</button></div>`);break;
    case "resetgo":S=fresh();save();closeModal();render();toast("Zurückgesetzt.");break;
    case "close":closeModal();break;
  }
});
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.id==="slang"){S.set.lang=t.value;save();render()}
  if(t.id==="scat"){S.set.cat=t.value;save();render()}
  if(t.id==="snew"){S.set.newPer=+t.value;save()}
});
/* Ländersuche filtert nur die Liste, ohne die Seite neu zu zeichnen */
document.addEventListener("input",e=>{
  if(e.target.id!=="csearch")return;
  const q=e.target.value.trim().toLowerCase();
  let head=null,any=false;
  for(const el of $("#clist").children){
    if(el.hasAttribute("data-cont")){if(head)head.hidden=!any;head=el;any=false;continue}
    const hit=!q||el.dataset.name.includes(q);el.hidden=!hit;if(hit)any=true;
  }
  if(head)head.hidden=!any;
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape")closeModal();
  if(V.tab==="learn"&&sess&&!$("#modal").classList.contains("open")){
    if(e.key===" "&&!sess.flip){e.preventDefault();sess.flip=true;render()}
    else if(sess.flip&&(e.key==="1"||e.key==="2")){$(`[data-act=grade][data-ok="${e.key==="2"?1:0}"]`)?.click()}
  }
});
if(synth){loadVoices();try{synth.addEventListener("voiceschanged",()=>{loadVoices();for(const k in vcache)delete vcache[k];if(!sess||!sess.flip)render()})}catch(e){}}

/* Ansicht bei Neuladen behalten */
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({V:{tab:V.tab,sub:V.sub,arg:V.arg}}));
const boot=d=>{if(d&&d.V)V=d.V;render()};
hot?.ready?hot.ready(boot):boot(hot?.data);
}
