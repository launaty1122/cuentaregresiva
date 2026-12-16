/* ═════════ Carrera: matriz, prerrequisitos, CRA y avance ═════════
   Reglas (Resolución CEPE 473/2018 y 98/2026, UFLA):
   · CRA = Σ(nota × carga semanal) / Σ(carga semanal), con todas las cursadas que tienen nota.
     La carga semanal de una materia es igual a sus créditos.
   · Aprobada: nota ≥ 60.
   · Prerrequisito fuerte: tener la otra aprobada.
   · Prerrequisito mínimo: haberla cursado con nota ≥ 50 (sin reprobar por faltas).
   · Correquisito: cursarla junto, salvo que ya esté aprobada.
   · % mínimo: porcentaje del curso ya cumplido (acá se estima por créditos). */

const MAT = window.MATRIZ.materias;
const POR_COD = Object.fromEntries(MAT.map(m=>[m.cod,m]));
const OBLIG = MAT.filter(m=>m.tipo==="obligatoria");
const TOT_OB = OBLIG.reduce((s,m)=>s+m.creditos,0);
const TOT_EL = 24; // 340 h de electivas = 24 créditos
const NOMBRE_EST = {A:"Aprobada",R:"Reprobada",C:"Cursando",X:"Cancelada"};
let filtroMapa = "todas";

function iniciarCarrera(){
  if(!CARRERA) CARRERA={hist:JSON.parse(JSON.stringify(window.HISTORIAL_INICIAL||[])),proy:false};
}
const hist = () => CARRERA.hist;
const intentos = cod => hist().filter(h=>h.cod===cod && h.est!=="X");
const cursando = cod => intentos(cod).some(h=>h.est==="C");
const aprobada = (cod,proy=CARRERA.proy) => intentos(cod).some(h=>h.est==="A" || (proy && h.est==="C"));
const minimoOk = (cod,proy=CARRERA.proy) => aprobada(cod,proy) ||
  intentos(cod).some(h=>(h.est==="R"||h.est==="A") && h.nota>=50);
let POR_OTRA=null;
const otra = cod => { if(!window.OTRAS) return null;
  POR_OTRA ||= Object.fromEntries(window.OTRAS.map(m=>[m.cod,{...m,tipo:"otra",pct_min:null}]));
  return POR_OTRA[cod] };
const materia = cod => POR_COD[cod] || otra(cod);
const nombre = cod => materia(cod)?.nombre || cod;

function creditos(proy=CARRERA.proy){
  let ob=0, el=0;
  MAT.forEach(m=>{ if(aprobada(m.cod,proy)) m.tipo==="obligatoria" ? ob+=m.creditos : el+=m.creditos });
  return {ob, el, pct: (ob+Math.min(el,TOT_EL))/(TOT_OB+TOT_EL)*100};
}

// promedio ponderado por créditos: sirve para el CRA (todo el historial) y para el CR de un periodo
function promedio(lista,incluirCursando){
  let s=0, w=0;
  lista.forEach(h=>{
    const m=POR_COD[h.cod]; if(!m||!m.creditos||typeof h.nota!=="number") return;
    if(h.est==="A"||h.est==="R"||(incluirCursando&&h.est==="C")){ s+=h.nota*m.creditos; w+=m.creditos }
  });
  return w ? s/w : null;
}
const cra = incluirCursando => promedio(hist(),incluirCursando);

function requisitos(m,proy=CARRERA.proy,profundo=true){
  const pct=creditos(proy).pct, r=[];
  m.fuerte.forEach(c=>r.push({tipo:"Fuerte",cod:c,ok:aprobada(c,proy)?"ok":"no"}));
  m.minimo.forEach(c=>r.push({tipo:"Mínimo",cod:c,ok:minimoOk(c,proy)?"ok":"no"}));
  // el correquisito vale si ya está aprobado, si lo estás cursando, o si también lo puedes cursar ahora
  m.correq.forEach(c=>{
    const cm=materia(c);
    const ok = aprobada(c,proy) || (!proy && cursando(c)) ? "ok"
      : profundo && cm && requisitos(cm,proy,false).every(x=>x.ok!=="no") ? "medio" : "no";
    r.push({tipo:"Junto con",cod:c,ok});
  });
  if(m.pct_min) r.push({tipo:"Avance",cod:null,txt:`${m.pct_min}% del curso (tienes ~${Math.floor(pct)}%)`,ok:pct>=m.pct_min?"ok":"no"});
  return r;
}
const puedeCursar = (m,proy=CARRERA.proy) => !aprobada(m.cod,proy) && requisitos(m,proy).every(r=>r.ok!=="no");

function estadoDe(m){
  if(aprobada(m.cod,false)) return "aprobada";
  if(cursando(m.cod)) return "cursando";
  if(puedeCursar(m,false)) return intentos(m.cod).some(h=>h.nota>=50) ? "cursada" : "disponible";
  return intentos(m.cod).some(h=>h.nota>=50) ? "cursada" : "bloqueada";
}
const ICONO_EST = {aprobada:"check",cursando:"half",cursada:"ring",disponible:"ring",bloqueada:"lock"};

// cuántas materias dependen (directa o indirectamente) de cada una
const HIJOS = {};
MAT.forEach(m=>[...m.fuerte,...m.minimo,...m.correq].forEach(c=>(HIJOS[c]=HIJOS[c]||new Set()).add(m.cod)));
function descendientes(cod,vistos=new Set()){
  (HIJOS[cod]||[]).forEach(h=>{ if(!vistos.has(h)){ vistos.add(h); descendientes(h,vistos) } });
  return vistos;
}

/* ───────── Interfaz ───────── */
const notaColor = n => n>=60 ? "var(--menta)" : n>=50 ? "var(--limon)" : "var(--rosa)";
const fmt = n => n==null ? "—" : n.toFixed(1).replace(".",",");
const fmtN = n => String(Math.round(n*10)/10).replace(".",",");

function chip(m){
  const e=estadoDe(m);
  return `<button class="chip ${e}" data-mat="${m.cod}" data-est="${e}" title="${E(m.cod)}">${ico(ICONO_EST[e])}<span>${E(m.nombre)}</span></button>`;
}

function carreraUI(){
  const c=creditos(false), cp=creditos(true), craHoy=cra(false), craProy=cra(true);
  $("carreraSub").textContent=`Ingeniería de Control y Automatización · Matriz ${window.MATRIZ.matriz}`;
  $("resumen").innerHTML=`
    <article class="card neon cra" style="--c:#8338EC;--c2:#0034FF"><span class="etq">Tu CRA</span>
      <span class="num">${fmt(craHoy)}</span>
      <p>Con las notas de este semestre va a quedar en <b style="color:#fff">${fmt(craProy)}</b>.${craHoy!=null&&craHoy<60?" Menos de 60 cuenta como rendimiento insuficiente.":""}</p></article>
    <article class="card barras">
      ${barra("Curso",c.pct,100,"%","#FF00FF","#8338EC")}
      ${barra("Obligatorias",c.ob,TOT_OB,"cr","#06FFA5","#39FF14")}
      ${barra("Electivas",c.el,TOT_EL,"cr","#00FFFF","#0034FF")}
      ${barra("Extensión",horasDe("ext").tengo,REQ_H.ext,"h","#C6FF33","#06FFA5")}
    </article>`;

  const curso=hist().filter(h=>h.est==="C");
  const semAbierto=semestreAbierto();
  $("bCerrar").hidden=!semAbierto; $("bCerrar").textContent=`Cerrar ${semAbierto}`;
  $("enCurso").innerHTML = curso.length ? curso.map(h=>{
    const ac=acumulado(h.cod), nota=h.nota??(ac.repartido?ac.obtenido:null);
    const falta=nota==null?null:60-nota;
    const meta = falta==null ? "sin notas todavía" : falta>0 ? `te faltan ${fmtN(falta)} para 60` : "ya pasa de 60";
    const txt = h.rec ? `Recuperación pendiente · ${meta}` : h.pendiente ? `Faltan notas por subir · ${meta}`
      : h.nota==null&&ac.repartido ? `Llevas ${fmtN(ac.obtenido)} de ${fmtN(ac.repartido)} repartidos` : falta==null ? "Sin notas todavía" : falta>0 ? `Te faltan ${fmtN(falta)} para 60` : "Va aprobando";
    const fa=h.faltas||0, lim=limiteFaltas(h.cod);
    return `<button class="fila-m" data-mat="${h.cod}" style="--c:${nota==null?"var(--suave)":notaColor(nota)}">
      <span class="n"><b>${E(nombre(h.cod))}</b><small>${E(txt)}${fa?` · <span style="color:${fa>lim*.75?"var(--rosa)":"inherit"}">${fa} de ${lim} faltas</span>`:""}</small></span>
      <span class="tag num">${nota==null?"—":fmtN(nota)}</span></button>`}).join("")
    : '<p class="nada">No tienes materias marcadas como cursando.</p>';

  const proy=CARRERA.proy;
  $("proyNo").setAttribute("aria-pressed",!proy); $("proySi").setAttribute("aria-pressed",proy);
  $("proyTxt").textContent = proy
    ? "Suponiendo que apruebas todo lo que estás cursando. Sirve para planear la matrícula del próximo semestre."
    : "Con lo que ya tienes aprobado hoy. Las que estás cursando no aparecen.";
  const disp=OBLIG.filter(m=>puedeCursar(m,proy) && !(!proy && cursando(m.cod)))
    .sort((a,b)=>a.modulo-b.modulo);
  const elec=MAT.filter(m=>m.tipo==="electiva"&&puedeCursar(m,proy)).length;
  $("disponibles").innerHTML = disp.map(m=>{
    const junto=requisitos(m,proy).filter(r=>r.ok==="medio").map(r=>nombre(r.cod));
    const atras=m.modulo<=Math.max(1,...hist().filter(h=>h.est!=="X").map(h=>POR_COD[h.cod]?.modulo||1));
    return `<button class="fila-m" data-mat="${m.cod}" style="--c:${atras?"var(--limon)":"var(--suave)"}">
      <span class="n"><b>${E(m.nombre)}</b><small>${m.creditos} créditos${junto.length?" · junto con "+E(junto.join(", ")):""}</small></span>
      <span class="tag">Módulo ${m.modulo}</span></button>`}).join("")
    + `<button class="btn fant" data-sub="electivas" style="margin-top:4px">Y ${elec} electivas disponibles ${ico("chev",'style="width:16px;height:16px"')}</button>`;

  const llaves=OBLIG.filter(m=>!aprobada(m.cod,false))
    .map(m=>({m,n:descendientes(m.cod).size})).filter(x=>x.n>0)
    .sort((a,b)=>b.n-a.n||a.m.modulo-b.m.modulo).slice(0,5);
  $("llaves").innerHTML=llaves.map(({m,n})=>`<button class="fila-m" data-mat="${m.cod}" style="--c:var(--magenta)">
    <span class="n"><b>${E(m.nombre)}</b><small>${estadoDe(m)==="bloqueada"?"Bloqueada todavía":estadoDe(m)==="cursando"?"La estás cursando":"Ya la puedes cursar"}</small></span>
    <span class="tag">${n} materias detrás</span></button>`).join("");

  let mapa="";
  for(let k=1;k<=10;k++){
    const ms=OBLIG.filter(m=>m.modulo===k); if(!ms.length) continue;
    const ok=ms.filter(m=>aprobada(m.cod,false)).length;
    // abiertos de entrada: los módulos donde hay algo que hacer (cursando, disponible o por recuperar)
    const activo=ms.some(m=>["cursando","disponible","cursada"].includes(estadoDe(m)));
    mapa+=`<details class="modulo mod"${activo?" open":""}><summary><h3>${k}º módulo</h3><span class="etq">${ok}/${ms.length}</span></summary>
      <div class="chips">${ms.map(chip).join("")}</div></details>`;
  }
  $("mapa").innerHTML=mapa; aplicarFiltroMapa();

  $("electivas").innerHTML=["A","B","C","D"].map(g=>{
    const ms=MAT.filter(m=>m.tipo==="electiva"&&m.subgrupo===g);
    const ap=ms.filter(m=>aprobada(m.cod,false)).reduce((s,m)=>s+m.creditos,0);
    const tema={A:"Control y automatización",B:"Computación",C:"Mecánica y materiales",D:"Gestión, idiomas y humanas"}[g];
    return `<details class="modulo"><summary>Subgrupo ${g} · ${tema} <span class="etq" style="display:inline">· ${ap} cr</span></summary>
      <div class="chips" style="margin-top:8px">${ms.map(chip).join("")}</div></details>`}).join("");
  periodosUI(); horasUI(); arbolUI(); otrasUI(); atajosUI();
  if(window.miniCarrera) miniCarrera();
}

/* ───────── Panel y subsecciones ─────────
   El panel muestra lo general; cada tarjeta de "Explorar" abre una subsección dentro de la misma pestaña.
   El botón atrás del celular vuelve al panel. */
const SUBS = ["matricular","llaves","mapa","arbol","electivas","horas","periodos","guia"];
function subCarrera(id,empujar=true){
  $("carreraInicio").hidden=!!id;
  SUBS.forEach(k=>$("sv-"+k).hidden=k!==id);
  if(id!=="arbol"&&cadenaEl){ cadenaEl=null; arbolUI() }
  if(id) window.scrollTo(0,0);
  if(empujar&&id){ try{ history.pushState({tab:"t5",sub:id},"") }catch(e){} }
}
window.subCarrera=subCarrera;
function atajosUI(){
  const c=creditos(false), disp=OBLIG.filter(m=>puedeCursar(m,CARRERA.proy)&&!(!CARRERA.proy&&cursando(m.cod))).length;
  const llave=OBLIG.filter(m=>!aprobada(m.cod,false)).map(m=>({m,n:descendientes(m.cod).size})).sort((a,b)=>b.n-a.n)[0];
  const ap=OBLIG.filter(m=>aprobada(m.cod,false)).length, cerrados=semestres().filter(s=>!hist().some(h=>h.sem===s&&h.est==="C")).length;
  const T=[
    ["matricular","lista","Puedes matricular",`${disp} obligatoria${disp===1?"":"s"} disponible${disp===1?"":"s"}`,"#FF00FF","#8338EC"],
    ["llaves","llave","Materias llave",llave?`${llave.m.nombre} abre ${llave.n}`:"Nada pendiente","#C6FF33","#06FFA5"],
    ["mapa","mapa","Mapa de la matriz",`${ap} de ${OBLIG.length} aprobadas`,"#06FFA5","#0034FF"],
    ["arbol","arbol","Árbol de requisitos","Qué abre cada materia","#00FFFF","#8338EC"],
    ["electivas","capas","Electivas",`${c.el} de ${TOT_EL} cr · y de otras carreras`,"#FF0080","#8338EC"],
    ["horas","estrella","Extensión",`${horasDe("ext").tengo} de ${REQ_H.ext} h · y complementarias`,"#C6FF33","#06FFA5"],
    // de uso ocasional: van al final, a lo ancho y más bajas
    ["periodos","reloj","Periodos",cerrados?`${cerrados} semestre${cerrados===1?"":"s"} cerrado${cerrados===1?"":"s"}`:"Ninguno cerrado aún","#0034FF","#00FFFF","ancho"],
    ["guia","libro","Requisitos y opciones","Requisitos, Turma-E, suficiencia, homologar…","#8338EC","#FF0080","ancho"]];
  $("atajos").innerHTML=T.map(([id,ic,t,d,c1,c2,cl=""])=>`<button class="card atajo ${cl}" data-sub="${id}" style="--c:${c1};--c2:${c2}">
    <span class="ic-vidrio">${ico(ic)}</span><span class="txt"><span class="t">${t}</span><span class="d">${E(d)}</span></span><span class="flecha">${ico("chev")}</span></button>`).join("");
  document.querySelectorAll("[data-volver]").forEach(b=>b.innerHTML=ico("atras"));
}
function textoModulos(){
  const ds=[...document.querySelectorAll("#mapa .mod:not([hidden])")];
  $("bModulos").textContent = ds.length&&ds.every(d=>d.open) ? "Cerrar todos" : "Abrir todos";
}

/* ───────── Extensión y complementarias ─────────
   La matriz pide horas de extensión y de actividades complementarias aparte de las materias.
   Cuentan las que tienen certificado o ya validó el colegiado; las que esperan certificado se muestran aparte. */
const REQ_H = {ext:window.MATRIZ.cargas_horarias.extension, comp:window.MATRIZ.cargas_horarias.complementarias};
const TIPO_H = {ext:"Extensión", comp:"Complementaria"};
const EST_H = {falta:["Esperando certificado","var(--limon)"], cert:["Con certificado","var(--cian)"], valida:["Validada por el curso","var(--menta)"]};
const horas = () => CARRERA.horas ||= [];
function horasDe(t){
  const ls=horas().filter(a=>a.tipo===t), suma=f=>ls.filter(f).reduce((s,a)=>s+(+a.h||0),0);
  return {tengo:suma(a=>a.est!=="falta"), validas:suma(a=>a.est==="valida"), esperan:suma(a=>a.est==="falta")};
}
function horasUI(){
  $("horasRes").innerHTML=["ext","comp"].map(t=>{const d=horasDe(t);
    return `<div>${barra(t==="ext"?"Extensión":"Complementarias",d.tengo,REQ_H[t],"h",...(t==="ext"?["#C6FF33","#06FFA5"]:["#FF00FF","#8338EC"]))}
      <p class="ayuda" style="margin:6px 0 0;font-size:13px">${d.tengo?`${d.validas} h ya validadas`:"Sin horas con certificado todavía"}${d.esperan?` · ${d.esperan} h esperando certificado`:""}</p></div>`}).join("");
  $("bHora").innerHTML=`${ico("mas",'style="width:16px;height:16px"')} Agregar`;
  const ls=[...horas()].sort((a,b)=>(b.fecha||"").localeCompare(a.fecha||""));
  $("horasLista").innerHTML = ls.length ? ls.map(a=>{const [et,col]=EST_H[a.est]||EST_H.falta;
    return `<button class="fila-m" data-hora="${a.id}" style="--c:${col}">
      <span class="n"><b>${E(a.nombre)}</b><small>${TIPO_H[a.tipo]} · <span style="color:${col}">${et}</span>${a.fecha?` · ${E(mesTxt(a.fecha))}`:""}</small></span>
      <span class="tag num">${fmtN(+a.h||0)}<small style="font:600 13px var(--sans);margin-left:2px">h</small></span></button>`}).join("")
    : '<p class="nada">Todavía no anotaste actividades. Agrega proyectos, eventos o cursos con sus horas.</p>';
}
const mesTxt = f => { const [y,m]=f.split("-"); return m?`${["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"][+m-1]} ${y}`:f };
function abrirHora(id){
  const a=horas().find(x=>x.id===id) || {id:null,nombre:"",tipo:"ext",h:"",est:"falta",fecha:""};
  $("hojaC").innerHTML=`
    <button class="ic" style="position:absolute;top:10px;right:10px" onclick="this.closest('dialog').close()" aria-label="Cerrar">${ico("x")}</button>
    <h3 style="padding-right:36px">${a.id?"Editar actividad":"Nueva actividad"}</h3>
    <form class="man" id="fHora" data-id="${a.id||""}" style="max-width:none">
      <div><label for="hNom">Qué hiciste</label><input id="hNom" required value="${E(a.nombre)}" placeholder="Proyecto, evento, curso, monitoría…"></div>
      <div><label>Cuenta como</label><div class="seg" id="hTipo" style="margin:0">${Object.entries(TIPO_H).map(([k,t])=>`<button type="button" data-t="${k}" aria-pressed="${a.tipo===k}">${t}</button>`).join("")}</div></div>
      <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:12px">
        <div><label for="hH">Horas</label><input id="hH" type="number" inputmode="decimal" min="0" step="0.5" required value="${a.h}"></div>
        <div><label for="hF">Cuándo</label><input id="hF" type="month" value="${a.fecha||""}"></div></div>
      <div><label for="hEst">Certificado</label><select id="hEst">${Object.entries(EST_H).map(([k,[t]])=>`<option value="${k}"${a.est===k?" selected":""}>${t}</option>`).join("")}</select></div>
      <div class="botones" style="margin-top:4px"><button class="btn pri" type="submit">Guardar</button>${a.id?'<button class="btn sec" type="button" id="bBorrarHora">Borrar</button>':""}</div>
    </form>`;
  const d=$("hoja"); d.dataset.cod=""; if(!d.open) d.showModal();
}
$("hoja").addEventListener("submit",async e=>{
  if(e.target.id!=="fHora") return; e.preventDefault();
  const f=e.target, id=f.dataset.id, a=id?horas().find(x=>x.id===id):{id:"h"+Date.now().toString(36)};
  Object.assign(a,{nombre:$("hNom").value.trim(), tipo:f.querySelector('#hTipo [aria-pressed="true"]').dataset.t,
    h:Math.max(0,parseFloat($("hH").value)||0), fecha:$("hF").value, est:$("hEst").value});
  if(!id) horas().push(a);
  await guardar(); carreraUI(); $("hoja").close();
});

/* ───────── Faltas ─────────
   En la UFLA reprobás por faltas con menos de 75% de asistencia. Las faltas se cuentan por hora-aula,
   como en el SIG: una clase de 2 horas son 2 faltas. Cada crédito son 17 horas-aula. */
const limiteFaltas = cod => Math.floor((materia(cod)?.creditos||4)*17*.25);

/* ───────── Notas por evaluación ─────────
   Las evaluaciones salen de la agenda: cada grupo de la agenda se enlaza con una materia de la matriz.
   El peso se toma del nombre ("P1 — 15%", "Prova 2 — 25 pts") y se puede corregir. */
const EVAL = ["PROVA","TESTE","RELATORIO","ENTREGA","PRESENTACION"];
const sinT = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function codDeGrupo(g){
  if(CARRERA.grupos&&g in CARRERA.grupos) return CARRERA.grupos[g];
  const tk=sinT(g).replace(/[^a-z0-9 ]/g," ").split(/\s+/).filter(Boolean);
  const sigla=m=>sinT(m.nombre).split(/\s+/).filter(w=>!["e","de","da","do","dos","das","para","aos"].includes(w)).map(w=>w[0]).join("");
  const enHist=new Set(hist().map(h=>h.cod)), ult=semestres().slice(-1)[0];
  const cand=MAT.filter(m=>{const w=sinT(m.nombre).split(/\s+/);
    return (tk.length===1&&sigla(m)===tk[0]) || tk.every(t=>w.some(x=>x.startsWith(t)))});
  const peso=m=>(hist().some(h=>h.cod===m.cod&&h.sem===ult)?0:enHist.has(m.cod)?1:2)*1000+m.nombre.length;
  return cand.sort((a,b)=>peso(a)-peso(b))[0]?.cod||null;
}
window.selectorMateria = g => {
  const sel=codDeGrupo(g), propias=[...new Set(hist().map(h=>h.cod))].filter(c=>POR_COD[c]);
  const op=c=>`<option value="${c}"${c===sel?" selected":""}>${E(nombre(c))}</option>`;
  return `<select data-grupo="${E(g)}" aria-label="Materia de ${E(g)}">
    <option value=""${sel?"":" selected"}>Sin materia</option>
    <optgroup label="Tus materias">${propias.map(op).join("")}</optgroup>
    <optgroup label="Toda la matriz">${MAT.filter(m=>!propias.includes(m.cod)).sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(m=>op(m.cod)).join("")}</optgroup></select>`;
};
const pesoDe = n => { if(/total/i.test(n)) return null; const m=n.match(/(\d+(?:[.,]\d+)?)\s*(%|pts?\b|puntos)/i); return m?parseFloat(m[1].replace(",",".")):null };
function evaluaciones(cod){
  return td().filter(i=>codDeGrupo(i.g)===cod && (EVAL.includes(i.t)||pesoDe(i.n)!=null) && !/^cierran/i.test(i.n))
    .sort((a,b)=>a.f.localeCompare(b.f))
    .map(i=>{const r=(CARRERA.notas||{})[i.id]||{}; return {...i, vale:r.v??pesoDe(i.n), saco:r.s??null}});
}
function acumulado(cod){
  let obtenido=0, repartido=0, total=0;
  evaluaciones(cod).forEach(v=>{ if(v.vale!=null) total+=v.vale; if(v.saco!=null){ obtenido+=v.saco; repartido+=v.vale??0 } });
  return {obtenido, repartido, total};
}
window.notaDe = i => { const r=(CARRERA?.notas||{})[i.id]; if(!r||r.s==null) return ""; const v=r.v??pesoDe(i.n); return v!=null?`${fmtN(r.s)} de ${fmtN(v)}`:`Nota ${fmtN(r.s)}` };

/* ───────── Periodos ───────── */
const semestres = () => [...new Set(hist().map(h=>h.sem))].filter(Boolean).sort();
// el semestre que todavía tiene materias cursando (el más antiguo, si quedó alguno sin cerrar)
const semestreAbierto = () => semestres().find(s=>hist().some(h=>h.sem===s&&h.est==="C"));
const ESTADO_INT = {A:"Aprobada",R:"Reprobada",C:"Cursando",X:"Cancelada"};
function periodosUI(){
  const acum=[];
  // el semestre que sigue abierto ya se ve en "Este semestre": acá solo van los cerrados
  const bloques=semestres().flatMap(s=>{
    const hs=hist().filter(h=>h.sem===s); acum.push(...hs);
    if(hs.some(h=>h.est==="C")) return [];
    const cr=promedio(hs), craAl=promedio(acum);
    return `<details class="modulo periodo"><summary>${s}<span class="etq">CR ${fmt(cr)} · CRA ${fmt(craAl)}</span></summary>
      <div class="lista-m">${hs.map(h=>`<button class="fila-m" data-mat="${h.cod}" style="--c:${h.est==="X"||h.nota==null?"var(--suave)":notaColor(h.nota)}">
        <span class="n"><b>${E(nombre(h.cod))}</b><small>${ESTADO_INT[h.est]}${h.rec?" · recuperación pendiente":""}</small></span>
        <span class="tag num">${h.est==="X"||h.nota==null?"—":h.nota}</span></button>`).join("")}</div></details>`;
  });
  $("periodos").innerHTML = bloques.length ? bloques.reverse().join("") : '<p class="nada">Cuando cierres tu primer semestre aparece acá.</p>';
}

/* ───────── Cerrar semestre ─────────
   Se usa una vez por semestre: abre la misma hoja inferior que el detalle de una materia. */
function abrirCierre(){
  const sem=semestreAbierto(); if(!sem) return;
  const filas=hist().map((h,i)=>({...h,i})).filter(h=>h.sem===sem&&h.est==="C")
    .map(h=>h.nota==null&&acumulado(h.cod).repartido?{...h,nota:acumulado(h.cod).obtenido}:h);
  const propuesto=h=>h.rec||h.pendiente||h.nota==null?"C":h.nota>=60?"A":"R";
  $("hojaC").innerHTML=`
    <button class="ic" style="position:absolute;top:10px;right:10px" onclick="this.closest('dialog').close()" aria-label="Cerrar">${ico("x")}</button>
    <h3 style="padding-right:36px">Cerrar ${sem}</h3>
    <p class="cod">Revisa la nota final de cada materia. Con 60 o más queda aprobada; con menos, reprobada. Lo que todavía no tiene nota final déjalo pendiente: sigue en "Este semestre" hasta que la cargues.</p>
    <div class="lista-m" style="margin-top:16px">${filas.map(h=>`<div class="tf" data-ci="${h.i}">
      <span class="tn">${E(nombre(h.cod))}${h.rec||h.pendiente?`<span class="tc" style="display:block;font-weight:500">${h.rec?"Recuperación pendiente":"Faltan notas"}</span>`:""}</span>
      <input data-cierre="nota" type="number" inputmode="decimal" min="0" max="100" value="${h.nota??""}" aria-label="Nota final" style="width:72px">
      <select data-cierre="est" aria-label="Resultado" style="flex:0 1 128px;min-width:0">${[["C","Pendiente"],["A","Aprobada"],["R","Reprobada"]].map(([k,t])=>`<option value="${k}"${k===propuesto(h)?" selected":""}>${t}</option>`).join("")}</select>
    </div>`).join("")}</div>
    <div class="botones" style="margin-top:16px"><button class="btn pri" id="bConfirmarCierre">Cerrar ${sem}</button></div>`;
  const d=$("hoja"); d.dataset.cod=""; if(!d.open) d.showModal();
}
async function confirmarCierre(){
  let ap=0, rep=0, pend=0;
  document.querySelectorAll("#hojaC [data-ci]").forEach(f=>{
    const h=hist()[+f.dataset.ci], v=parseFloat(f.querySelector('[data-cierre="nota"]').value), est=f.querySelector('[data-cierre="est"]').value;
    if(!isNaN(v)) h.nota=Math.max(0,Math.min(100,v));
    if(est==="C"){pend++;return}
    h.est=est; delete h.rec; delete h.pendiente; est==="A"?ap++:rep++;
  });
  await guardar(); carreraUI(); inicio();
  $("hojaC").innerHTML=`<h3>Listo</h3>
    <p class="cod" style="margin-top:8px">${ap} aprobada${ap===1?"":"s"}${rep?`, ${rep} reprobada${rep===1?"":"s"}`:""}${pend?` y ${pend} pendiente${pend===1?"":"s"}`:""}. En "Puedes matricular" ya ves lo que se abrió para el próximo semestre.</p>
    <div class="botones" style="margin-top:16px"><button class="btn sec" onclick="this.closest('dialog').close()">Ver mi carrera</button></div>`;
}
// al cambiar la nota, el resultado propuesto se ajusta (salvo que esté como pendiente)
document.addEventListener("input",e=>{
  if(e.target.dataset.cierre!=="nota") return;
  const sel=e.target.closest("[data-ci]").querySelector('[data-cierre="est"]'), v=parseFloat(e.target.value);
  if(sel.value!=="C"&&!isNaN(v)) sel.value=v>=60?"A":"R";
});

/* ───────── Árbol de requisitos ─────────
   Columnas = módulos. Las líneas salen del requisito y llegan a la materia.
   Tocar una materia ilumina sus antecesoras y las que dependen de ella. */
const PADRES = Object.fromEntries(MAT.map(m=>[m.cod,[
  ...m.fuerte.map(c=>[c,"fuerte"]),...m.minimo.map(c=>[c,"minimo"]),...m.correq.map(c=>[c,"correq"])]]));
function ancestros(cod,vistos=new Set()){
  (PADRES[cod]||[]).forEach(([c])=>{ if(!vistos.has(c)){ vistos.add(c); ancestros(c,vistos) } });
  return vistos;
}
let foco=null;
const AN=164, AL=52, GX=46, GY=10, PAD=8;
/* El árbol muestra las obligatorias. Al pedir la cadena de una electiva ("Ver en el árbol" en su hoja),
   se agregan a la derecha solo las electivas de esa línea, ordenadas por nivel: primero las que piden las otras. */
let cadenaEl=null;
function electivasDeCadena(){
  if(!cadenaEl) return [];
  const enCadena=new Set([cadenaEl,...ancestros(cadenaEl),...descendientes(cadenaEl)].filter(c=>POR_COD[c]&&POR_COD[c].tipo!=="obligatoria"));
  const nivel={}, niv=c=>nivel[c]??=1+Math.max(-1,...PADRES[c].filter(([p])=>enCadena.has(p)).map(([p])=>niv(p)));
  enCadena.forEach(niv);
  return [...enCadena].map(c=>({...POR_COD[c],col:"E"+nivel[c]}));
}
function arbolUI(){
  const els=electivasDeCadena(), todas=[...OBLIG,...els];
  const cols={}; OBLIG.forEach(m=>(cols[m.modulo]=cols[m.modulo]||[]).push(m));
  els.forEach(m=>(cols[m.col]=cols[m.col]||[]).push(m));
  const orden=Object.keys(cols).sort((a,b)=>(a[0]==="E")-(b[0]==="E") || (parseInt(a.replace("E",""))-parseInt(b.replace("E",""))));
  const pos={}; let alto=0;
  orden.forEach((k,ci)=>{
    // dentro de cada columna, primero las que tienen requisitos arriba, para que las líneas se crucen menos
    cols[k].sort((a,b)=>(PADRES[a.cod].length?0:1)-(PADRES[b.cod].length?0:1)).forEach((m,ri)=>{
      pos[m.cod]={x:PAD+ci*(AN+GX), y:PAD+28+ri*(AL+GY)}; alto=Math.max(alto,pos[m.cod].y+AL+PAD);
    });
  });
  const ncols=orden.length, ancho=PAD*2+ncols*AN+(ncols-1)*GX;
  let lineas="";
  todas.forEach(m=>PADRES[m.cod].forEach(([c,t])=>{
    const a=pos[c], b=pos[m.cod]; if(!a||!b) return;
    const x1=a.x+AN, y1=a.y+AL/2, x2=b.x, y2=b.y+AL/2, dx=Math.max(24,(x2-x1)/2);
    lineas+=`<path data-de="${c}" data-a="${m.cod}" class="ln ${t}" d="M${x1} ${y1}C${x1+dx} ${y1} ${x2-dx} ${y2} ${x2} ${y2}"/>`;
  }));
  const cab=orden.map((k,ci)=>`<span class="col" style="left:${PAD+ci*(AN+GX)}px">${k[0]==="E"?"Electivas":k+"º módulo"}</span>`).join("");
  $("arbolNota").hidden=!cadenaEl;
  if(cadenaEl) $("arbolNota").innerHTML=`Con la cadena de <b>${E(nombre(cadenaEl))}</b>. Las electivas de esa línea están en las columnas del final.`;
  const nodos=todas.map(m=>{const p=pos[m.cod], e=estadoDe(m);
    return `<button class="nodo ${e}" data-nodo="${m.cod}" style="left:${p.x}px;top:${p.y}px;width:${AN}px;height:${AL}px">${ico(ICONO_EST[e])}<span>${E(m.nombre)}</span></button>`}).join("");
  $("arbol").style.cssText=`width:${ancho}px;height:${alto}px`;
  $("arbol").innerHTML=`${cab}<svg width="${ancho}" height="${alto}" aria-hidden="true">${lineas}</svg>${nodos}`;
  enfocar(foco);
}
function verEnArbol(cod){
  cadenaEl = POR_COD[cod]?.tipo==="obligatoria" ? null : cod;
  if($("sv-arbol").hidden) subCarrera("arbol");
  arbolUI(); enfocar(cod);
  document.querySelector(`#arbol [data-nodo="${cod}"]`)?.scrollIntoView({block:"center",inline:"center"});
}
function enfocar(cod){
  foco=cod; const caja=$("arbol");
  caja.classList.toggle("enfocado",!!cod);
  if(!cod){ caja.querySelectorAll(".on").forEach(n=>n.classList.remove("on","raiz")); return }
  const vivos=new Set([cod,...ancestros(cod),...descendientes(cod)]);
  caja.querySelectorAll("[data-nodo]").forEach(n=>{n.classList.toggle("on",vivos.has(n.dataset.nodo)); n.classList.toggle("raiz",n.dataset.nodo===cod)});
  caja.querySelectorAll(".ln").forEach(l=>l.classList.toggle("on",vivos.has(l.dataset.de)&&vivos.has(l.dataset.a)));
}

/* ───────── Materias de otras carreras ─────────
   Resolución CEPE 98/2026: hasta 8 componentes de otros cursos como optativos, máximo 2 por semestre,
   siempre que cumplas sus requisitos. */
let cargandoOtras=false;
function otrasUI(){
  if(!window.OTRAS){
    $("otrasTxt").textContent="Cargando las materias de las demás carreras…";
    if(!cargandoOtras){ cargandoOtras=true; const sc=document.createElement("script");
      sc.src="datos/otras-carreras.js"; sc.onload=otrasUI;
      sc.onerror=()=>{$("otrasTxt").textContent="No encontré el archivo de otras carreras. Genéralo con herramientas/otras_carreras.py."};
      document.head.appendChild(sc) }
    return;
  }
  const tomadas=hist().filter(h=>h.est!=="X"&&!POR_COD[h.cod]).map(h=>h.cod);
  $("otrasTxt").textContent=`${window.OTRAS.length.toLocaleString("es")} materias de otros cursos de la UFLA. Puedes cursar hasta 8 como optativas, máximo 2 por semestre, si cumples sus requisitos.${tomadas.length?` Llevas ${new Set(tomadas).size} de 8.`:""}`;
  buscarOtras();
}
const sinTilde = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function buscarOtras(){
  if(!window.OTRAS) return;
  const q=sinTilde($("buscaOtra").value.trim());
  let res=window.OTRAS.map(m=>otra(m.cod));
  if(q) res=res.filter(m=>sinTilde(m.nombre+" "+m.cod+" "+m.cursos.join(" ")).includes(q));
  else res=res.filter(m=>!m.fuerte.length&&!m.minimo.length&&!m.correq.length); // sin búsqueda: las que no piden nada
  const total=res.length;
  res=res.sort((a,b)=>(puedeCursar(b)?1:0)-(puedeCursar(a)?1:0)).slice(0,30);
  $("otras").innerHTML = res.length ? res.map(m=>{const ok=puedeCursar(m);
    return `<button class="fila-m" data-mat="${m.cod}" style="--c:${ok?"var(--magenta)":"var(--tenue)"}">
      <span class="n"><b>${E(m.nombre)}</b><small>${m.cod} · ${m.creditos} cr · ${E(m.cursos[0].replace(/ \(.*$/,""))}${m.cursos.length>1?` y ${m.cursos.length-1} más`:""}</small></span>
      <span class="tag">${ok?"Puedes":"Requisitos"}</span></button>`}).join("")
      + (total>30?`<p class="ayuda" style="margin-top:6px">Mostrando 30 de ${total}. Escribe algo más específico.</p>`:"")
      + (!q?`<p class="ayuda" style="margin-top:6px">Sin buscar te muestro las que no piden requisitos.</p>`:"")
    : '<p class="nada">Nada con ese nombre.</p>';
}
let tBusca; document.addEventListener("input",e=>{ if(e.target.id==="buscaOtra"){clearTimeout(tBusca);tBusca=setTimeout(buscarOtras,150)} });

/* ───────── Qué hacer con una materia que no puedes cursar todavía ─────────
   Fuentes: Res. CEPE 98/2026 (turma especial, aprovechamiento), IN PRG 15/2021 (examen de suficiencia),
   Portaria PRG 184/2015 e IN 11/2019 (no hay quiebre individual de requisitos). */
function caminos(m){
  const ints=intentos(m.cod), reprobo=ints.some(h=>h.est==="R"), ultR=ints.filter(h=>h.est==="R").pop();
  const c=[];
  if(ultR && ultR.nota>=40 && ultR.nota<60)
    c.push(["Turma especial (Turma-E)",`Sacaste ${ultR.nota}: entre 40 y 59, con 75% de asistencia, puedes entrar a una turma especial semipresencial, que se ofrece entre semestres o junto a una turma regular.`]);
  else if(reprobo)
    c.push(["Turma especial (Turma-E)","Si el departamento abre una entre semestres, puedes recuperarla ahí sin esperar al próximo semestre."]);
  if(!reprobo)
    c.push(["Examen de suficiencia","Si ya sabes el contenido, pides un examen ante una banca de 3 profesores. Con 75 o más queda aprobada sin cursarla. No vale si ya la reprobaste ni se puede repetir."]);
  else
    c.push(["Examen de suficiencia","No aplica: la regla lo niega si ya la reprobaste."]);
  if(!reprobo)
    c.push(["Aprovechamiento de estudios","Si cursaste algo equivalente en otro curso o universidad (75% de la carga y del contenido), el colegiado puede darla por cursada. No vale para materias que ya reprobaste."]);
  if(m.tipo!=="otra")
    c.push(["Equivalencia con otra carrera","Si otra carrera ofrece una materia equivalente en un horario que te sirve, el colegiado puede aceptarla. Conviene preguntar a la coordinación antes de matricularte."]);
  c.push(["Quiebre de requisito","No existe a pedido individual: la PRG no acepta esos requerimientos. Solo el colegiado puede cambiar los requisitos, y para todo el curso."]);
  return c;
}
// qué se libera si apruebo esta materia (simulación)
function simular(cod){
  // se compara contra lo aprobado hoy, sin contar lo que estás cursando
  const libres=()=>MAT.filter(m=>puedeCursar(m,false)&&!cursando(m.cod));
  const antes=new Set(libres().map(m=>m.cod));
  hist().push({cod,sem:"sim",nota:100,est:"A",_sim:true});
  const despues=libres().filter(m=>!antes.has(m.cod)&&m.cod!==cod);
  CARRERA.hist=hist().filter(h=>!h._sim);
  return despues;
}

function barra(t,v,max,u,c,c2){
  const p=Math.max(0,Math.min(100,v/max*100));
  return `<div class="barra"><div class="t"><span>${t}</span><span>${u==="%"?Math.floor(v)+"%":`${v} / ${max} ${u}`}</span></div>
    <div class="riel"><div class="lleno" style="width:${p}%;--c:${c};--c2:${c2}"></div></div></div>`;
}

function aplicarFiltroMapa(){
  document.querySelectorAll("#mapa .chip").forEach(ch=>{
    const e=ch.dataset.est;
    ch.classList.toggle("oculto", filtroMapa==="disponible" ? !(e==="disponible"||e==="cursada")
      : filtroMapa==="pend" ? e==="aprobada" : false);
  });
  // con un filtro puesto se ven abiertos solo los módulos que tienen algo; los vacíos se esconden
  if(filtroMapa!=="todas") document.querySelectorAll("#mapa .mod").forEach(d=>{
    const hay=d.querySelector(".chip:not(.oculto)"); d.hidden=!hay; d.open=!!hay });
  else document.querySelectorAll("#mapa .mod").forEach(d=>d.hidden=false);
  textoModulos();
  document.querySelectorAll("#filtroMapa button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.f===filtroMapa));
}

window.miniCarrera=()=>{
  const b=$("miniCarrera"); if(!b||!CARRERA) return;
  const c=creditos(false), r=cra(false);
  b.querySelector(".num").textContent=Math.floor(c.pct)+"%";
  b.querySelector("p").textContent=`del curso · CRA ${fmt(r)}`;
};

/* ───────── Hoja de detalle ───────── */
function bloqueSemestre(cod){
  const hi=hist().findIndex(h=>h.cod===cod&&h.est==="C"), h=hist()[hi], lim=limiteFaltas(cod), fa=h.faltas||0;
  const ev=evaluaciones(cod), ac=acumulado(cod);
  const necesita=60-ac.obtenido, quedan=Math.max(0,100-ac.repartido);
  const resumen = !ac.repartido ? "Pon lo que vas sacando y la app suma."
    : necesita<=0 ? `Llevas ${fmtN(ac.obtenido)} de ${fmtN(ac.repartido)}: ya pasas de 60.`
    : `Llevas ${fmtN(ac.obtenido)} de ${fmtN(ac.repartido)}. Necesitas ${fmtN(necesita)} de los ${fmtN(quedan)} que quedan.`;
  const suma=Math.min(100,Math.round(ac.obtenido*100)/100);
  const usar = ac.repartido && h.nota!==suma
    ? `<div class="usar-nota"><p>${h.nota==null?"El intento todavía no tiene nota.":`La nota del intento es <b>${fmtN(h.nota)}</b>.`} Tus evaluaciones suman <b>${fmtN(suma)}</b>.</p>
       <button class="btn pri" data-usar="${hi}">Usar ${fmtN(suma)} como nota del intento</button></div>` : "";
  return `<p class="sub">Notas de este semestre</p>
    <p class="ayuda" style="margin-bottom:8px">${resumen}</p>${usar}
    <div class="lista-m">${ev.length?ev.map(v=>`<div class="tf ev" data-ev="${v.id}">
      <span class="tn">${E(v.n.replace(/\s*—\s*\d+(?:[.,]\d+)?\s*(%|pts?|puntos).*$/i,""))}<span class="tc" style="display:block;font-weight:500">${fx(v.f)}</span></span>
      <input data-nota="s" type="number" inputmode="decimal" min="0" value="${v.saco??""}" placeholder="—" aria-label="Lo que sacaste en ${E(v.n)}">
      <span class="de">de</span>
      <input data-nota="v" type="number" inputmode="decimal" min="0" value="${v.vale??""}" placeholder="?" aria-label="Lo que vale ${E(v.n)}">
    </div>`).join(""):`<p class="ayuda" style="margin:0">No hay evaluaciones de esta materia en la agenda. Enlaza su grupo en Ajustes → Grupos.</p>`}</div>
    <p class="sub">Faltas</p>
    <div class="faltas" data-i="${hi}">
      <button class="ic" data-falta="-1" aria-label="Quitar una falta"${fa?"":" disabled"}>${ico("menos")}</button>
      <span class="num">${fa}</span>
      <button class="ic" data-falta="1" aria-label="Sumar una falta">${ico("mas")}</button>
      <span class="lim">de ${lim} permitidas<br><small>Por hora-aula, como en el SIG</small></span>
    </div>
    <div class="riel" style="margin-top:10px"><div class="lleno" style="width:${Math.min(100,fa/lim*100)}%;--c:${fa>lim*.75?"#FF0080":"#00FFFF"};--c2:${fa>lim*.75?"#FF00FF":"#0034FF"}"></div></div>`;
}
function abrir(cod){
  const m=materia(cod); if(!m) return;
  const e=estadoDe(m), reqs=requisitos(m,false);
  const hijos=[...new Set([...(HIJOS[cod]||[])].map(nombre))];
  const ints=hist().map((h,i)=>({...h,i})).filter(h=>h.cod===cod);
  $("hojaC").innerHTML=`
    <button class="ic" style="position:absolute;top:10px;right:10px" onclick="this.closest('dialog').close()" aria-label="Cerrar">${ico("x")}</button>
    <h3 id="hojaT" style="padding-right:36px">${E(m.nombre)}</h3>
    <p class="cod">${m.cod} · ${m.creditos} créditos · ${m.tipo==="obligatoria"?`${m.modulo}º módulo`:m.tipo==="otra"?E(m.cursos.join(" · ")):`Electiva, subgrupo ${m.subgrupo}`} · <span style="color:var(--tinta)">${{aprobada:"Aprobada",cursando:"Cursando",cursada:"Cursada (vale como mínimo)",disponible:"Puedes cursarla",bloqueada:"Bloqueada"}[e]}</span></p>
    ${ints.filter(h=>h.est==="C"&&(h.pendiente||h.rec)).map(h=>`<p class="ayuda" style="margin:12px 0 0;color:var(--limon)">${E(h.rec?"Tienes recuperación pendiente.":h.pendiente)}</p>`).join("")}
    ${e==="cursando"?bloqueSemestre(cod):""}
    <p class="sub">Requisitos</p>
    <div class="req">${reqs.length?reqs.map(r=>`<div class="${r.ok}">${ico(r.ok==="ok"?"check":r.ok==="medio"?"half":"x")}
      <span style="color:var(--tinta)">${r.tipo}: ${r.cod?E(nombre(r.cod)):E(r.txt)}</span></div>`).join(""):'<div style="color:var(--suave)">Ninguno</div>'}</div>
    ${hijos.length?`<p class="sub">Desbloquea</p><p style="font-size:14px;color:var(--suave)">${hijos.map(E).join(" · ")}</p>`:""}
    ${POR_COD[cod]&&(reqs.length||hijos.length)?`<button class="btn fant" data-arbol="${cod}" style="margin-top:6px">${ico("arbol",'style="width:16px;height:16px"')} Ver su cadena en el árbol</button>`:""}
    ${e!=="aprobada"?(()=>{const lib=simular(cod); return `<p class="sub">Si la apruebas</p>
      <p style="font-size:14.5px;color:var(--suave)">${lib.length?`Se te abren <b style="color:var(--tinta)">${lib.length}</b>: ${lib.map(x=>E(x.nombre)).join(" · ")}`:"No te abre nada nuevo por sí sola: a lo que sigue le faltan otros requisitos."}</p>`})():""}
    ${e==="bloqueada"||intentos(cod).some(h=>h.est==="R")?`<p class="sub">Otros caminos</p>
      <div class="caminos">${caminos(m).map(([t,d])=>`<div><b>${t}</b><p>${d}</p></div>`).join("")}</div>
      <p class="ayuda" style="margin-top:10px;font-size:13px">Según el reglamento de graduación de la UFLA (Res. CEPE 98/2026) y las normas de la PRG. Confirma plazos con la coordinación.</p>
      <button class="btn fant" data-sub="guia" style="margin-top:4px">Ver todas las opciones ${ico("chev",'style="width:15px;height:15px"')}</button>`:""}
    <p class="sub">Tus intentos</p>
    <div class="lista-m">${ints.length?ints.map(h=>`<div class="tf" data-i="${h.i}">
        <span class="tn" style="font-weight:500">${E(h.sem)}</span>
        <select data-campo="est" aria-label="Estado" style="flex:0 1 140px;min-width:0">${["C","A","R","X"].map(k=>`<option value="${k}"${k===h.est?" selected":""}>${NOMBRE_EST[k]}</option>`).join("")}</select>
        <input data-campo="nota" type="number" inputmode="decimal" min="0" max="100" value="${h.nota??""}" aria-label="Nota" style="width:78px">
        <button class="ic" data-borrar="${h.i}" aria-label="Borrar intento">${ico("x")}</button></div>`).join("")
      :'<p class="ayuda" style="margin:0">Todavía no la cursaste.</p>'}</div>
    <div class="botones">
      <button class="btn sec chico" data-nuevo="${cod}">Agregar intento</button>
      ${m.ementa?`<a class="btn fant" href="https://sig.ufla.br/modulos/publico/matrizes_curriculares/gerar_ementa.php?cod_disciplina=${m.ementa}" target="_blank" rel="noopener">Ver ementa ${ico("link",'style="width:15px;height:15px"')}</a>`:""}
    </div>`;
  const d=$("hoja"); d.dataset.cod=cod; if(!d.open) d.showModal();
}

document.addEventListener("click",async e=>{
  const ch=e.target.closest("[data-mat]"); if(ch){abrir(ch.dataset.mat);return}
  const ba=e.target.closest("[data-arbol]");
  if(ba){ const dl=ba.closest("dialog"); if(dl) dl.close(); if($("p5").hidden) irA("t5",false); verEnArbol(ba.dataset.arbol); return }
  const sb=e.target.closest("[data-sub]"); if(sb){
    // desde la hoja de una materia (que puede abrirse en otra pestaña): cerrarla y pasar a Carrera
    const dl=sb.closest("dialog"); if(dl){dl.close(); if($("p5").hidden) irA("t5",false)}
    subCarrera(sb.dataset.sub);return}
  if(e.target.closest("[data-volver]")){history.state&&history.state.sub?history.back():subCarrera(null,false);return}
  if(e.target.closest("#bModulos")){const ds=[...document.querySelectorAll("#mapa .mod:not([hidden])")], abrirT=!ds.every(d=>d.open);
    ds.forEach(d=>d.open=abrirT); textoModulos(); return}
  const se=e.target.closest("#segElec button");
  if(se){const o=se.dataset.el==="otras"; $("elPropias").hidden=o; $("elOtras").hidden=!o;
    document.querySelectorAll("#segElec button").forEach(b=>b.setAttribute("aria-pressed",b===se)); return}
  const bf=e.target.closest("[data-falta]");
  if(bf){const h=hist()[+bf.closest("[data-i]").dataset.i]; h.faltas=Math.max(0,(h.faltas||0)+(+bf.dataset.falta));
    await guardar(); carreraUI(); abrir(h.cod); return}
  if(e.target.closest("#bCerrar")){abrirCierre();return}
  if(e.target.closest("#bHora")){abrirHora(null);return}
  const fh=e.target.closest("[data-hora]"); if(fh){abrirHora(fh.dataset.hora);return}
  const ht=e.target.closest("#hTipo button");
  if(ht){document.querySelectorAll("#hTipo button").forEach(b=>b.setAttribute("aria-pressed",b===ht));return}
  if(e.target.closest("#bBorrarHora")){const id=$("fHora").dataset.id;
    if(!await pregunta("¿Borrar esta actividad?","Borrar"))return;
    CARRERA.horas=horas().filter(x=>x.id!==id); await guardar(); carreraUI(); $("hoja").close(); return}
  if(e.target.closest("#bConfirmarCierre")){await confirmarCierre();return}
  const nd=e.target.closest("[data-nodo]");
  if(nd){ if(foco===nd.dataset.nodo) abrir(foco); else enfocar(nd.dataset.nodo); return }
  if(e.target.closest("#arbolCaja")&&foco){enfocar(null);return}
  const f=e.target.closest("#filtroMapa button"); if(f){filtroMapa=f.dataset.f;aplicarFiltroMapa();return}
  if(e.target.closest("#proyNo")){CARRERA.proy=false;await guardar();carreraUI();return}
  if(e.target.closest("#proySi")){CARRERA.proy=true;await guardar();carreraUI();return}
  const nb=e.target.closest("[data-nuevo]");
  if(nb){const y=new Date().getFullYear(), s=new Date().getMonth()<6?1:2;
    hist().push({cod:nb.dataset.nuevo,sem:`${y}/${s}`,nota:null,est:"C"});
    await guardar(); carreraUI(); abrir(nb.dataset.nuevo); return}
  const us=e.target.closest("[data-usar]");
  if(us){const h=hist()[+us.dataset.usar], ac=acumulado(h.cod);
    h.nota=Math.min(100,Math.round(ac.obtenido*100)/100); delete h.pendiente;
    await guardar(); carreraUI(); inicio(); abrir(h.cod); return}
  const bb=e.target.closest("[data-borrar]");
  if(bb){const cod=$("hoja").dataset.cod;
    if(!await pregunta("¿Borrar este intento?","Borrar"))return;
    hist().splice(+bb.dataset.borrar,1); await guardar(); carreraUI(); pintar(); abrir(cod); return}
});
$("hoja").addEventListener("click",e=>{ if(e.target===$("hoja")) $("hoja").close() });
$("hoja").addEventListener("change",async e=>{
  const ev=e.target.closest("[data-ev]");
  if(ev){ const id=ev.dataset.ev, r=(CARRERA.notas||={})[id]||={}, v=parseFloat(e.target.value);
    r[e.target.dataset.nota]=isNaN(v)?null:Math.max(0,v);
    await guardar(); carreraUI(); lista(); abrir($("hoja").dataset.cod); return }
  const fila=e.target.closest("[data-i]"); if(!fila) return;
  const h=hist()[+fila.dataset.i], campo=e.target.dataset.campo;
  if(campo==="nota"){const v=parseFloat(e.target.value); h.nota=isNaN(v)?null:Math.max(0,Math.min(100,v))}
  if(campo==="est"){h.est=e.target.value; if(h.est!=="C"){delete h.rec; delete h.pendiente}}
  await guardar(); carreraUI(); inicio(); abrir(h.cod);
});

document.addEventListener("toggle",e=>{ if(e.target.classList?.contains("mod")) textoModulos() },true);
// enlazar un grupo de la agenda con su materia
document.addEventListener("change",async e=>{
  const g=e.target.dataset?.grupo; if(g==null) return;
  (CARRERA.grupos||={})[g]=e.target.value||null; await guardar(); carreraUI(); lista();
});
