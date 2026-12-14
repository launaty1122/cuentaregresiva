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
    </article>`;

  const curso=hist().filter(h=>h.est==="C");
  const semAbierto=semestreAbierto();
  $("bCerrar").hidden=!semAbierto; $("bCerrar").textContent=`Cerrar ${semAbierto}`;
  $("enCurso").innerHTML = curso.length ? curso.map(h=>{
    const falta=60-h.nota;
    const meta = falta>0 ? `te faltan ${fmtN(falta)} para 60` : "ya pasa de 60";
    const txt = h.rec ? `Recuperación pendiente · ${meta}` : h.pendiente ? `Faltan notas por subir · ${meta}` : falta>0 ? `Te faltan ${fmtN(falta)} para 60` : "Va aprobando";
    return `<button class="fila-m" data-mat="${h.cod}" style="--c:${notaColor(h.nota)}">
      <span class="n"><b>${E(nombre(h.cod))}</b><small>${E(txt)}</small></span>
      <span class="tag num">${h.nota}</span></button>`}).join("")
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
    + `<p class="ayuda" style="margin-top:6px">Y ${elec} electivas disponibles (abajo).</p>`;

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
    mapa+=`<div class="modulo"><div class="cab"><h3>${k}º módulo</h3><span class="etq">${ok}/${ms.length}</span></div>
      <div class="chips">${ms.map(chip).join("")}</div></div>`;
  }
  $("mapa").innerHTML=mapa; aplicarFiltroMapa();

  $("electivas").innerHTML=["A","B","C","D"].map(g=>{
    const ms=MAT.filter(m=>m.tipo==="electiva"&&m.subgrupo===g);
    const ap=ms.filter(m=>aprobada(m.cod,false)).reduce((s,m)=>s+m.creditos,0);
    const tema={A:"Control y automatización",B:"Computación",C:"Mecánica y materiales",D:"Gestión, idiomas y humanas"}[g];
    return `<details class="modulo"><summary>Subgrupo ${g} · ${tema} <span class="etq" style="display:inline">· ${ap} cr</span></summary>
      <div class="chips" style="margin-top:8px">${ms.map(chip).join("")}</div></details>`}).join("");
  periodosUI(); arbolUI(); otrasUI();
  if(window.miniCarrera) miniCarrera();
}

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
  const filas=hist().map((h,i)=>({...h,i})).filter(h=>h.sem===sem&&h.est==="C");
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
function arbolUI(){
  const cols={}; OBLIG.forEach(m=>(cols[m.modulo]=cols[m.modulo]||[]).push(m));
  const pos={}; let alto=0;
  Object.keys(cols).sort((a,b)=>a-b).forEach((k,ci)=>{
    // dentro de cada columna, primero las que tienen requisitos arriba, para que las líneas se crucen menos
    cols[k].sort((a,b)=>(PADRES[a.cod].length?0:1)-(PADRES[b.cod].length?0:1)).forEach((m,ri)=>{
      pos[m.cod]={x:PAD+ci*(AN+GX), y:PAD+28+ri*(AL+GY)}; alto=Math.max(alto,pos[m.cod].y+AL+PAD);
    });
  });
  const ncols=Object.keys(cols).length, ancho=PAD*2+ncols*AN+(ncols-1)*GX;
  let lineas="";
  OBLIG.forEach(m=>PADRES[m.cod].forEach(([c,t])=>{
    const a=pos[c], b=pos[m.cod]; if(!a||!b) return;
    const x1=a.x+AN, y1=a.y+AL/2, x2=b.x, y2=b.y+AL/2, dx=Math.max(24,(x2-x1)/2);
    lineas+=`<path data-de="${c}" data-a="${m.cod}" class="ln ${t}" d="M${x1} ${y1}C${x1+dx} ${y1} ${x2-dx} ${y2} ${x2} ${y2}"/>`;
  }));
  const cab=Object.keys(cols).sort((a,b)=>a-b).map((k,ci)=>`<span class="col" style="left:${PAD+ci*(AN+GX)}px">${k}º módulo</span>`).join("");
  const nodos=OBLIG.map(m=>{const p=pos[m.cod], e=estadoDe(m);
    return `<button class="nodo ${e}" data-nodo="${m.cod}" style="left:${p.x}px;top:${p.y}px;width:${AN}px;height:${AL}px">${ico(ICONO_EST[e])}<span>${E(m.nombre)}</span></button>`}).join("");
  $("arbol").style.cssText=`width:${ancho}px;height:${alto}px`;
  $("arbol").innerHTML=`${cab}<svg width="${ancho}" height="${alto}" aria-hidden="true">${lineas}</svg>${nodos}`;
  enfocar(foco);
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
  document.querySelectorAll("#filtroMapa button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.f===filtroMapa));
}

window.miniCarrera=()=>{
  const b=$("miniCarrera"); if(!b||!CARRERA) return;
  const c=creditos(false), r=cra(false);
  b.querySelector(".num").textContent=Math.floor(c.pct)+"%";
  b.querySelector("p").textContent=`del curso · CRA ${fmt(r)}`;
};

/* ───────── Hoja de detalle ───────── */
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
    <p class="sub">Requisitos</p>
    <div class="req">${reqs.length?reqs.map(r=>`<div class="${r.ok}">${ico(r.ok==="ok"?"check":r.ok==="medio"?"half":"x")}
      <span style="color:var(--tinta)">${r.tipo}: ${r.cod?E(nombre(r.cod)):E(r.txt)}</span></div>`).join(""):'<div style="color:var(--suave)">Ninguno</div>'}</div>
    ${hijos.length?`<p class="sub">Desbloquea</p><p style="font-size:14px;color:var(--suave)">${hijos.map(E).join(" · ")}</p>`:""}
    ${e!=="aprobada"?(()=>{const lib=simular(cod); return `<p class="sub">Si la apruebas</p>
      <p style="font-size:14.5px;color:var(--suave)">${lib.length?`Se te abren <b style="color:var(--tinta)">${lib.length}</b>: ${lib.map(x=>E(x.nombre)).join(" · ")}`:"No te abre nada nuevo por sí sola: a lo que sigue le faltan otros requisitos."}</p>`})():""}
    ${e==="bloqueada"||intentos(cod).some(h=>h.est==="R")?`<p class="sub">Otros caminos</p>
      <div class="caminos">${caminos(m).map(([t,d])=>`<div><b>${t}</b><p>${d}</p></div>`).join("")}</div>
      <p class="ayuda" style="margin-top:10px;font-size:13px">Según el reglamento de graduación de la UFLA (Res. CEPE 98/2026) y las normas de la PRG. Confirma plazos con la coordinación.</p>`:""}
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
  if(e.target.closest("#bCerrar")){abrirCierre();return}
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
  const bb=e.target.closest("[data-borrar]");
  if(bb){const cod=$("hoja").dataset.cod;
    if(!await pregunta("¿Borrar este intento?","Borrar"))return;
    hist().splice(+bb.dataset.borrar,1); await guardar(); carreraUI(); pintar(); abrir(cod); return}
});
$("hoja").addEventListener("click",e=>{ if(e.target===$("hoja")) $("hoja").close() });
$("hoja").addEventListener("change",async e=>{
  const fila=e.target.closest("[data-i]"); if(!fila) return;
  const h=hist()[+fila.dataset.i], campo=e.target.dataset.campo;
  if(campo==="nota"){const v=parseFloat(e.target.value); h.nota=isNaN(v)?null:Math.max(0,Math.min(100,v))}
  if(campo==="est"){h.est=e.target.value; if(h.est!=="C"){delete h.rec; delete h.pendiente}}
  await guardar(); carreraUI(); inicio(); abrir(h.cod);
});
