/* ═════════ Avisos: notificaciones 15 días, 7 días y 1 día antes ═════════
   La app deja en la caché la lista de pendientes; el service worker la revisa cuando el celular
   le da permiso (más o menos una vez al día con la app instalada) y cada vez que abres la app. */
const AV_CLAVE="cuanto-falta-avisos", AV_DATOS="avisos/pendientes.json", AV_CACHE="cuanto-falta-avisos";
const avisosOn=()=>{try{return localStorage.getItem(AV_CLAVE)==="1"}catch(e){return false}};
const puedeAvisar="Notification" in window && "serviceWorker" in navigator;

// guarda lo que el service worker necesita para avisar, y le pide que revise
window.avisosSync=async()=>{
  if(!puedeAvisar||!("caches" in window)) return;
  const c=await caches.open(AV_CACHE);
  const lista=avisosOn()?td().filter(i=>!i.hecho&&dd(i.f)>=0&&dd(i.f)<=15).map(i=>({id:i.id,f:i.f,n:i.n,g:i.g,t:inf(i.t).e})):[];
  await c.put(AV_DATOS,new Response(JSON.stringify({on:avisosOn(),lista}),{headers:{"Content-Type":"application/json"}}));
  if(avisosOn()&&Notification.permission==="granted"){
    const reg=await navigator.serviceWorker.ready; reg.active?.postMessage("revisar-avisos")}
};

async function activarAvisos(){
  const p=await Notification.requestPermission();
  if(p!=="granted"){avisosUI();return}
  localStorage.setItem(AV_CLAVE,"1");
  const reg=await navigator.serviceWorker.ready;
  try{
    const st=await navigator.permissions?.query({name:"periodic-background-sync"});
    if(reg.periodicSync&&st?.state==="granted") await reg.periodicSync.register("avisos",{minInterval:12*3600e3});
  }catch(e){}
  await avisosSync(); avisosUI();
}
async function desactivarAvisos(){
  localStorage.removeItem(AV_CLAVE);
  try{const reg=await navigator.serviceWorker.ready; await reg.periodicSync?.unregister("avisos")}catch(e){}
  await avisosSync(); avisosUI();
}

async function avisosUI(){
  const caja=$("avisos"); if(!caja) return;
  if(!puedeAvisar){caja.innerHTML='<p class="ayuda" style="margin:0">Este navegador no deja que la app mande avisos.</p>';return}
  const perm=Notification.permission, on=avisosOn()&&perm==="granted";
  let fondo=false;
  try{const reg=await navigator.serviceWorker.ready; fondo=!!(await reg.periodicSync?.getTags())?.includes("avisos")}catch(e){}
  const nota = perm==="denied"
    ? "El celular tiene bloqueados los avisos de esta app. Actívalos en los ajustes del celular: Apps → Cuánto falta (o Chrome) → Notificaciones."
    : !on ? ""
    : fondo ? "Te llegan aunque la app esté cerrada. Android decide la hora exacta, así que pueden llegar unas horas antes o después."
    : "Por ahora te avisa cuando abres la app. Para que te lleguen con la app cerrada, instálala desde Chrome con <b>Agregar a la pantalla de inicio</b> y vuelve a activar los avisos.";
  caja.innerHTML=`<div class="botones" style="margin-top:0">
      ${on?'<button class="btn sec" id="bAvisosNo">Desactivar avisos</button>':`<button class="btn pri" id="bAvisos"${perm==="denied"?" disabled":""}>Activar avisos</button>`}
      <span class="est">${on?"Avisos activados.":""}</span></div>
    ${nota?`<p class="ayuda" style="margin:10px 0 0">${nota}</p>`:""}`;
  $("bAvisos")&&($("bAvisos").onclick=activarAvisos);
  $("bAvisosNo")&&($("bAvisosNo").onclick=desactivarAvisos);
}

window.addEventListener("DOMContentLoaded",avisosUI);
