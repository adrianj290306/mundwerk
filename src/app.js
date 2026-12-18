{
const D=window.MW, L=D.langs, CATS=D.cats, CON=D.concepts;
const KEY="mundwerk.v1";
const INT={1:0,2:1,3:3,4:7,5:14};           /* Leitner: Fach → Tage bis zur nächsten Abfrage */
const LEARNED=3;                            /* ab Fach 3 gilt ein Wort als „gelernt“ */
const GOLD_RUNS=3;                          /* fehlerfreie Quiz-Runden für Gold */
const SURV_SECS=120, SURV_MAX=20;           /* Survival-Check: 2 Minuten, höchstens 20 Fragen */
const SURV_CATS=["basics","unterwegs","essen","einkaufen","notfall","zahlen"];
const CONTS=["Europa","Asien","Afrika","Nordamerika","Südamerika","Ozeanien"];
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>fmt(new Date());
const addDays=(s,n)=>{const [y,m,d]=s.split("-").map(Number);return fmt(new Date(y,m-1,d+n))};
const daysBetween=(a,b)=>{const p=s=>{const [y,m,d]=s.split("-").map(Number);return Date.UTC(y,m-1,d)};return Math.round((p(b)-p(a))/864e5)};
const deDate=s=>{const [y,m,d]=s.split("-");return `${+d}.${+m}.${y}`};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const ready=c=>!!L[c];
const isHome=c=>!!L[c]?.home;
const words=c=>ready(c)?CON.filter(k=>L[c].words[k.id]):[];
const conOf=id=>CON.find(k=>k.id===id);
const nameOf=c=>D.names[c]||c;
const ctryOf=iso=>D.countries.find(c=>c.iso===iso);
/* alle lernbaren Sprachen, alphabetisch */
const LANGS=Object.keys(L).filter(c=>!isHome(c)).sort((a,b)=>nameOf(a).localeCompare(nameOf(b),"de"));
const LCONT={};
for(const c of D.countries)for(const l of [...c.langs,...(c.also||[])])for(const ct of c.cont.split("/")){(LCONT[l]=LCONT[l]||new Set()).add(ct)}
const countriesOf=l=>D.countries.filter(c=>c.langs.includes(l)||(c.also||[]).includes(l));
/* lernbare Sprachen eines Landes: erst Hauptsprachen, dann weitere */
const learnable=c=>[...c.langs,...(c.also||[])].filter(l=>ready(l)&&!isHome(l));

/* ---------- Antworten vergleichen (Tipp-Quiz) ---------- */
const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ß/g,"ss").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const normDE=s=>norm(s).replace(/ae/g,"a").replace(/oe/g,"o").replace(/ue/g,"u");
const NUMDE={n1:["eins","ein"],n2:["zwei"],n3:["drei"],n4:["vier"],n5:["funf"],n6:["sechs"],n7:["sieben"],n8:["acht"],n9:["neun"],n10:["zehn"],n20:["zwanzig"],n50:["funfzig"],n100:["hundert","einhundert"]};
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
/* liefert {ok, near} – near = mit kleinem Tippfehler akzeptiert */
function check(given,accepted){
  if(!given)return {ok:false};
  if(accepted.includes(given))return {ok:true};
  for(const a of accepted){const tol=a.length>=10?2:a.length>=5?1:0;if(tol&&lev(given,a)<=tol)return {ok:true,near:true}}
  return {ok:false};
}
const variants=s=>String(s||"").split("/").map(x=>x.replace(/\(.*?\)/g," ")).map(norm).filter(Boolean);
function acceptedFor(l,id,dir){
  if(dir==="x"){const k=conOf(id);return [...new Set([normDE(k.de),...(NUMDE[id]||[]),...(/^n\d/.test(id)?[k.de]:[])])]}
  const w=L[l].words[id];return [...new Set([...variants(w.o),...variants(w.t)])];
}

/* ---------- Speicher ---------- */
const fresh=()=>({v:1,cards:{},days:{},quiz:{},trips:[],surv:{},rl:{n:0,ok:0},
  set:{dir:"de",lang:"sq",cat:"all",newPer:10,region:"Welt",sf:"Alle",qlang:"sq",qmode:"mc",qdir:"x",qlen:10,slang:""}});
let S=fresh(), storeOk=true;
function adopt(o){const f=fresh();S={...f,...o,set:{...f.set,...(o.set||{})}};if(!Array.isArray(S.trips))S.trips=[];if(!S.surv||typeof S.surv!=="object")S.surv={};if(!S.rl)S.rl={n:0,ok:0}}
try{const raw=localStorage.getItem(KEY);if(raw)adopt(JSON.parse(raw))}catch(e){storeOk=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));storeOk=true}catch(e){if(storeOk)toast("Speichern nicht möglich – Fortschritt nur bis zum Schließen. Backup exportieren!");storeOk=false}}
const activity=()=>{S.days[today()]=(S.days[today()]||0)+1};

/* ---------- Leitner ---------- */
const ck=(l,id,dir)=>l+"|"+id+"|"+dir;
const boxOf=(l,id,dir)=>S.cards[ck(l,id,dir)]?.b||0;
const bestBox=(l,id)=>Math.max(boxOf(l,id,"de"),boxOf(l,id,"x"));
const learned=(l,id)=>bestBox(l,id)>=LEARNED;
const learnedCount=l=>words(l).filter(w=>learned(l,w.id)).length;
function grade(l,id,dir,ok){
  const k=ck(l,id,dir),c=S.cards[k]||{b:1,n:0};
  c.b=ok?Math.min(5,c.b+1):1;c.due=addDays(today(),INT[c.b]);c.n=(c.n||0)+1;
  S.cards[k]=c;activity();save();
}
function level(l){
  if(isHome(l))return "home";
  if(!ready(l))return "off";
  const ws=words(l),basics=ws.filter(w=>w.cat==="basics");
  const bronze=basics.length>0&&basics.every(w=>learned(l,w.id));
  const silver=bronze&&ws.every(w=>learned(l,w.id));
  const gold=silver&&(S.quiz[l]?.perfect||0)>=GOLD_RUNS;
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
  const tags=L[l].tts.map(t=>t.toLowerCase()).filter(t=>own.includes(t.split("-")[0])); /* nur Stimmen der Sprache selbst */
  const vl=v=>v.lang.toLowerCase().replace("_","-");
  let v=null;
  for(const t of tags){v=voices.find(x=>vl(x)===t);if(v)break}
  if(!v)v=voices.find(x=>own.includes(vl(x).split("-")[0]))||null;
  return vcache[l]=v;
}
function say(l,id){
  const v=voiceFor(l);if(!synth||!v){toast("Keine Stimme für "+nameOf(l)+" auf diesem Gerät – nutze die Aussprachehilfe.");return}
  try{synth.cancel();const u=new SpeechSynthesisUtterance(L[l].words[id].o.split("/")[0].replace(/…/g,"").replace(/\(.*?\)/g,""));u.voice=v;u.lang=v.lang;u.rate=.85;synth.speak(u)}catch(e){toast("Wiedergabe nicht möglich.")}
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
let sess=null;        /* Karteikarten-Runde */
let Q=null;           /* laufendes Quiz / Roulette / Survival */
let tripPer=null;     /* Wörter pro Tag aus dem Reisemodus */
let form=null;        /* Reise-Formular */
let timer=null,spinT=null,advT=null;
function stopTimers(){clearInterval(timer);clearInterval(spinT);clearTimeout(advT);timer=spinT=advT=null}
function go(tab,sub=null,arg=null){
  if(Q&&!(tab===V.tab&&V.sub===sub)){stopTimers();Q=null}
  V={tab,sub,arg};if(tab!=="learn")sess=null;render();window.scrollTo(0,0)}
function renderTabs(){
  $("#tabs").innerHTML=TABS.map(([id,lab,ic])=>`<button data-act="tab" data-tab="${id}" ${V.tab===id?'aria-current="page"':""}><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${lab}</button>`).join("");
}
function renderHead(){
  const back=V.sub||Q?`<button class="back" data-act="back">← Zurück</button>`:"";
  $("#head").innerHTML=`${back}<span class="brand">MUND<b>WERK</b></span><span class="sp"></span>`;
}
const langOpts=(sel,filter=()=>true)=>LANGS.filter(filter).map(c=>`<option value="${c}" ${c===sel?"selected":""}>${esc(nameOf(c))} (${words(c).length})</option>`).join("");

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
      ?`<path d="${d}" data-act="country" data-iso="${iso}" class="${MAPCLS[lv[iso]]||""}"><title>${esc(ctryOf(iso).name)}</title></path>`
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
  <section class="sec"><h2>Stempel</h2><p class="hint">Bronze = Basics gelernt · Silber = alle Kategorien · Gold = zusätzlich ${GOLD_RUNS}× fehlerfrei im Quiz. „Gelernt“ heißt: Karte mindestens in Fach ${LEARNED}. Fehlende Wörter zählen nicht.</p>
    <div class="pills" role="group" aria-label="Stempel filtern">${["Alle","Begonnen",...CONTS].map(f=>`<button data-act="sf" data-f="${f}" aria-pressed="${sf===f}">${f}</button>`).join("")}</div>
    <div class="stamps">${shown.map(stamp).join("")||`<p class="hint">Noch nichts begonnen – leg los!</p>`}</div></section>
  <section class="sec"><h2>Länder</h2>
    <input type="search" id="csearch" placeholder="Land suchen …" aria-label="Land suchen">
    <div id="clist">${list}</div></section>`;
}
function vCountry(iso){
  const c=ctryOf(iso);if(!c)return "<p>Land nicht gefunden.</p>";
  const row=(l,role)=>{const v=level(l),ws=words(l),done=learnedCount(l);
    let body;
    if(v==="home")body=`<span class="hint">Deine Muttersprache – hier brauchst du keinen Pass.</span>`;
    else if(!ready(l))body=`<span class="hint">Nicht im Pass – für diese Sprache gibt es (noch) keine verlässlich geprüften Vokabeln.</span>`;
    else body=`<span class="hint">${done}/${ws.length} gelernt · Stempel: ${LVL[v]}</span>`;
    return `<div class="card" style="margin-top:10px"><div class="row"><div class="grow"><b>${esc(nameOf(l))}</b> <span class="hint">· ${role}</span><br>${body}</div>
      ${ready(l)&&!isHome(l)?`<button class="btn ghost" data-act="lang" data-l="${l}">Wörter</button><button class="btn" data-act="learnlang" data-l="${l}">Lernen</button>`:""}</div>
      ${ready(l)&&!isHome(l)?`<div class="bar" style="margin-top:10px"><i style="width:${Math.round(done/ws.length*100)}%"></i></div>`:""}</div>`};
  const can=learnable(c).length>0;
  return `<h1 style="font-size:clamp(32px,9vw,44px)">${esc(c.name)}</h1><p class="hint mono">${c.iso} · ${esc(c.cont)}</p>
    ${can?`<div class="row" style="margin-top:12px"><button class="btn" data-act="tripfor" data-iso="${c.iso}">Reise planen</button><button class="btn ghost" data-act="sheet" data-iso="${c.iso}">Spickzettel</button><button class="btn ghost" data-act="survfor" data-l="${learnable(c)[0]}">Survival-Check</button></div>`:""}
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
  const traps=ws.filter(w=>g.words[w.id].f).length,checks=ws.filter(w=>g.words[w.id].c).length,perf=S.quiz[l]?.perfect||0;
  return `<div class="row"><div class="grow"><h1 style="font-size:clamp(32px,9vw,44px)">${esc(g.name)}</h1>
      <p class="hint"><span lang="${l}" dir="auto">${esc(g.native)}</span> · ${esc(countriesOf(l).map(c=>c.name).join(", "))}</p></div>${stamp(l,3).replace('class="stamp','style="width:92px" class="stamp')}</div>
    <div class="bar" style="margin:12px 0 6px"><i style="width:${Math.round(done/ws.length*100)}%"></i></div>
    <p class="hint">${done}/${ws.length} gelernt · ${CON.length-ws.length} fehlen · ${traps} Falle${traps===1?"":"n"} · ${checks}× ⚠ prüfen · Gold-Quiz ${Math.min(perf,GOLD_RUNS)}/${GOLD_RUNS} · ${hasV?"Stimme verfügbar":"keine Stimme auf diesem Gerät"}</p>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="learnlang" data-l="${l}">Karteikarten</button><button class="btn ghost" data-act="quizlang" data-l="${l}">Quiz</button><button class="btn ghost" data-act="survfor" data-l="${l}">Survival-Check</button></div>
    <div class="card" style="margin-top:16px"><b>So liest du die Aussprachehilfe</b><p class="hint" style="margin:6px 0 0">${g.tone?"Keine Betonung im deutschen Sinn – Silben gleichmäßig sprechen.":"Betonte Silbe in GROSSBUCHSTABEN."} ${esc(g.hint)}</p></div>
    ${CATS.map(cat=>{const all=CON.filter(w=>w.cat===cat.id),ks=all.filter(w=>g.words[w.id]),miss=all.filter(w=>!g.words[w.id]);
      const d=ks.filter(w=>learned(l,w.id)).length;
      return `<section class="cat"><h3>${esc(cat.de)}<small>${d}/${ks.length}</small></h3>${ks.map(k=>wordRow(l,k)).join("")}
        ${miss.length?`<div class="miss">Nicht verlässlich belegt, daher leer: ${esc(miss.map(w=>w.de).join(", "))}</div>`:""}</section>`}).join("")}`;
}

/* ---------- Lernen / Karteikarten ---------- */
function pool(l,cat){return words(l).filter(w=>cat==="all"||w.cat===cat)}
const newLimit=()=>tripPer||S.set.newPer;
function counts(l,dir,cat){
  const t=today(),ids=pool(l,cat);let due=0,neu=0;const box=[0,0,0,0,0];
  for(const w of ids){const c=S.cards[ck(l,w.id,dir)];if(!c)neu++;else{box[c.b-1]++;if(c.due<=t)due++}}
  return {due,neu,box,total:ids.length};
}
function startSession(){
  const {lang:l,dir,cat}=S.set,t=today(),ids=pool(l,cat);
  const due=ids.filter(w=>{const c=S.cards[ck(l,w.id,dir)];return c&&c.due<=t}).sort((a,b)=>boxOf(l,a.id,dir)-boxOf(l,b.id,dir));
  const neu=ids.filter(w=>!S.cards[ck(l,w.id,dir)]).slice(0,newLimit());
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
    const id=q[i],w=L[l].words[id],k=conOf(id),de2x=dir==="de";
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
    ${tripPer?`<div class="card" style="margin-top:12px;border-color:var(--terra)"><b>Reisemodus:</b> ${tripPer} neue Wörter pro Runde, damit du bis zur Abreise durch bist. <button class="btn ghost" style="min-height:36px;margin-top:8px" data-act="notrip">Normal lernen</button></div>`:""}
    <div class="sec"><label class="f" for="slang">Sprache</label><select id="slang">${langOpts(l)}</select></div>
    <div class="sec" style="margin-top:14px"><span class="f" style="display:block;font-size:14px;color:var(--mut);margin-bottom:6px">Richtung</span>
      <div class="seg"><button data-act="dir" data-dir="de" aria-pressed="${dir==="de"}">Deutsch → ${esc(nameOf(l))}</button><button data-act="dir" data-dir="x" aria-pressed="${dir==="x"}">${esc(nameOf(l))} → Deutsch</button></div></div>
    <div class="sec" style="margin-top:14px"><label class="f" for="scat">Kategorie</label><select id="scat"><option value="all">Alle Kategorien</option>${CATS.map(c=>`<option value="${c.id}" ${c.id===cat?"selected":""}>${esc(c.de)}</option>`).join("")}</select></div>
    <div class="boxes" style="margin-top:18px">${k.box.map((n,j)=>`<div><b>${n}</b>Fach ${j+1}</div>`).join("")}</div>
    <p class="hint">${k.due} fällig · ${k.neu} neu (max. ${newLimit()} neue pro Runde) · ${k.total} gesamt</p>
    <button class="btn" style="width:100%;margin-top:6px" data-act="start" ${k.due+k.neu?"":"disabled"}>Runde starten (${k.due+Math.min(k.neu,newLimit())} Karten)</button>`;
}

/* ---------- Quiz-Motor (Quiz, Roulette, Survival) ---------- */
/* Antwortmöglichkeiten: dir "de" = fremde Wörter, dir "x" = deutsche Bedeutungen */
function makeOpts(l,id,dir){
  const k=conOf(id),w=L[l].words[id];
  if(dir==="x"){
    const same=c=>L[l].words[c.id]&&L[l].words[c.id].o===w.o;   /* keine Bedeutung mit identischem Fremdwort */
    const cand=CON.filter(c=>c.id!==id&&!same(c)&&c.de!==k.de);
    const near=shuffle(cand.filter(c=>c.cat===k.cat)),far=shuffle(cand.filter(c=>c.cat!==k.cat));
    return shuffle([id,...[...near,...far].slice(0,3).map(c=>c.id)]);
  }
  const seen=new Set([w.o]),out=[id];
  const others=words(l).filter(c=>c.id!==id);
  for(const c of [...shuffle(others.filter(c=>c.cat===k.cat)),...shuffle(others.filter(c=>c.cat!==k.cat))]){
    const o=L[l].words[c.id].o;if(seen.has(o))continue;seen.add(o);out.push(c.id);if(out.length===4)break}
  return shuffle(out);
}
function newQ(kind,l,items,mode,dir,extra={}){
  stopTimers();
  Q={kind,l,items,mode,dir,i:0,ok:0,missed:[],ans:null,opts:null,...extra};
  prepQ();render();
  if(kind==="survival"){Q.end=Date.now()+SURV_SECS*1000;timer=setInterval(tick,250)}
}
function prepQ(){
  if(!Q||Q.i>=Q.items.length)return;
  Q.ans=null;Q.opts=Q.mode==="type"?null:makeOpts(Q.l,Q.items[Q.i],Q.dir);
}
function tick(){
  if(!Q||Q.kind!=="survival"||Q.done){stopTimers();return}
  const left=Math.max(0,Q.end-Date.now());
  const bar=$("#tbar"),sec=$("#tsec");
  if(bar){bar.style.width=(left/(SURV_SECS*10))+"%";bar.style.background=left<20000?"var(--bad)":left<60000?"var(--gold)":"var(--ok)"}
  if(sec)sec.textContent=Math.ceil(left/1000)+" s";
  if(!left)finishQ();
}
function answer(given,optIndex){
  if(!Q||Q.ans||Q.done)return;
  const id=Q.items[Q.i];let r;
  if(Q.mode==="type")r=check((Q.dir==="x"?normDE:norm)(given),acceptedFor(Q.l,id,Q.dir));
  else r={ok:Q.opts[optIndex]===id};
  Q.ans={...r,pick:optIndex,given};
  if(r.ok)Q.ok++;else Q.missed.push(id);
  activity();save();
  if(Q.kind==="survival"){render();advT=setTimeout(nextQ,r.ok?450:1300)}
  else render();
}
function nextQ(){
  if(!Q)return;clearTimeout(advT);
  Q.i++;
  if(Q.i>=Q.items.length){finishQ();return}
  prepQ();render();
  if(Q.mode==="listen")setTimeout(()=>Q&&say(Q.l,Q.items[Q.i]),250);
}
function finishQ(){
  if(!Q||Q.done)return;
  stopTimers();Q.done=true;
  const n=Q.items.length,l=Q.l;
  if(Q.kind==="quiz"){
    const q=S.quiz[l]=S.quiz[l]||{rounds:0,perfect:0,best:0};
    q.rounds++;q.best=Math.max(q.best||0,Math.round(Q.ok/n*100));
    Q.counts=Q.ok===n&&n>=Math.min(10,words(l).length);
    if(Q.counts)q.perfect=(q.perfect||0)+1;
  }
  if(Q.kind==="roulette"){S.rl.n++;S.rl.ok+=Q.ok}
  if(Q.kind==="survival"){
    const pct=Q.ok/n;Q.light=pct>=.8?"g":pct>=.5?"y":"r";
    S.surv[l]={date:today(),ok:Q.ok,n,light:Q.light};
  }
  save();render();
}
function vQuestion(){
  const {l,items,i,mode,dir}=Q,id=items[i],w=L[l].words[id],k=conOf(id),lname=esc(nameOf(l).toUpperCase());
  const orig=`<div class="big" lang="${l}" dir="auto">${esc(w.o)}</div>${w.t?`<div class="t">${esc(w.t)}</div>`:""}`;
  let prompt;
  if(mode==="listen")prompt=`<div class="lab">HÖREN · ${lname} → DEUTSCH</div>${Q.ans?orig:`<button class="btn" data-act="say" data-l="${l}" data-id="${id}">▶ Nochmal hören</button>`}`;
  else if(dir==="de")prompt=`<div class="lab">DEUTSCH → ${lname}</div><div class="big">${esc(k.de)}</div>`;
  else prompt=`<div class="lab">${lname} → DEUTSCH</div>${orig}`;
  const top=Q.kind==="survival"
    ?`<div class="qtop"><span>${i+1}/${items.length}</span><div class="timer"><i id="tbar" style="width:${Math.max(0,Q.end-Date.now())/(SURV_SECS*10)}%"></i></div><b id="tsec" class="mono">${Math.ceil(Math.max(0,Q.end-Date.now())/1000)} s</b></div>`
    :`<div class="qtop"><span class="grow">${Q.kind==="roulette"?"ROULETTE · ":""}Frage ${i+1} von ${items.length} · ${Q.ok} richtig</span>${mode!=="listen"?sayBtn(l,id):""}</div>`;
  let body="";
  if(mode==="type"){
    const ph=dir==="x"?"Deutsche Bedeutung …":(w.t?"Original oder Umschrift …":"Antwort …");
    body=Q.ans?`<div class="opt ${Q.ans.ok?"ok":"bad"}" style="margin-top:14px">${esc(Q.ans.given||"(leer)")}</div>`
      :`<form id="tform" style="margin-top:14px" autocomplete="off"><input type="text" id="tin" placeholder="${ph}" aria-label="Antwort" autocapitalize="off" spellcheck="false" lang="${dir==="x"?"de":l}"><button class="btn" style="width:100%;margin-top:10px">Prüfen</button></form>
        <p class="hint">Akzente und Groß-/Kleinschreibung egal${dir==="de"&&w.t?" · Umschrift in lateinischen Buchstaben genügt":""}.</p>`;
  }else{
    body=`<div class="opts">${Q.opts.map((oid,j)=>{
      const cls=Q.ans?(oid===id?"ok":j===Q.ans.pick?"bad":""):"";
      const ow=L[l].words[oid];
      const txt=dir==="de"&&mode!=="listen"?`<span lang="${l}" dir="auto">${esc(ow.o)}</span>${ow.t?`<small>${esc(ow.t)}</small>`:""}`:esc(conOf(oid).de);
      return `<button class="opt ${cls}" data-act="ans" data-i="${j}" ${Q.ans?"disabled":""}><span class="mono hint">${j+1}</span> ${txt}</button>`}).join("")}</div>`;
  }
  let fb="";
  if(Q.ans&&Q.kind!=="survival")fb=`<div class="fb ${Q.ans.ok?"ok":"bad"}" aria-live="polite"><b>${Q.ans.ok?(Q.ans.near?"Fast perfekt – zählt.":"Richtig!"):"Daneben."}</b>
      <div>${esc(k.de)} = <b lang="${l}" dir="auto">${esc(w.o)}</b>${w.t?` <span class="mono hint">(${esc(w.t)})</span>`:""}</div>
      ${w.a?`<div class="a">${esc(w.a)}</div>`:""}${w.f?`<div class="trap">Falle: ${esc(w.f)}</div>`:""}</div>
      <button class="btn" style="width:100%;margin-top:12px" data-act="qnext" id="qnext">${i+1<items.length?"Weiter":"Auswertung"}</button>`;
  else if(Q.ans)fb=`<div class="fb ${Q.ans.ok?"ok":"bad"}"><b>${Q.ans.ok?"✓":"✗"}</b> ${esc(k.de)} = <b lang="${l}" dir="auto">${esc(w.o)}</b></div>`;
  return `${top}<div class="qcard">${prompt}</div>${body}${fb}
    <div class="row" style="margin-top:14px"><button class="btn ghost" data-act="qquit">Abbrechen</button></div>`;
}
function missedList(){
  if(!Q.missed.length)return "";
  return `<section class="sec"><h2>Nochmal anschauen</h2>${[...new Set(Q.missed)].map(id=>{const w=L[Q.l].words[id];
    return `<div class="miss2"><span class="hint">${esc(conOf(id).de)}</span><br><b lang="${Q.l}" dir="auto">${esc(w.o)}</b>${w.t?` <span class="mono hint">${esc(w.t)}</span>`:""}${w.a?`<div class="mono" style="color:var(--terra2);font-size:14px">${esc(w.a)}</div>`:""}${w.f?`<div class="trap">Falle: ${esc(w.f)}</div>`:""}</div>`}).join("")}</section>`;
}
function vResult(){
  const {l,ok,items,kind}=Q,n=items.length;
  if(kind==="survival"){
    const unans=n-Q.i-(Q.ans?1:0);
    const txt={g:"Grün: Du kommst durch. Hallo, Danke, Rechnung und Hilfe sitzen.",y:"Gelb: Für Bahnhof und Bier reicht es, im Notfall wird's eng.",r:"Rot: Ehrlich gesagt – Zeigefinger und Lächeln. Ab in die Karteikarten."}[Q.light];
    return `<h1>Survival-Check</h1><p class="hint">${esc(nameOf(l))} · ${SURV_SECS/60} Minuten · ${n} Fragen aus Basics, Unterwegs, Essen, Einkaufen, Notfall und Zahlen</p>
      <div class="ampel" role="img" aria-label="Ampel: ${({g:"grün",y:"gelb",r:"rot"})[Q.light]}"><i class="r ${Q.light==="r"?"on":""}"></i><i class="y ${Q.light==="y"?"on":""}"></i><i class="g ${Q.light==="g"?"on":""}"></i></div>
      <p style="text-align:center;font-size:20px;margin:0"><b>${ok}/${n}</b> richtig${unans>0?` · ${unans} nicht geschafft`:""}</p>
      <p class="hint" style="text-align:center">${txt}<br>Grün ab 80 %, Gelb ab 50 %. Unbeantwortete zählen als falsch.</p>
      <div class="row" style="justify-content:center"><button class="btn" data-act="survfor" data-l="${l}">Nochmal</button><button class="btn ghost" data-act="learnlang" data-l="${l}">Lernen</button></div>${missedList()}`;
  }
  if(kind==="roulette"){
    return `<div class="wheel">${esc(nameOf(l))}<small>${esc(countriesOf(l).map(c=>c.name).slice(0,4).join(" · "))}</small></div>
      <h1 style="margin-top:16px">${ok}/${n} richtig</h1><p class="hint">${ok===n?"Fehlerfrei – auf Anhieb. Angeber.":ok?"Nicht schlecht für eine Sprache, die du vor einer Minute nicht kanntest.":"Null. Immerhin weißt du jetzt, wie die Sprache heißt."} Roulette zählt nicht für Gold.</p>
      <div class="row"><button class="btn" data-act="roulette">Nochmal drehen</button><button class="btn ghost" data-act="lang" data-l="${l}">Alle Wörter</button><button class="btn ghost" data-act="learnlang" data-l="${l}">Lernen</button></div>${missedList()}`;
  }
  const q=S.quiz[l]||{perfect:0},perf=Math.min(q.perfect||0,GOLD_RUNS),lv=level(l);
  const goldTxt=Q.counts?`Fehlerfreie Runde gezählt: ${perf}/${GOLD_RUNS} für Gold.`
    :ok===n?`Fehlerfrei – zählt aber nicht für Gold: Dafür braucht eine Runde mindestens ${Math.min(10,words(l).length)} Fragen.`:`Für Gold zählen nur fehlerfreie Runden (${perf}/${GOLD_RUNS}).`;
  return `<h1>${ok}/${n} richtig</h1><p class="hint">${esc(nameOf(l))} · ${({mc:"Multiple Choice",type:"Tippen",listen:"Hören"})[Q.mode]}</p>
    <div class="card" style="margin-top:12px">${goldTxt}${lv==="gold"?" <b style='color:var(--gold)'>Gold-Stempel erreicht!</b>":perf>=GOLD_RUNS&&lv!=="silver"?" Fehlt noch Silber (alle Wörter gelernt).":""}</div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="qagain">Nochmal</button><button class="btn ghost" data-act="qquit">Fertig</button></div>${missedList()}`;
}
function startQuiz(){
  const l=S.set.qlang,ws=shuffle(words(l)).map(w=>w.id),mode=S.set.qmode;
  if(mode==="listen"&&!voiceFor(l)){toast("Keine Stimme für "+nameOf(l)+" – Hören geht hier nicht.");return}
  const items=S.set.qlen==="all"?ws:ws.slice(0,S.set.qlen);
  const dir=mode==="listen"?"x":S.set.qdir;
  newQ("quiz",l,items,mode,dir);
  if(mode==="listen")setTimeout(()=>Q&&say(l,items[0]),300);
}
function vQuizHome(){
  if(!LANGS.includes(S.set.qlang))S.set.qlang=LANGS[0];
  const l=S.set.qlang,m=S.set.qmode,hasV=!!voiceFor(l),q=S.quiz[l]||{perfect:0,rounds:0,best:0},n=words(l).length;
  if(m==="listen"&&!hasV)S.set.qmode="mc";
  return `<h1>Quiz</h1>
    <button class="tile" data-act="roulette"><b>🎲 Sprachroulette</b><span>Zufällige Sprache aus allen ${LANGS.length}, 5 Wörter, sofort Quiz. Zählt nicht für Gold.</span></button>
    <button class="tile" data-act="survfor" data-l="${l}"><b>⏱ Survival-Check</b><span>2 Minuten, Ampel-Ergebnis: Kommst du in ${esc(nameOf(l))} durch?</span></button>
    <section class="sec"><h2>Sprach-Quiz</h2>
    <label class="f" for="qlang">Sprache</label><select id="qlang">${langOpts(l)}</select>
    <p class="hint">Gold-Fortschritt: ${Math.min(q.perfect||0,GOLD_RUNS)}/${GOLD_RUNS} fehlerfreie Runden · ${q.rounds||0} Runden gespielt · Bestwert ${q.best||0} %</p>
    <span class="f" style="display:block;font-size:14px;color:var(--mut);margin:12px 0 6px">Modus</span>
    <div class="seg three"><button data-act="qmode" data-m="mc" aria-pressed="${S.set.qmode==="mc"}">Auswahl</button><button data-act="qmode" data-m="type" aria-pressed="${S.set.qmode==="type"}">Tippen</button><button data-act="qmode" data-m="listen" aria-pressed="${S.set.qmode==="listen"}" ${hasV?"":"disabled"}>Hören</button></div>
    ${hasV?"":`<p class="hint">Hören ist aus: Dein Gerät hat keine Stimme für ${esc(nameOf(l))}.</p>`}
    ${S.set.qmode!=="listen"?`<span class="f" style="display:block;font-size:14px;color:var(--mut);margin:12px 0 6px">Richtung</span>
    <div class="seg"><button data-act="qdir" data-dir="x" aria-pressed="${S.set.qdir==="x"}">${esc(nameOf(l))} → Deutsch</button><button data-act="qdir" data-dir="de" aria-pressed="${S.set.qdir==="de"}">Deutsch → ${esc(nameOf(l))}</button></div>`:""}
    <span class="f" style="display:block;font-size:14px;color:var(--mut);margin:12px 0 6px">Länge</span>
    <div class="seg"><button data-act="qlen" data-n="10" aria-pressed="${S.set.qlen===10}">10 Fragen</button><button data-act="qlen" data-n="all" aria-pressed="${S.set.qlen==="all"}">Alle ${n}</button></div>
    <button class="btn" style="width:100%;margin-top:16px" data-act="qstart">Quiz starten</button>
    <p class="hint">Für Gold zählen fehlerfreie Runden mit mindestens ${Math.min(10,n)} Fragen – in jedem Modus. Quiz-Antworten verschieben keine Karteikarten.</p></section>`;
}
function startRoulette(){
  stopTimers();Q=null;V={tab:"quiz",sub:"roulette",arg:null};
  const l=pick(LANGS),items=shuffle(words(l)).slice(0,5).map(w=>w.id);
  const reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  render();
  const el=$("#wheel");let t=0;
  const land=()=>{clearInterval(spinT);spinT=null;newQ("roulette",l,items,"mc","x",{few:items.length<5})};
  if(reduce||!el){land();return}
  spinT=setInterval(()=>{t++;el.textContent=nameOf(pick(LANGS));if(t>14){el.textContent=nameOf(l);el.classList.remove("spin");clearInterval(spinT);spinT=setTimeout(land,700)}},80);
}
function startSurvival(l){
  if(!ready(l)||isHome(l))return;
  const pool=words(l).filter(w=>SURV_CATS.includes(w.cat)).map(w=>w.id);
  if(!pool.length){toast("Für "+nameOf(l)+" gibt es zu wenige Wörter für den Survival-Check.");return}
  const items=shuffle(pool).slice(0,SURV_MAX);
  const dir=pool.length>=4?"de":"x";
  V={tab:V.tab,sub:"survival",arg:l};
  newQ("survival",l,items,"mc",dir);
}
function vQuiz(){
  if(V.sub==="roulette"&&!Q)return `<h1>Sprachroulette</h1><div class="wheel spin" id="wheel" aria-live="polite">…</div><p class="hint" style="text-align:center">Das Rad dreht sich …</p>`;
  if(Q)return Q.done?vResult():vQuestion();
  return vQuizHome();
}

/* ---------- Reise ---------- */
function tripInfo(t){
  const left=daysBetween(today(),t.date),ws=words(t.lang),rest=ws.filter(w=>!learned(t.lang,w.id)).length;
  const per=left>0?Math.ceil(rest/left):rest;
  return {left,rest,per,total:ws.length};
}
function vTrip(){
  const trips=[...S.trips].sort((a,b)=>a.date.localeCompare(b.date));
  const card=t=>{const c=ctryOf(t.iso),{left,rest,per,total}=tripInfo(t),sv=S.surv[t.lang];
    const when=left>1?`noch <b class="cd">${left}</b> Tage`:left===1?`<b class="cd">Morgen</b> geht's los`:left===0?`<b class="cd">Heute!</b>`:`vorbei (${-left} Tage her)`;
    return `<div class="card" style="margin-top:12px"><div class="row"><div class="grow"><b style="font-size:20px">${esc(c?.name||t.iso)}</b><br><span class="hint">${esc(nameOf(t.lang))} · Abreise ${deDate(t.date)}</span></div></div>
      <div style="margin:10px 0">${when}</div>
      <div class="bar"><i style="width:${Math.round((total-rest)/total*100)}%"></i></div>
      <p class="hint">${total-rest}/${total} Wörter gelernt${left>=0&&rest?` · <b style="color:var(--ink)">${per} neue Wörter pro Tag</b>, um bis zur Abreise durch zu sein`:rest?"":" · alles gelernt 👏"}${sv?` · letzter Survival-Check: ${({g:"🟢",y:"🟡",r:"🔴"})[sv.light]} ${sv.ok}/${sv.n}`:""}</p>
      <div class="row"><button class="btn" data-act="triplearn" data-id="${t.id}" ${rest?"":"disabled"}>Heute lernen</button><button class="btn ghost" data-act="survfor" data-l="${t.lang}">Survival-Check</button><button class="btn ghost" data-act="sheet" data-iso="${t.iso}">Spickzettel</button><button class="btn ghost" data-act="tripdel" data-id="${t.id}" aria-label="Reise löschen">Löschen</button></div></div>`};
  const ctries=D.countries.filter(c=>learnable(c).length).sort((a,b)=>a.name.localeCompare(b.name,"de"));
  if(form&&!ctries.find(c=>c.iso===form.iso))form.iso=ctries[0].iso;
  const fc=form&&ctryOf(form.iso),fl=fc?learnable(fc):[];
  if(form&&!fl.includes(form.lang))form.lang=fl[0];
  const f=form?`<div class="card" style="margin-top:12px"><h3 style="margin-bottom:10px">Neue Reise</h3>
      <label class="f" for="tiso">Land</label><select id="tiso">${ctries.map(c=>`<option value="${c.iso}" ${c.iso===form.iso?"selected":""}>${esc(c.name)}</option>`).join("")}</select>
      <label class="f" for="tlang" style="margin-top:10px">Sprache</label><select id="tlang">${fl.map(l=>`<option value="${l}" ${l===form.lang?"selected":""}>${esc(nameOf(l))} (${words(l).length} Wörter)</option>`).join("")}</select>
      <label class="f" for="tdate" style="margin-top:10px">Abreise</label><input type="date" id="tdate" min="${today()}" value="${form.date||addDays(today(),14)}">
      <div class="row" style="margin-top:12px"><button class="btn" data-act="tripsave">Speichern</button><button class="btn ghost" data-act="tripcancel">Abbrechen</button></div></div>`
    :`<button class="btn" style="width:100%;margin-top:12px" data-act="tripnew">+ Reise anlegen</button>`;
  return `<h1>Reise</h1><p class="hint">Abreisedatum eintragen – MUNDWERK rechnet aus, wie viele neue Wörter du pro Tag brauchst.</p>
    ${f}${trips.map(card).join("")}
    ${!trips.length&&!form?`<p class="hint" style="margin-top:16px">Noch keine Reise geplant. Spickzettel und Survival-Check findest du auch bei jedem Land im Pass.</p>`:""}`;
}

/* ---------- Spickzettel (A4) ---------- */
function vSheet(iso){
  const c=ctryOf(iso);if(!c)return "<p>Land nicht gefunden.</p>";
  const main=c.langs.filter(l=>ready(l)&&!isHome(l)),langs=main.length?main:learnable(c).slice(0,1);
  const block=l=>{const g=L[l],traps=words(l).filter(w=>g.words[w.id].f);
    return `<h2>${esc(g.name)} <span style="font-weight:400" lang="${l}" dir="auto">· ${esc(g.native)}</span></h2>
      <p class="sub">${g.tone?(/^Tonsprache/.test(g.hint)?"":"Tonsprache – Silben gleichmäßig."):"GROSS = betonte Silbe."} ${esc(g.hint)}</p>
      <div class="cols">${CATS.map(cat=>{const ks=CON.filter(k=>k.cat===cat.id&&g.words[k.id]);if(!ks.length)return "";
        return `<div class="blk"><h3>${esc(cat.de)}</h3><table>${ks.map(k=>{const w=g.words[k.id];
          return `<tr><td class="d">${esc(k.de)}</td><td><span class="o" style="font-weight:700" lang="${l}" dir="auto">${esc(w.o)}</span>${w.t?` <span class="tr">${esc(w.t)}</span>`:""}</td><td class="a">${esc(w.a)}${w.c?" ⚠":""}</td></tr>`}).join("")}</table></div>`}).join("")}
      ${traps.length?`<div class="blk"><h3>Fallen für Deutschsprachige</h3><ul>${traps.map(k=>`<li><b>${esc(k.de)}:</b> ${esc(g.words[k.id].f)}</li>`).join("")}</ul></div>`:""}</div>`};
  return `<div class="row noprint"><div class="grow"><h1 style="font-size:28px">Spickzettel</h1><p class="hint" style="margin:4px 0 0">Eine A4-Seite zum Ausdrucken oder als PDF speichern.</p></div>
      <button class="btn" data-act="print">Drucken / PDF</button></div>
    <article class="sheet"><h1>${esc(c.name)} – Spickzettel</h1><p class="sub">MUNDWERK · Der Sprach-Reisepass · ⚠ = unsicherer Eintrag</p>
      ${langs.map(block).join("")}
      ${c.culture.length?`<div class="blk"><h2>Kultur</h2><ul>${c.culture.map(s=>`<li>${esc(s)}</li>`).join("")}</ul></div>`:""}</article>`;
}

/* ---------- Mehr: Statistik, Fallen, Backup ---------- */
function streak(){let d=today(),n=0;if(!S.days[d])d=addDays(d,-1);while(S.days[d]){n++;d=addDays(d,-1)}return n}
function vTraps(){
  const ls=LANGS.filter(l=>words(l).some(w=>L[l].words[w.id].f));
  return `<h1>Fallen</h1><p class="hint">Wörter, bei denen Deutschsprachige typischerweise danebenliegen – falsche Freunde, Gesten, Zahlen.</p>
    ${ls.map(l=>`<section class="cat"><h3><button class="back" style="border:0;padding:0;min-height:0;font:inherit;color:inherit" data-act="lang" data-l="${l}">${esc(nameOf(l))} ›</button></h3>
      ${words(l).filter(w=>L[l].words[w.id].f).map(k=>{const w=L[l].words[k.id];return `<div class="miss2"><span class="hint">${esc(k.de)}</span> · <b lang="${l}" dir="auto">${esc(w.o)}</b><br><span class="trap">${esc(w.f)}</span></div>`}).join("")}</section>`).join("")}`;
}
function vMore(){
  let total=0;const started=new Set();
  for(const l of LANGS){const n=learnedCount(l);total+=n;if(n)started.add(l)}
  const conts=Object.fromEntries(CONTS.map(c=>[c,{s:0,t:0}]));
  for(const l of LANGS)for(const ct of (LCONT[l]||[])){conts[ct].t++;if(started.has(l))conts[ct].s++}
  const qs=Object.values(S.quiz),rounds=qs.reduce((s,q)=>s+(q.rounds||0),0),perfect=qs.reduce((s,q)=>s+(q.perfect||0),0);
  const nTraps=LANGS.reduce((s,l)=>s+words(l).filter(w=>L[l].words[w.id].f).length,0);
  return `<h1>Statistik</h1>
    <div class="kpis" style="margin-top:14px"><div class="kpi"><b>${streak()}</b><span>Tage Streak</span></div>
      <div class="kpi"><b>${total}</b><span>Wörter gelernt</span></div><div class="kpi"><b>${started.size}</b><span>Sprachen begonnen</span></div>
      <div class="kpi"><b>${rounds}</b><span>Quiz-Runden</span></div><div class="kpi"><b>${perfect}</b><span>davon fehlerfrei</span></div><div class="kpi"><b>${S.rl.n}</b><span>× Roulette</span></div></div>
    <section class="sec"><h2>Sprachen pro Kontinent</h2><p class="hint">Begonnene Sprachen (mind. ein Wort gelernt) von allen, die dort gesprochen werden.</p>
      ${CONTS.map(ct=>`<div class="brow"><span>${esc(ct)}</span><div class="bar"><i style="width:${conts[ct].t?conts[ct].s/conts[ct].t*100:0}%"></i></div><b class="mono">${conts[ct].s}/${conts[ct].t}</b></div>`).join("")}</section>
    <button class="tile" data-act="traps"><b>⚠ Fallen für Deutschsprachige</b><span>${nTraps} Stolperfallen in allen Sprachen auf einen Blick.</span></button>
    <section class="sec"><h2>Backup</h2><p class="hint">Fortschritt liegt nur auf diesem Gerät. Exportiere ab und zu ein Backup – Browserdaten löschen heißt sonst: alles weg.${storeOk?"":" <b style='color:var(--bad)'>Achtung: Speichern ist hier gerade nicht möglich.</b>"}</p>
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
  modal(`<h3>Backup exportieren</h3><p class="hint">Als Datei speichern – oder kopieren und z. B. in Notizen sichern.</p>
    <textarea id="exp" readonly>${esc(exportJSON())}</textarea>
    <div class="row" style="margin-top:12px"><button class="btn" data-act="dlexp">Als Datei</button><button class="btn ghost" data-act="copyexp">Kopieren</button><button class="btn ghost" data-act="close">Schließen</button></div>`);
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
    adopt(st);save();closeModal();render();toast("Backup importiert.");
  }catch(e){toast("Das ist kein gültiges MUNDWERK-Backup.")}
}

/* ---------- Render ---------- */
function render(){
  renderHead();renderTabs();
  const a=$("#app");
  if(V.sub==="country")a.innerHTML=vCountry(V.arg);
  else if(V.sub==="lang")a.innerHTML=vLang(V.arg);
  else if(V.sub==="sheet")a.innerHTML=vSheet(V.arg);
  else if(V.sub==="traps")a.innerHTML=vTraps();
  else if(V.sub==="survival"||V.sub==="roulette")a.innerHTML=Q?(Q.done?vResult():vQuestion()):vQuiz();
  else if(V.tab==="pass")a.innerHTML=vPass();
  else if(V.tab==="learn")a.innerHTML=vLearn();
  else if(V.tab==="quiz")a.innerHTML=vQuiz();
  else if(V.tab==="trip")a.innerHTML=vTrip();
  else a.innerHTML=vMore();
  if(Q&&!Q.done&&!Q.ans){const t=$("#tin");if(t)t.focus()}
  if(Q&&Q.ans&&!Q.done){const n=$("#qnext");if(n)n.focus({preventScroll:true})}
}

/* ---------- Events ---------- */
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-act]");
  if(!b){if(e.target.id==="modal")closeModal();return}
  const d=b.dataset;
  switch(d.act){
    case "tab":stopTimers();Q=null;go(d.tab);break;
    case "back":stopTimers();Q=null;go(V.tab);break;
    case "country":go("pass","country",d.iso);break;
    case "lang":go(V.tab,"lang",d.l);break;
    case "learnlang":S.set.lang=d.l;tripPer=null;save();stopTimers();Q=null;go("learn");break;
    case "quizlang":S.set.qlang=d.l;save();stopTimers();Q=null;go("quiz");break;
    case "say":say(d.l,d.id);break;
    case "region":{S.set.region=d.r;save();const m=$("#worldmap");if(m)m.setAttribute("viewBox",D.map.v[d.r].join(" "));
      document.querySelectorAll("[data-act=region]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.r===d.r));break}
    case "sf":S.set.sf=d.f;save();{const y=window.scrollY;render();window.scrollTo(0,y)}break;
    /* Karteikarten */
    case "dir":S.set.dir=d.dir;save();render();break;
    case "start":startSession();break;
    case "flip":if(sess&&!sess.flip){sess.flip=true;render()}break;
    case "grade":{const ok=d.ok==="1",id=sess.q[sess.i];grade(sess.l,id,sess.dir,ok);
      if(ok)sess.ok++;else{sess.bad++;if(!sess.retry.has(id)){sess.retry.add(id);sess.q.push(id)}}
      sess.i++;sess.flip=false;render();break}
    case "again":startSession();break;
    case "endsess":sess=null;render();break;
    case "notrip":tripPer=null;render();break;
    /* Quiz */
    case "qmode":S.set.qmode=d.m;save();render();break;
    case "qdir":S.set.qdir=d.dir;save();render();break;
    case "qlen":S.set.qlen=d.n==="all"?"all":+d.n;save();render();break;
    case "qstart":startQuiz();break;
    case "ans":answer(null,+d.i);break;
    case "qnext":nextQ();break;
    case "qagain":{const m=Q.mode;Q=null;S.set.qmode=m;startQuiz();break}
    case "qquit":stopTimers();Q=null;V.sub=V.sub==="survival"||V.sub==="roulette"?null:V.sub;render();window.scrollTo(0,0);break;
    case "roulette":V.tab="quiz";startRoulette();window.scrollTo(0,0);break;
    case "survfor":window.scrollTo(0,0);startSurvival(d.l);break;
    /* Reise */
    case "tripnew":form={iso:"",lang:"",date:addDays(today(),14)};render();break;
    case "tripfor":form={iso:d.iso,lang:"",date:addDays(today(),14)};go("trip");break;
    case "tripcancel":form=null;render();break;
    case "tripsave":{const date=$("#tdate").value;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){toast("Bitte ein Abreisedatum wählen.");break}
      S.trips.push({id:Date.now().toString(36),iso:form.iso,lang:form.lang,date});form=null;save();render();toast("Reise gespeichert. Gute Vorbereitung!");break}
    case "tripdel":modal(`<h3>Reise löschen?</h3><p class="hint">Dein Lernfortschritt bleibt erhalten, nur die Reise verschwindet.</p>
      <div class="row"><button class="btn" style="background:var(--bad);color:#fff" data-act="tripdelgo" data-id="${d.id}">Löschen</button><button class="btn ghost" data-act="close">Abbrechen</button></div>`);break;
    case "tripdelgo":S.trips=S.trips.filter(t=>t.id!==d.id);save();closeModal();render();break;
    case "triplearn":{const t=S.trips.find(x=>x.id===d.id);if(!t)break;const {per}=tripInfo(t);
      S.set.lang=t.lang;S.set.cat="all";save();go("learn");tripPer=Math.max(1,per);render();break}
    /* Spickzettel, Fallen */
    case "sheet":go(V.tab,"sheet",d.iso);break;
    case "print":try{window.print()}catch(err){toast("Drucken ist hier blockiert – öffne die App direkt im Browser.")}break;
    case "traps":go("more","traps");break;
    /* Backup */
    case "export":doExport();break;
    case "import":doImport();break;
    case "copyexp":navigator.clipboard.writeText(exportJSON()).then(()=>toast("Kopiert."),()=>{const t=$("#exp");t.select();toast("Text markiert – bitte manuell kopieren.")});break;
    case "dlexp":try{const u=URL.createObjectURL(new Blob([exportJSON()],{type:"application/json"})),x=document.createElement("a");
      x.href=u;x.download="mundwerk-backup-"+today()+".json";document.body.appendChild(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}catch(err){toast("Download hier nicht erlaubt – bitte kopieren.")}break;
    case "impgo":{const f=$("#impfile").files[0];if(f){f.text().then(applyImport)}else applyImport($("#imptext").value);break}
    case "reset":modal(`<h3>Alles zurücksetzen?</h3><p class="hint">Alle Karten, Stempel, Reisen und die Streak werden gelöscht. Vorher ein Backup exportieren?</p>
      <div class="row"><button class="btn" style="background:var(--bad);color:#fff" data-act="resetgo">Ja, löschen</button><button class="btn ghost" data-act="close">Abbrechen</button></div>`);break;
    case "resetgo":S=fresh();save();closeModal();render();toast("Zurückgesetzt.");break;
    case "close":closeModal();break;
  }
});
document.addEventListener("submit",e=>{
  if(e.target.id!=="tform")return;e.preventDefault();answer($("#tin").value,null);
});
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.id==="slang"){S.set.lang=t.value;tripPer=null;save();render()}
  if(t.id==="scat"){S.set.cat=t.value;save();render()}
  if(t.id==="snew"){S.set.newPer=+t.value;save()}
  if(t.id==="qlang"){S.set.qlang=t.value;save();render()}
  if(t.id==="tiso"){form.iso=t.value;form.lang="";form.date=$("#tdate").value;render()}
  if(t.id==="tlang"){form.lang=t.value}
  if(t.id==="tdate"){form.date=t.value}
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
  if($("#modal").classList.contains("open"))return;
  if(V.tab==="learn"&&sess){
    if(e.key===" "&&!sess.flip){e.preventDefault();sess.flip=true;render()}
    else if(sess.flip&&(e.key==="1"||e.key==="2")){$(`[data-act=grade][data-ok="${e.key==="2"?1:0}"]`)?.click()}
  }
  if(Q&&!Q.done&&e.target.tagName!=="INPUT"){
    if(!Q.ans&&Q.opts&&/^[1-4]$/.test(e.key)&&+e.key<=Q.opts.length)answer(null,+e.key-1);
    else if(Q.ans&&Q.kind!=="survival"&&e.key==="Enter"&&document.activeElement?.id!=="qnext"){e.preventDefault();nextQ()}
  }
});
if(synth){loadVoices();try{synth.addEventListener("voiceschanged",()=>{loadVoices();for(const k in vcache)delete vcache[k];if(!sess&&!Q)render()})}catch(e){}}

/* Ansicht bei Neuladen behalten (laufende Quiz-Runden nicht) */
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({V:{tab:V.tab,sub:["survival","roulette"].includes(V.sub)?null:V.sub,arg:V.arg}}));
const boot=d=>{if(d&&d.V)V=d.V;render()};
hot?.ready?hot.ready(boot):boot(hot?.data);
}
