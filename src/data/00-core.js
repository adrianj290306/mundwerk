/* ============================================================
   MUNDWERK – Datenkern
   Neue Sprache ergänzen: eigene Datei/Block mit
     MW.addLanguage("xx",{native:"…",tts:"xx-XX",hint:"…"},`
     hallo|Original|Transliteration|AUS-spra-che|Notiz|Flags
     …`);
   Flags: "?" = unsicher (⚠ prüfen) · "!Text" = Fallen-Warnung · "?!Text" = beides
   Transliteration leer lassen bei lateinischer Schrift.
   Fehlt ein Wort (gibt es nicht verlässlich), die Zeile einfach weglassen.
   Zeilen mit # sind Kommentare.
   ============================================================ */
window.MW={
  cats:[
    {id:"basics",de:"Basics"},{id:"unterwegs",de:"Unterwegs"},{id:"essen",de:"Essen & Trinken"},
    {id:"einkaufen",de:"Einkaufen"},{id:"stadion",de:"Stadion"},{id:"notfall",de:"Notfall"},{id:"zahlen",de:"Zahlen"}],
  concepts:[
    ["hallo","basics","Hallo"],["tschuess","basics","Tschüss"],["danke","basics","Danke"],["bitte","basics","Bitte"],
    ["entschuldigung","basics","Entschuldigung"],["ja","basics","Ja"],["nein","basics","Nein"],["nichtverstehen","basics","Ich verstehe nicht"],
    ["woist","unterwegs","Wo ist …?"],["bahnhof","unterwegs","Bahnhof"],["bus","unterwegs","Bus"],["ticket","unterwegs","Ticket"],
    ["hotel","unterwegs","Hotel"],["links","unterwegs","links"],["rechts","unterwegs","rechts"],
    ["wasser","essen","Wasser"],["bier","essen","Bier"],["einbier","essen","Ein Bier, bitte"],["prost","essen","Prost!"],
    ["rechnung","essen","Die Rechnung, bitte"],["lecker","essen","lecker"],
    ["kosten","einkaufen","Wie viel kostet das?"],["zuteuer","einkaufen","zu teuer"],
    ["stadion","stadion","Stadion"],["tor","stadion","Tor!"],["spiel","stadion","Spiel"],["eintritt","stadion","Eintrittskarte"],["auswaerts","stadion","Auswärtsfan"],
    ["hilfe","notfall","Hilfe!"],["polizei","notfall","Polizei"],["arzt","notfall","Arzt"],["toilette","notfall","Toilette"],
    ["n1","zahlen","1"],["n2","zahlen","2"],["n3","zahlen","3"],["n4","zahlen","4"],["n5","zahlen","5"],["n6","zahlen","6"],
    ["n7","zahlen","7"],["n8","zahlen","8"],["n9","zahlen","9"],["n10","zahlen","10"],["n20","zahlen","20"],["n50","zahlen","50"],["n100","zahlen","100"]
  ].map(([id,cat,de])=>({id,cat,de})),
  names:{},langs:{},countries:[],
  addLanguage(code,def,text){
    const words={};
    if(def.words)for(const [id,v] of Object.entries(def.words)){
      const [o,t,a,n,x]=v;words[id]={o,t:t||"",a:a||"",n:n||"",f:(x&&x.f)||"",c:!!(x&&x.c)};
    }
    if(text)for(const line of text.split("\n")){
      const s=line.trim();if(!s||s[0]==="#")continue;
      const [id,o,t,a,n,fl]=s.split("|").map(x=>(x||"").trim());
      if(!id||!o)continue;
      const flag=fl||"";words[id]={o,t,a,n,c:flag.startsWith("?"),f:flag.includes("!")?flag.slice(flag.indexOf("!")+1).trim():""};
    }
    if(def.home)for(const k of this.concepts)words[k.id]={o:k.de,t:"",a:"",n:"",f:"",c:false};
    const name=def.name||this.names[code]||code;this.names[code]=name;
    this.langs[code]={code,name,native:def.native||name,tts:[].concat(def.tts||[]),hint:def.hint||"",home:!!def.home,tone:!!def.tone,words};
  },
  addCountries(list){for(const c of list){const i=this.countries.findIndex(x=>x.iso===c.iso);if(i>=0)this.countries[i]=c;else this.countries.push(c)}}
};
/* Deutsche Namen aller Sprachen im Pass */
Object.assign(MW.names,{
 de:"Deutsch",sq:"Albanisch",ro:"Rumänisch",ru:"Russisch",cs:"Tschechisch",pl:"Polnisch",sr:"Serbisch",hu:"Ungarisch",
 en:"Englisch",fr:"Französisch",es:"Spanisch",it:"Italienisch",pt:"Portugiesisch",nl:"Niederländisch",da:"Dänisch",tr:"Türkisch",
 sv:"Schwedisch",nb:"Norwegisch",fi:"Finnisch",et:"Estnisch",lv:"Lettisch",lt:"Litauisch",is:"Isländisch",ca:"Katalanisch",
 lb:"Luxemburgisch",mt:"Maltesisch",sk:"Slowakisch",sl:"Slowenisch",hr:"Kroatisch",bs:"Bosnisch",cnr:"Montenegrinisch",
 mk:"Mazedonisch",bg:"Bulgarisch",el:"Griechisch",uk:"Ukrainisch",
 ar:"Arabisch",fa:"Persisch",he:"Hebräisch",hy:"Armenisch",ka:"Georgisch",az:"Aserbaidschanisch",kk:"Kasachisch",ky:"Kirgisisch",
 uz:"Usbekisch",tk:"Turkmenisch",tg:"Tadschikisch",mn:"Mongolisch",zh:"Chinesisch",ja:"Japanisch",ko:"Koreanisch",
 hi:"Hindi",ur:"Urdu",bn:"Bengalisch",ne:"Nepali",si:"Singhalesisch",dv:"Dhivehi",dz:"Dzongkha",my:"Birmanisch",
 th:"Thai",lo:"Laotisch",km:"Khmer",vi:"Vietnamesisch",ms:"Malaiisch",id:"Indonesisch",fil:"Filipino",tet:"Tetum",
 am:"Amharisch",ti:"Tigrinya",so:"Somali",sw:"Swahili",rw:"Kinyarwanda",rn:"Kirundi",mg:"Malagasy",st:"Sesotho",
 ss:"Siswati",tn:"Setswana",ny:"Chichewa",sn:"Shona",zu:"Zulu",bm:"Bambara",ha:"Hausa",ht:"Haitianisch",
 fj:"Fidschianisch",gil:"Kiribatisch",tpi:"Tok Pisin",sm:"Samoanisch",to:"Tongaisch",tvl:"Tuvaluisch",bi:"Bislama",
 be:"Belarussisch",ga:"Irisch",gn:"Guaraní",qu:"Quechua",ay:"Aymara",rm:"Rätoromanisch",xh:"Xhosa",af:"Afrikaans",
 ps:"Paschtu",ta:"Tamil",mi:"Māori",sg:"Sango",mos:"Mooré",zdj:"Komorisch",crs:"Seychellen-Kreol",mh:"Marshallesisch",
 pau:"Palauisch",na:"Nauruisch",ff:"Fulfulde",wo:"Wolof",ln:"Lingála",kg:"Kikongo"
});
MW.addLanguage("de",{home:true,native:"Deutsch",tts:"de-DE"});
