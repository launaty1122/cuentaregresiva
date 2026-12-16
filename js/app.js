/* ═════════ Agenda: datos, cuenta regresiva, lista, agregar y ajustes ═════════ */
const $ = id => document.getElementById(id);
const ICO = {
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  edit:'<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v4M10 15h4"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  dot:'<circle cx="12" cy="12" r="4"/>',
  ring:'<circle cx="12" cy="12" r="7"/>',
  half:'<circle cx="12" cy="12" r="7"/><path d="M12 5a7 7 0 0 1 0 14z" fill="currentColor"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  warn:'<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
  link:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  chev:'<path d="m9 5 7 7-7 7"/>',
  atras:'<path d="m15 5-7 7 7 7"/>',
  mas:'<path d="M12 5v14M5 12h14"/>',
  menos:'<path d="M5 12h14"/>',
  lista:'<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>',
  llave:'<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l3 3M14 9l2 2"/>',
  mapa:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  arbol:'<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M8.5 6H11a3 3 0 0 1 3 3v0a3 3 0 0 0 1.5 2.6M8.5 18H11a3 3 0 0 0 3-3v0a3 3 0 0 1 1.5-2.6"/>',
  capas:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  reloj:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  estrella:'<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  libro:'<path d="M5 19V5.5A1.5 1.5 0 0 1 6.5 4H19v13H6.5A1.5 1.5 0 0 0 5 18.5 1.5 1.5 0 0 0 6.5 20H19"/><path d="M9 8h6"/>'
};
const ico = (k, extra='') => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${ICO[k]}</svg>`;

function pregunta(txt, si="Sí"){
  return new Promise(res=>{
    const d=document.createElement("dialog"); d.className="dlg";
    d.innerHTML=`<p>${E(txt)}</p><div class="botones"><button class="btn sec" data-no>Cancelar</button>
      <button class="btn pri" data-si>${E(si)}</button></div>`;
    document.body.appendChild(d); d.showModal();
    const fin=r=>{d.close();d.remove();res(r)};
    d.querySelector("[data-si]").onclick=()=>fin(true);
    d.querySelector("[data-no]").onclick=()=>fin(false);
    d.addEventListener("cancel",e=>{e.preventDefault();fin(false)});
    d.onclick=e=>{if(e.target===d)fin(false)};
  });
}

// Paleta Neon Pulse: cada tipo es una pareja de degradado (c → c2)
const BASE={PROVA:{e:"Prueba",c:"#FF0080",c2:"#8338EC"},TESTE:{e:"Teste",c:"#FF00FF",c2:"#8338EC"},
 PRATICA:{e:"Práctica",c:"#06FFA5",c2:"#0034FF"},RELATORIO:{e:"Relatório",c:"#00FFFF",c2:"#0034FF"},
 ENTREGA:{e:"Entrega",c:"#C6FF33",c2:"#06FFA5"},AVANCE:{e:"Avance",c:"#39FF14",c2:"#00FFFF"},
 PRESENTACION:{e:"Presentación",c:"#8338EC",c2:"#0034FF"},SEMINARIO:{e:"Seminario",c:"#FF00FF",c2:"#0034FF"},
 EVENTO:{e:"Evento",c:"#00FFFF",c2:"#8338EC"},ADMIN:{e:"Trámite",c:"#7D74C9",c2:"#3D3590"},
 RECUPERACION:{e:"Recuperación",c:"#FF9933",c2:"#FF0080"}};
let TIPOS=JSON.parse(JSON.stringify(BASE));
let extra=[],ocultas=[],hechas=[],archivados=[],editadas={},migs=[],pend=[],foto=null,editando=null;

const hoy=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const aFecha=f=>{const[a,m,d]=f.split("-").map(Number);return new Date(a,m-1,d)};
const dd=f=>Math.round((aFecha(f)-hoy())/864e5);
const fx=f=>aFecha(f).toLocaleDateString("es",{day:"numeric",month:"short"});
const mes=f=>aFecha(f).toLocaleDateString("es",{month:"long",year:"numeric"});
const E=s=>String(s??"").replace(/[<>&"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;"}[c]));
const td=()=>[...SEM,...extra]
 .filter(i=>!ocultas.includes(i.id))
 .map(i=>({...i,...(editadas[i.id]||{}),hecho:hechas.includes(i.id)}))
 .filter(i=>!archivados.includes(i.g))
 .sort((a,b)=>a.f<b.f?-1:1);
const inf=t=>{const v=TIPOS[t]||{e:t,c:"#7D74C9"};return {...v,c2:v.c2||"#8338EC"}};
const gv=t=>{const v=inf(t);return `--c:${v.c};--c2:${v.c2}`};
const urg=n=>n<=3?1:n<=7?.75:n<=15?.5:.3;
const plural=(n,a,b)=>n===1?a:b;

/* ───────── Google Calendar ───────── */
const ymd=f=>f.replaceAll("-","");
function sigDia(f){const d=aFecha(f);d.setDate(d.getDate()+1);
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}`}
const gcal=i=>"https://calendar.google.com/calendar/render?action=TEMPLATE"
  +"&text="+encodeURIComponent(`${i.n} · ${i.g}`)
  +"&dates="+ymd(i.f)+"/"+sigDia(i.f)
  +"&details="+encodeURIComponent(`${inf(i.t).e}${i.d?" — "+i.d:""}\n(Cuánto falta)`);

/* ───────── Inicio ───────── */
function inicio(){
  const h=new Date().getHours();
  $("saludo").textContent=h<12?"Buen día":h<19?"Buenas tardes":"Buenas noches";
  const f=new Date().toLocaleDateString("es",{weekday:"long",day:"numeric",month:"long"});
  $("fechaHoy").textContent=f.charAt(0).toUpperCase()+f.slice(1);
  const pendientes=td().filter(i=>!i.hecho&&dd(i.f)>=0);
  const vencidas=td().filter(i=>!i.hecho&&dd(i.f)<0);
  const prox=pendientes[0];
  let html="";
  if(prox){const n=dd(prox.f),c=inf(prox.t).c;
    html+=`<article class="card neon hero" style="${gv(prox.t)}">
      <div><span class="etq">Lo próximo · ${E(inf(prox.t).e)}</span>
        <div class="grande"><span class="num">${n}</span><small>${n===0?"es hoy":plural(n,"día","días")}</small></div>
        <h3>${E(prox.n)}</h3><p class="m">${E(prox.g)} · ${fx(prox.f)}</p></div>
      <div class="botones">
        <button class="btn pri chico" data-hecha="${prox.id}">${ico("check")}Hecha</button>
        <a class="btn sec chico" href="${gcal(prox)}" target="_blank" rel="noopener">${ico("cal")}A Google Calendar</a>
      </div></article>`;
  } else html+=`<article class="card neon hero" style="--c:#06FFA5;--c2:#0034FF"><div><span class="etq">Lo próximo</span>
      <h3>No tienes nada pendiente.</h3><p class="m">Agrega un cronograma desde el botón +.</p></div></article>`;

  const sem7=pendientes.filter(i=>dd(i.f)<=7).length;
  html+=`<button class="card neon mini" data-ir="t2" style="${vencidas.length?"--c:#FF0080;--c2:#FF00FF":"--c:#06FFA5;--c2:#39FF14"}">
    <span class="etq">Vencidas sin marcar</span><span class="num">${vencidas.length}</span>
    <p>${vencidas.length?"Márcalas o reprográmalas":"Todo al día"}</p></button>`;
  html+=`<button class="card neon mini" data-ir="t5" style="--c:#0034FF;--c2:#00FFFF" id="miniCarrera">
    <span class="etq">Carrera</span><span class="num">—</span><p>Avance del curso</p></button>`;

  // semana: puntos por día
  const dias=[...Array(7)].map((_,k)=>{const d=hoy();d.setDate(d.getDate()+k);return d});
  const porDia=dias.map(d=>pendientes.filter(i=>aFecha(i.f).getTime()===d.getTime()));
  const pesada=porDia.reduce((m,x,k)=>x.filter(i=>["PROVA","TESTE","RECUPERACION"].includes(i.t)).length>=2&&m<0?k:m,-1);
  html+=`<article class="card semana"><span class="etq">Próximos 7 días · ${sem7} ${plural(sem7,"actividad","actividades")}</span>
    <div class="dias">${dias.map((d,k)=>`<div class="dia${k===0?" hoy":""}">${d.toLocaleDateString("es",{weekday:"short"}).replace(".","")}
      <b>${d.getDate()}</b><div class="pila">${porDia[k].map(i=>`<i class="orbe" style="${gv(i.t)}" title="${E(i.n)}"></i>`).join("")}</div></div>`).join("")}</div>
    ${pesada>=0?`<p class="alerta-sem">${ico("warn",'style="width:16px;height:16px"')} El ${dias[pesada].toLocaleDateString("es",{weekday:"long"})} tienes más de una evaluación.</p>`:""}
  </article>`;
  $("bento").innerHTML=html;
  if(window.miniCarrera) window.miniCarrera();
}

function vencidasUI(){
  const c=$("venc");
  const v=td().filter(i=>!i.hecho&&dd(i.f)<0).reverse();
  c.hidden=!v.length;
  c.innerHTML=v.length?`<p class="sub">Se pasaron sin marcar · ${v.length}</p>`+v.slice(0,3).map(fila).join("")
    +(v.length>3?`<button class="btn fant" id="verVenc">Ver las ${v.length}</button>`:""):"";
  const bv=$("verVenc");
  if(bv) bv.onclick=()=>{fT.value="";fG.value="";fV.value="pas";lista();irA("t2",true)};
}

function ruedas(){
  const t=$("hT").value, g=$("hG").value, lim=+$("hD").value;
  const v=td().filter(i=>{const n=dd(i.f);
    return !i.hecho && n>=0 && n<=lim && (!t||i.t===t) && (!g||i.g===g)});
  $("ruedas").innerHTML= !v.length
   ? '<p class="nada">Nada en ese rango. Amplía el rango arriba.</p>'
   : v.map(i=>{const n=dd(i.f), tope=Math.min(lim,60), p=Math.max(.04,Math.min(1,1-n/tope));
     return `<article class="card halo rueda" style="${gv(i.t)};--glow:${urg(n)*.4}">
       <div class="aro" style="--p:${(p*100).toFixed(1)}%" role="img" aria-label="${E(i.n)}: faltan ${n} días">
         <span class="num">${n}</span><small>${n===0?"HOY":n===1?"DÍA":"DÍAS"}</small></div>
       <h3>${E(i.n)}</h3><p>${E(i.g)} · ${fx(i.f)}</p></article>`
   }).join("");
}

function selects(){
  const ts=[...new Set(td().map(i=>i.t))].sort((a,b)=>inf(a).e.localeCompare(inf(b).e));
  const gs=[...new Set(td().map(i=>i.g))].sort();
  const optT='<option value="">Todos los tipos</option>'+ts.map(t=>`<option value="${t}">${E(inf(t).e)}</option>`).join("");
  const optG='<option value="">Todas las materias</option>'+gs.map(g=>`<option value="${E(g)}">${E(g)}</option>`).join("");
  [["fT",optT],["hT",optT],["fG",optG],["hG",optG]].forEach(([id,html])=>{
    const el=$(id); const v=el.value; el.innerHTML=html; el.value=v;});
  $("gl").innerHTML=gs.map(g=>`<option value="${E(g)}">`).join("");
}
const opcionesTipo=()=>Object.entries(TIPOS).map(([k,v])=>`<option value="${k}">${E(v.e)}</option>`).join("");

function fila(i){
  if(editando===i.id) return formEdit(i);
  const n=dd(i.f),d=inf(i.t),tarde=n<0&&!i.hecho;
  return `<div class="item${tarde?" tarde":""}${i.hecho?" hecho":""}" style="${gv(i.t)}">
   <div class="d"><span class="num">${i.hecho?"✓":tarde?-n:n}</span>
     <i>${i.hecho?"HECHA":tarde?(n===-1?"DÍA ATRÁS":"DÍAS ATRÁS"):n===0?"HOY":n===1?"DÍA":"DÍAS"}</i></div>
   <div class="c"><h4>${E(i.n)}</h4><p class="m">${E(i.g)} · ${E(d.e)} · ${fx(i.f)}${window.notaDe&&notaDe(i)?` · <b style="color:var(--tinta)">${notaDe(i)}</b>`:""}</p>
   ${i.d?`<p class="nt">${E(i.d)}</p>`:""}
   ${tarde?`<button class="btn sec chico repro" data-repro="${i.id}">Reprogramar</button>`:""}</div>
   <div class="acc">
     <button class="ic" data-hecha="${i.id}" aria-label="${i.hecho?"Desmarcar":"Marcar hecha"}: ${E(i.n)}">${ico(i.hecho?"undo":"check")}</button>
     <button class="ic" data-edit="${i.id}" aria-label="Editar: ${E(i.n)}">${ico("edit")}</button>
     ${!i.hecho&&n>=0?`<a class="ic" href="${gcal(i)}" target="_blank" rel="noopener" aria-label="Agregar a Google Calendar: ${E(i.n)}">${ico("cal")}</a>`:""}
     <button class="ic" data-del="${i.id}" aria-label="Quitar: ${E(i.n)}">${ico("x")}</button>
   </div></div>`}

function formEdit(i){
  return `<div class="item edit" style="${gv(i.t)}"><form class="man ed" data-id="${i.id}">
   <div><label>Qué es</label><input name="n" value="${E(i.n)}" required></div>
   <div><label>Cuándo</label><input name="f" type="date" value="${i.f}" required></div>
   <div><label>Tipo</label><select name="t">${Object.entries(TIPOS).map(([k,v])=>
     `<option value="${k}"${k===i.t?" selected":""}>${E(v.e)}</option>`).join("")}</select></div>
   <div><label>Materia o grupo</label><input name="g" value="${E(i.g)}" list="gl" required></div>
   <div><label>Nota</label><input name="d" value="${E(i.d||"")}"></div>
   <div class="botones"><button class="btn pri" type="submit">Guardar cambios</button>
     <button class="btn sec" type="button" data-cancel="1">Cancelar</button></div>
  </form></div>`}

function lista(){
  const t=$("fT").value,g=$("fG").value,v=$("fV").value;
  let r=td().filter(i=>(!t||i.t===t)&&(!g||i.g===g));
  if(v==="fut") r=r.filter(i=>!i.hecho);
  else if(v==="pas") r=r.filter(i=>dd(i.f)<0&&!i.hecho);
  else if(v==="hec") r=r.filter(i=>i.hecho);
  if(!r.length){$("lista").innerHTML='<p class="nada">Nada con esos filtros.</p>';return}
  let h="",m="";
  r.forEach(i=>{const k=mes(i.f);if(k!==m){m=k;h+=`<p class="mes">${k}</p>`}h+=fila(i)});
  $("lista").innerHTML=h;
}

const pintar=()=>{inicio();vencidasUI();ruedas();selects();lista();tiposUI();gruposUI();papeleraUI();if(window.carreraUI)carreraUI()};

/* ───────── Navegación ───────── */
function irA(id,empujar){
  document.querySelectorAll('[role=tab]').forEach(o=>{
    const on=o.id===id; o.setAttribute("aria-selected",on);
    $(o.getAttribute("aria-controls")).hidden=!on});
  window.scrollTo(0,0);
  if(empujar){ try{ history.pushState({tab:id},"") }catch(e){} }
}
document.querySelectorAll('[role=tab]').forEach(b=>b.onclick=()=>{
  // tocar Carrera estando en una subsección vuelve al panel
  if(b.id==="t5"&&window.subCarrera) subCarrera(null,false);
  if(b.getAttribute("aria-selected")==="true")return;
  irA(b.id,true);
});
window.addEventListener("popstate",e=>{
  irA(e.state&&e.state.tab||"t1",false);
  if(window.subCarrera) subCarrera(e.state&&e.state.sub||null,false);
});
try{ history.replaceState({tab:"t1"},"") }catch(e){}

["fT","fG","fV"].forEach(id=>$(id).onchange=lista);
["hT","hG","hD"].forEach(id=>$(id).onchange=ruedas);
$("hR").onclick=()=>{hT.value="";hG.value="";hD.value="9999";ruedas()};
$("rst").onclick=()=>{fT.value="";fG.value="";fV.value="fut";lista()};

const cerrarEdicion=()=>{lista();vencidasUI()};
document.addEventListener("click",async e=>{
  const b=e.target.closest("button"); if(!b) return;
  if(b.dataset.ir){
    if(b.dataset.ir==="t2"&&td().some(i=>!i.hecho&&dd(i.f)<0)){fV.value="pas";lista()}
    irA(b.dataset.ir,true); return}
  if(b.dataset.hecha!==undefined){const id=b.dataset.hecha;
    hechas.includes(id)?hechas=hechas.filter(x=>x!==id):hechas.push(id);
    await guardar(); pintar(); return}
  if(b.dataset.edit!==undefined){
    editando=b.dataset.edit; cerrarEdicion();
    b.closest("section")?.querySelector(".ed input")?.focus(); return}
  if(b.dataset.repro!==undefined){
    editando=b.dataset.repro; cerrarEdicion();
    b.closest("section")?.querySelector('.ed input[name=f]')?.focus(); return}
  if(b.dataset.cancel!==undefined){editando=null; cerrarEdicion(); return}
  if(b.dataset.del!==undefined){const id=b.dataset.del;
    const it=td().find(x=>x.id===id)||{n:"esta actividad"};
    if(!await pregunta(`¿Quitar "${it.n}"?\n\nPuedes recuperarla después desde Ajustes.`,"Quitar"))return;
    if(id.startsWith("s")) ocultas.push(id); else extra=extra.filter(i=>i.id!==id);
    hechas=hechas.filter(x=>x!==id); delete editadas[id];
    await guardar(); pintar(); return}
  if(b.dataset.rec!==undefined){
    ocultas=ocultas.filter(x=>x!==b.dataset.rec);
    await guardar(); pintar(); return}
  if(b.dataset.desarch!==undefined){
    archivados=archivados.filter(g=>g!==b.dataset.desarch);
    await guardar(); pintar(); return}
  if(b.dataset.arch!==undefined){
    if(!await pregunta(`¿Archivar "${b.dataset.arch}"?\n\nSe esconde de todas las vistas. Lo recuperas cuando quieras.`,"Archivar"))return;
    archivados.push(b.dataset.arch); await guardar(); pintar(); return}
});

document.addEventListener("submit",async e=>{
  const f=e.target; if(!f.classList.contains("ed")) return;
  e.preventDefault();
  const d=Object.fromEntries(new FormData(f));
  editadas[f.dataset.id]={n:d.n.trim(),f:d.f,t:d.t,g:d.g.trim(),d:d.d.trim()};
  editando=null; await guardar(); pintar();
});

$("man").onsubmit=async e=>{e.preventDefault();
  const g=i=>$(i).value.trim();
  extra.push({id:"u"+Date.now(),n:g("mn"),f:g("mf"),t:g("mt"),g:g("mg"),d:g("md")});
  await guardar(); e.target.reset(); pintar(); irA("t2",true)};

/* ───────── Lectura automática ───────── */
$("bImg").onclick=()=>$("img").click();
$("img").onchange=e=>{const f=e.target.files[0]; if(!f)return;
  const r=new FileReader();
  r.onload=()=>{foto={tipo:f.type,b64:r.result.split(",")[1]};
    $("est").textContent="Foto lista: "+f.name};
  r.readAsDataURL(f)};

$("bLeer").onclick=async()=>{
  const txt=$("txt").value.trim(), est=$("est"), bt=$("bLeer");
  if(!txt&&!foto){est.textContent="Pega texto o sube una foto primero.";return}
  bt.disabled=true; est.textContent="Leyendo…";
  const guia=`Hoy es ${new Date().toISOString().slice(0,10)}. Extrae SOLO las actividades con fecha que requieran accion o presencia (pruebas, entregas, practicas, seminarios, tramites, eventos).
Responde UNICAMENTE un array JSON, sin markdown ni explicacion. Cada objeto:
{"n":"nombre corto","f":"AAAA-MM-DD","t":"TIPO","g":"grupo","d":"nota breve o vacio"}
TIPO preferentemente uno de estos: ${Object.keys(TIPOS).join(" ")}
Si ninguno describe bien la actividad, inventa un TIPO nuevo: UNA sola palabra en MAYUSCULAS, sin tildes ni espacios (ej: REUNION, TALLER, VISITA). No fuerces una actividad dentro de un tipo que no le corresponde.
"g" es la materia, nucleo o proyecto al que pertenece. Si no se deduce, usa "Sin grupo".
Si el ano no aparece, asume el ano en curso o el siguiente si la fecha ya paso.`;
  const cont=[]; if(foto) cont.push({type:"image",source:{type:"base64",media_type:foto.tipo,data:foto.b64}});
  cont.push({type:"text",text:guia+(txt?"\n\nTEXTO:\n"+txt:"")});
  try{
    const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:1000,messages:[{role:"user",content:cont}]})});
    const j=await r.json();
    const s=j.content.filter(b=>b.type==="text").map(b=>b.text).join("").replace(/```json|```/g,"").trim();
    pend=JSON.parse(s.slice(s.indexOf("["),s.lastIndexOf("]")+1));
    est.textContent=pend.length?`Encontré ${pend.length}.`:"No encontré fechas.";
    verPrev();
  }catch(err){console.error(err);est.textContent="No se pudo leer. Esta función todavía necesita conexión con la IA; mientras tanto agrega a mano abajo."}
  bt.disabled=false;
};

const PAL=["#FF0080","#00FFFF","#C6FF33","#8338EC","#FF00FF","#06FFA5","#0034FF","#39FF14"];
function verPrev(){
  const c=$("prev");
  if(!pend.length){c.innerHTML="";return}
  const desc=[...new Set(pend.map(p=>p.t).filter(t=>!TIPOS[t]))];
  const bloqueNuevos = desc.length ? `<div class="nuevos">
      <p class="q">${desc.length===1?"Encontré un tipo que no tienes":"Encontré tipos que no tienes"}. ¿Los creo? Si los dejas sin marcar, esas actividades quedan como Trámite.</p>
      ${desc.map((t,i)=>`<label class="nt2"><input type="checkbox" checked data-nt="${t}">
        <input type="color" value="${PAL[i%PAL.length]}" data-ntc="${t}" aria-label="Color de ${E(t)}">
        <span>${E(t.charAt(0)+t.slice(1).toLowerCase())}</span></label>`).join("")}
    </div>` : "";
  c.innerHTML=`<div class="card prev"><h4>Revisa antes de agregar</h4>${pend.map((p,i)=>
    `<label class="pf"><input type="checkbox" checked data-i="${i}">
     <span><span class="t">${E(p.n)}</span><br><span class="s">${E(p.g)} · ${TIPOS[p.t]?E(TIPOS[p.t].e):E(p.t.charAt(0)+p.t.slice(1).toLowerCase())} · ${fx(p.f)}</span></span></label>`).join("")}
    ${bloqueNuevos}
    <div class="botones"><button class="btn pri" id="bAdd">Agregar seleccionadas</button>
    <button class="btn sec" id="bNo">Descartar</button></div></div>`;
  $("bNo").onclick=()=>{pend=[];c.innerHTML="";$("est").textContent=""};
  $("bAdd").onclick=async()=>{
    let creados=0;
    c.querySelectorAll("[data-nt]").forEach(cb=>{
      const k=cb.dataset.nt; if(!cb.checked)return;
      TIPOS[k]={e:k.charAt(0)+k.slice(1).toLowerCase(),c:c.querySelector(`[data-ntc="${k}"]`).value};
      creados++;});
    const sel=[...c.querySelectorAll("input[data-i]:checked")].map(x=>pend[+x.dataset.i]);
    sel.forEach((p,k)=>extra.push({id:"u"+Date.now()+k,n:p.n,f:p.f,
      t:TIPOS[p.t]?p.t:"ADMIN",g:p.g||"Sin grupo",d:p.d||""}));
    await guardar(); pend=[]; c.innerHTML="";
    $("txt").value=""; foto=null; $("mt").innerHTML=opcionesTipo();
    $("est").textContent=`Agregadas ${sel.length}.`+(creados?` Tipos nuevos: ${creados}.`:"");
    pintar(); irA("t2",true)};
}

/* ───────── Ajustes ───────── */
function tiposUI(){
  const cnt={}; td().forEach(i=>cnt[i.t]=(cnt[i.t]||0)+1);
  $("tlista").innerHTML=Object.entries(TIPOS)
   .sort((a,b)=>a[1].e.localeCompare(b[1].e)).map(([k,v])=>
    `<div class="tf"><input type="color" value="${v.c}" data-k="${k}" aria-label="Color de ${E(v.e)}">
     <span class="tn">${E(v.e)}</span><span class="tc">${cnt[k]||0}</span></div>`).join("");
}
$("tlista").addEventListener("input",async e=>{
  if(e.target.type!=="color")return;
  TIPOS[e.target.dataset.k].c=e.target.value; await guardar(); inicio(); vencidasUI(); ruedas(); lista();
});
$("nt").onsubmit=async e=>{e.preventDefault();
  const n=$("ntn").value.trim(); if(!n)return;
  const k=n.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Z0-9]/g,"_");
  TIPOS[k]={e:n,c:$("ntc").value};
  await guardar(); e.target.reset(); $("mt").innerHTML=opcionesTipo(); tiposUI(); selects();
};
$("rstC").onclick=async()=>{
  Object.keys(BASE).forEach(k=>{if(TIPOS[k]){TIPOS[k].c=BASE[k].c;TIPOS[k].c2=BASE[k].c2}});
  await guardar(); pintar();
};

function papeleraUI(){
  const q=SEM.filter(i=>ocultas.includes(i.id))
   .map(i=>({...i,...(editadas[i.id]||{})})).sort((a,b)=>a.f<b.f?-1:1);
  $("plista").innerHTML = q.length
   ? q.map(i=>`<div class="gf"><span class="gn">${E(i.n)}</span>
       <span class="gc">${E(i.g)} · ${fx(i.f)}</span>
       <button class="btn sec chico" data-rec="${i.id}">Recuperar</button></div>`).join("")
   : '<p class="ayuda" style="margin:0">Nada borrado. Lo que quites de las originales aparece acá.</p>';
}

function gruposUI(){
  const cnt={}; [...SEM,...extra].filter(i=>!ocultas.includes(i.id))
    .map(i=>({...i,...(editadas[i.id]||{})})).forEach(i=>cnt[i.g]=(cnt[i.g]||0)+1);
  const act=Object.keys(cnt).filter(g=>!archivados.includes(g)).sort();
  const arc=archivados.slice().sort();
  $("glista").innerHTML=act.map(g=>`<div class="gf"><span class="gn">${E(g)}<span class="gc" style="display:block;font-weight:500">${cnt[g]} actividades</span></span>
      ${window.selectorMateria?selectorMateria(g):""}
      <button class="btn sec chico" data-arch="${E(g)}">Archivar</button></div>`).join("")
   +(arc.length?`<p class="sub">Archivados</p>`+arc.map(g=>`<div class="gf arch"><span class="gn">${E(g)}</span>
      <span class="gc">${cnt[g]||0}</span>
      <button class="btn sec chico" data-desarch="${E(g)}">Recuperar</button></div>`).join(""):"");
}

function bajar(nombre,tipo,txt){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([txt],{type:tipo})); a.download=nombre; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$("bIcs").onclick=()=>{
  const esc=s=>String(s).replace(/[\\;,]/g,m=>"\\"+m).replace(/\n/g,"\\n");
  const ev=td().filter(i=>!i.hecho&&dd(i.f)>=0).map(i=>[
    "BEGIN:VEVENT",`UID:${i.id}@cuanto-falta`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,"").slice(0,15)}Z`,
    `DTSTART;VALUE=DATE:${ymd(i.f)}`,`DTEND;VALUE=DATE:${sigDia(i.f)}`,
    `SUMMARY:${esc(i.n+" · "+i.g)}`,`DESCRIPTION:${esc(inf(i.t).e+(i.d?" — "+i.d:""))}`,
    "BEGIN:VALARM","TRIGGER:-P2D","ACTION:DISPLAY",`DESCRIPTION:${esc(i.n)}`,"END:VALARM","END:VEVENT"].join("\r\n"));
  bajar("cuanto-falta.ics","text/calendar",["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Cuanto falta//ES",...ev,"END:VCALENDAR"].join("\r\n"));
};
$("bExp").onclick=()=>{
  bajar("cuanto-falta-"+new Date().toISOString().slice(0,10)+".json","application/json",JSON.stringify(estado(),null,1));
  $("estR").textContent="Copia bajada.";
  setTimeout(()=>$("estR").textContent="",2600)};
$("bImp").onclick=()=>$("fImp").click();
$("fImp").onchange=async e=>{
  const f=e.target.files[0]; if(!f)return;
  const est=$("estR");
  try{
    const d=JSON.parse(await f.text());
    if(!await pregunta("¿Restaurar esta copia?\n\nReemplaza lo que tengas ahora en este dispositivo.","Restaurar")){e.target.value="";return}
    aplicar(d); await guardar(); $("mt").innerHTML=opcionesTipo();
    pintar(); est.textContent="Restaurada.";
  }catch(err){est.textContent="Ese archivo no sirve."}
  e.target.value="";
  setTimeout(()=>est.textContent="",3200)};

/* ───────── Guardado ───────── */
const CLAVE="cuanto-falta-v1";
let CARRERA=null; // lo llena carrera.js
function estado(){return{extra,ocultas,hechas,archivados,editadas,migs,tipos:TIPOS,carrera:CARRERA}}
async function guardar(){
  const txt=JSON.stringify(estado());
  let ok=false;
  try{localStorage.setItem(CLAVE,txt);ok=true}catch(e){}
  try{if(window.storage){await window.storage.set(CLAVE,txt);ok=true}}catch(e){}
  window.avisosSync?.();
  return ok}
function aplicar(d){
  if(!d)return;
  // lo que la copia no trae se conserva (así se puede importar solo el historial de la carrera)
  extra=d.extra??extra;ocultas=d.ocultas??ocultas;hechas=d.hechas??hechas;
  archivados=d.archivados??archivados;editadas=d.editadas??editadas;migs=d.migs??migs;
  if(d.tipos){
    // los colores originales eran para fondo claro: si siguen sin tocar, pasan a la paleta nueva
    const VIEJOS={PROVA:"#8B1E3F",TESTE:"#C1666B",PRATICA:"#4C9A66",RELATORIO:"#1E6E8C",ENTREGA:"#D08C1C",AVANCE:"#7FB069",
      PRESENTACION:"#5B4E9E",SEMINARIO:"#A44A9E",EVENTO:"#0E9594",ADMIN:"#7A8B99",RECUPERACION:"#C25E00"};
    const PRUEBA={PROVA:"#FF5C7A",TESTE:"#FF8FA3",PRATICA:"#6EE7B7",RELATORIO:"#5CC8FF",ENTREGA:"#FFB547",AVANCE:"#B8F36B",
      PRESENTACION:"#8EA8FF",SEMINARIO:"#E08BFF",EVENTO:"#3EE6D5",ADMIN:"#A3A9C2",RECUPERACION:"#FF7A45"};
    Object.entries(d.tipos).forEach(([k,v])=>{const c=v.c?.toUpperCase();
      if(BASE[k]&&(c===VIEJOS[k]||c===PRUEBA[k])){v.c=BASE[k].c;v.c2=BASE[k].c2}});
    TIPOS={...TIPOS,...d.tipos}}
  if(d.carrera)CARRERA=d.carrera}
async function cargar(){
  try{const t=localStorage.getItem(CLAVE); if(t){aplicar(JSON.parse(t));return}}catch(e){}
  try{if(window.storage){const r=await window.storage.get(CLAVE); if(r&&r.value)aplicar(JSON.parse(r.value))}}catch(e){}}

window.addEventListener("DOMContentLoaded",async()=>{
  await cargar();
  // 14/12/2026: cierre del semestre. Todo lo del semestre queda hecho salvo la avaliação adicional de GAAL (s14).
  if(!migs.includes("cierre-2026-2")){
    SEM.forEach(i=>{ if(i.id!=="s14" && !hechas.includes(i.id)) hechas.push(i.id) });
    migs.push("cierre-2026-2"); await guardar();
  }
  if(window.iniciarCarrera) iniciarCarrera();
  $("mt").innerHTML=opcionesTipo();
  pintar();
  window.avisosSync?.();
});
