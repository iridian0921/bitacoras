/* Código compartido por las bitácoras (ups.html e interruptores.html).
   Al cambiar este archivo, sube también la VERSION en sw.js. */
const Comun = (() => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ================= formato ================= */
const num = v => (v === null || v === undefined || v === "" || isNaN(+v)) ? null : +v;
const pct = (x,d=1) => x===null||x===undefined||!isFinite(x) ? "—" : (x*100).toFixed(d)+" %";
const fx = (x,d=1) => x===null||x===undefined||!isFinite(x) ? "—" : (+x).toFixed(d);
/* Horas en formato de 24 h en todas las bitácoras (es-MX usa «p.m.» por omisión). */
const fmtFecha = new Intl.DateTimeFormat("es-MX", {dateStyle:"short", timeStyle:"short", hourCycle:"h23"});
const fdate = iso => { const d = new Date(iso); return isNaN(d) ? esc(iso) : fmtFecha.format(d); };
/* "AAAA-MM-DDTHH:MM" en hora local, para inputs datetime-local y CSV. */
const isoLocal = (d = new Date()) => new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,16);
const nowLocal = () => isoLocal();
const stamp = () => new Date().toISOString().slice(0,10);
const horaArchivo = () => { const d = new Date(); return String(d.getHours()).padStart(2,"0") + String(d.getMinutes()).padStart(2,"0"); };

function download(name, data, type){
  const url = URL.createObjectURL(new Blob([data], {type}));
  const a = document.createElement("a"); a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 4000);
}
const csvCelda = v => { const s = v===null||v===undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s; };
const descargarCSV = (name, head, filas) =>
  download(name, "﻿" + [head, ...filas].map(f => f.map(csvCelda).join(",")).join("\r\n"), "text/csv;charset=utf-8");
const blobToDataURL = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(b); });
function estado(st, texto, err = false){ st.classList.toggle("err", err); st.textContent = texto; }

/* ================= fotos en IndexedDB =================
   Se guardan como ArrayBuffer (más compatible que Blob en algunos navegadores). */
function fotosDB(nombre){
  const ready = new Promise(res => {
    try{
      const rq = indexedDB.open(nombre, 1);
      rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains("fotos")) rq.result.createObjectStore("fotos"); };
      rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
      setTimeout(() => res(null), 5000);
    }catch{ res(null); }
  });
  async function put(k, blob){
    const db = await ready; if (!db) throw new Error("sin IndexedDB");
    const buf = await blob.arrayBuffer();
    await new Promise((res,rej)=>{ const t=db.transaction("fotos","readwrite"); t.objectStore("fotos").put({type:blob.type||"image/jpeg", buf}, k); t.oncomplete=res; t.onerror=()=>rej(t.error); t.onabort=()=>rej(t.error); });
  }
  async function getLocal(k){
    const db = await ready; if (!db) return null;
    const v = await new Promise(res=>{ try{ const r=db.transaction("fotos").objectStore("fotos").get(k); r.onsuccess=()=>res(r.result||null); r.onerror=()=>res(null); }catch{ res(null); } });
    if (!v) return null;
    if (v instanceof Blob) return v;                       // fotos guardadas por la versión anterior
    return v.buf ? new Blob([v.buf], {type:v.type}) : null;
  }
  /* Si la foto no está en este teléfono y la bitácora está compartida, se baja del servidor. */
  async function get(k){
    const b = await getLocal(k);
    return b || (api.remoto && !String(k).startsWith("__") ? api.remoto(k) : null);
  }
  async function has(k){
    const db = await ready; if (!db) return false;
    return new Promise(res=>{ try{ const r=db.transaction("fotos").objectStore("fotos").count(k); r.onsuccess=()=>res(r.result>0); r.onerror=()=>res(false); }catch{ res(false); } });
  }
  async function del(k){
    const db = await ready; if (!db) return;
    await new Promise(res=>{ try{ const t=db.transaction("fotos","readwrite"); t.objectStore("fotos").delete(k); t.oncomplete=res; t.onerror=res; }catch{ res(); } });
  }
  const api = {ready, put, get, getLocal, has, del, remoto:null};
  return api;
}

async function reducir(file, maxLado, calidad){
  let bmp = null;
  try{ bmp = await createImageBitmap(file, {imageOrientation:"from-image"}); }catch{}
  let w, h, src;
  if (bmp){ w=bmp.width; h=bmp.height; src=bmp; }
  else {
    const url = URL.createObjectURL(file);
    try{ src = await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>rej(new Error("decodificar")); i.src=url; }); }
    finally{ setTimeout(()=>URL.revokeObjectURL(url), 1000); }
    w=src.naturalWidth; h=src.naturalHeight;
  }
  const s = Math.min(1, maxLado/Math.max(w,h));
  const c = document.createElement("canvas"); c.width=Math.max(1,Math.round(w*s)); c.height=Math.max(1,Math.round(h*s));
  c.getContext("2d").drawImage(src,0,0,c.width,c.height);
  if (bmp) bmp.close?.();
  const out = await new Promise(res=>c.toBlob(b=>res(b),"image/jpeg",calidad));
  if (!out || out.size < 1000) throw new Error("comprimir");
  return out;
}

/* Foto de evidencia de la captura: #photoCam, #photoGal, #preview, #photoDel, #photoStatus.
   El borrador de la foto se guarda en IndexedDB con DRAFT_KEY para sobrevivir recargas. */
const DRAFT_KEY = "__borrador__";
function capturaFoto({fotos, maxLado, calidad, heic, onChange}){
  let blob = null, pending = null;
  const img = $("#preview"), st = $("#photoStatus");
  function set(b){
    blob = b;
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    img.dataset.url = URL.createObjectURL(b); img.src = img.dataset.url;
    img.classList.remove("hidden"); $("#photoDel").classList.remove("hidden");
  }
  function clear(){
    blob = null; pending = null;
    if (img.dataset.url){ URL.revokeObjectURL(img.dataset.url); delete img.dataset.url; }
    img.removeAttribute("src"); img.classList.add("hidden"); $("#photoDel").classList.add("hidden");
    estado(st, ""); $("#photoCam").value=""; $("#photoGal").value=""; fotos.del(DRAFT_KEY);
  }
  function onPhoto(e){
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    estado(st, "Procesando foto…");
    $("#saveBtn").disabled = true;
    pending = (async () => {
      try{
        const b = await reducir(f, maxLado, calidad);
        set(b);
        try{ await fotos.put(DRAFT_KEY, b); }catch{}
        onChange();
        estado(st, `Foto lista (${Math.round(b.size/1024)} KB).`);
      }catch{
        blob = null;
        estado(st, /heic|heif/i.test(f.type+f.name) ? heic : "No se pudo abrir la foto. Intenta con otra o elígela desde la galería.", true);
      }finally{
        $("#saveBtn").disabled = false;
      }
    })();
  }
  $("#photoCam").onchange = onPhoto; $("#photoGal").onchange = onPhoto;
  $("#photoDel").onclick = () => { clear(); onChange(); };
  return {
    get blob(){ return blob; },
    get pending(){ return pending; },
    async restore(){ const b = await fotos.get(DRAFT_KEY); if (b) set(b); },
    clear,
    /* Guarda la foto de la captura con la clave id. Devuelve el texto para el mensaje de guardado. */
    async guardar(id){
      if (!blob) return {ok:false, msg:""};
      try{
        await fotos.put(id, blob);
        if (await fotos.has(id)) return {ok:true, msg:" con foto"};
      }catch{}
      return {ok:false, msg:". La foto NO se guardó: este navegador no permite guardar imágenes al abrir el archivo así"};
    }
  };
}

/* Visor de fotos del historial: botones con data-foto dentro de cont. */
function visorFotos(fotos, cont){
  const dlg = $("#dlg"), img = $("#dlgImg");
  $("#dlgClose").onclick = () => dlg.close();
  cont.addEventListener("click", async e => {
    const b = e.target.closest("[data-foto]"); if (!b) return;
    const blob = await fotos.get(b.dataset.foto);
    if (!blob){ alert(fotos.error || "La foto no está en este navegador."); return; }
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    img.dataset.url = URL.createObjectURL(blob); img.src = img.dataset.url; dlg.showModal();
  });
}

/* ================= pestañas ================= */
/* Solo se dibuja la pestaña visible; las demás se dibujan al abrirlas. */
function pestanas(render){
  const botones = document.querySelectorAll("nav button"), secciones = document.querySelectorAll("section");
  let actual = document.querySelector('nav button[aria-selected="true"]')?.dataset.tab;
  botones.forEach(b => b.onclick = () => {
    actual = b.dataset.tab;
    botones.forEach(x=>x.setAttribute("aria-selected", x===b));
    secciones.forEach(s=>s.classList.toggle("on", s.id===actual));
    render[actual]?.();
  });
  return {
    get actual(){ return actual; },
    renderVisible(){ render[actual]?.(); },
    ir(tab){ document.querySelector(`nav button[data-tab="${tab}"]`).click(); }
  };
}

/* ================= hora de la lectura =================
   Por defecto la lectura toma la hora en que se toca Guardar (antes se llenaba al abrir el formulario y un
   borrador o la app abierta en segundo plano dejaban horas viejas). "Cambiar hora" permite ponerla a mano, p. ej.
   al pasar lecturas de papel; esas quedan marcadas con tsManual y siempre se guarda también la hora real (guardado). */
const fmtHora = new Intl.DateTimeFormat("es-MX", {hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"});
function horaCaptura(alCambiar){
  const inp = $("#ts"), caja = document.createElement("span");
  caja.className = "tsbox";
  inp.before(caja); caja.append(inp);
  caja.insertAdjacentHTML("beforeend", `<span class="tsauto" id="tsAuto"></span><button type="button" class="linkbtn" id="tsModo"></button>`);
  let manual = false;
  const pintar = () => {
    inp.classList.toggle("hidden", !manual); $("#tsAuto").classList.toggle("hidden", manual);
    $("#tsModo").textContent = manual ? "Usar hora automática" : "Cambiar hora";
    if (!manual) $("#tsAuto").textContent = `Se toma al guardar · ${fmtHora.format(new Date())}`;
  };
  setInterval(() => { if (!manual) pintar(); }, 1000);
  const poner = (m, v = "") => { manual = m; inp.value = m ? (v || nowLocal()) : ""; pintar(); };
  $("#tsModo").onclick = () => { poner(!manual); if (manual) inp.focus(); alCambiar?.(); };
  inp.addEventListener("change", () => alCambiar?.());
  poner(false);
  return {
    /* para el borrador: "" = automática */
    valor: () => manual ? inp.value : "",
    poner: v => poner(!!v, v),
    reiniciar: () => poner(false),
    /* al guardar: {ts, guardado, manual} o null si la persona cancela una hora dudosa */
    leer(){
      const ahora = new Date(), g = ahora.toISOString();
      if (!manual || !inp.value) return {ts:g, guardado:g, manual:false};
      const d = new Date(inp.value);
      if (isNaN(d)) return {ts:g, guardado:g, manual:false};
      if (d - ahora > 5*60000 && !confirm(`La hora de la lectura (${fdate(d)}) está en el futuro. ¿Guardar así?`)) return null;
      if (ahora - d > 86400000 && !confirm(`La hora de la lectura (${fdate(d)}) tiene más de 24 h de diferencia con la hora actual. ¿Guardar así?`)) return null;
      return {ts:d.toISOString(), guardado:g, manual:true};
    }
  };
}
/* Marca para lecturas con hora puesta a mano: ✎ con la hora real en que se guardó. */
const marcaHora = r => r.tsManual ? ` <span class="tsman" title="Hora corregida a mano${r.guardado ? "; guardada el " + fdate(r.guardado) : ""}">✎</span>` : "";

/* ================= gráfica de tendencias =================
   series: [{name, color, dash, pts:[{t, v, id?, foto?}]}]
   lim: línea de límite superior · banda: [mín, máx] del rango normal · fuera(v): punto fuera de límite (va en rojo) */
const fmtDia = new Intl.DateTimeFormat("es-MX", {day:"2-digit", month:"short"});
/* Gráfica de líneas en SVG. tema cambia los colores de la cuadrícula (el informe exportado no tiene las variables CSS). */
/* ancho: el de la pantalla, para que los textos salgan a su tamaño real (sin él, 700 para el informe). */
/* foco: índice de la serie resaltada (las demás se atenúan) · ajustar: escala a los datos aunque el límite quede fuera. */
function svgGrafica(series, {lim = null, banda = null, fuera = null, fmt, min0 = false, label, tema = {}, ancho = 0, foco = -1, ajustar = false}){
  const C = {line:"var(--line)", muted:"var(--muted)", bad:"var(--bad)", banda:"var(--okbg)", fondo:"var(--surface)", ...tema};
  let t0=Infinity, t1=-Infinity, v0=Infinity, v1=-Infinity;
  for (const s of series) for (const p of s.pts){ if (p.t<t0) t0=p.t; if (p.t>t1) t1=p.t; }
  // con escala ajustada y una serie resaltada, la escala sigue a esa serie
  for (const s of (ajustar && series[foco] ? [series[foco]] : series)) for (const p of s.pts){ if (p.v<v0) v0=p.v; if (p.v>v1) v1=p.v; }
  if (t0===t1){ t0-=43200000; t1+=43200000; }
  if (!ajustar && lim!==null){ v1=Math.max(v1,lim); v0=Math.min(v0,lim); }
  if (!ajustar && banda){ v1=Math.max(v1,banda[1]); v0=Math.min(v0,banda[0]); }
  const pad=(v1-v0)*0.12 || Math.abs(v1)*0.05 || 1; v0-=pad; v1+=pad; if (min0 && !ajustar) v0=Math.max(0,v0);
  const dentro = v => v>=v0 && v<=v1;
  const W = ancho ? Math.max(300, Math.round(ancho)) : 700, H = W < 500 ? 250 : W > 760 ? Math.min(420, Math.round(W*0.36)) : 320, L=52, R=10, T=14, B=34;
  const X=t=>L+(t-t0)/(t1-t0)*(W-L-R), Y=v=>T+(1-(v-v0)/(v1-v0))*(H-T-B);
  const g = [], afuera = [];
  if (banda && dentro(banda[0]) && dentro(banda[1])) g.push(`<rect x="${L}" width="${W-L-R}" y="${Y(banda[1])}" height="${Y(banda[0])-Y(banda[1])}" fill="${C.banda}"/>`);
  for (let i=0;i<=4;i++){ const v=v0+(v1-v0)*i/4; g.push(`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.line}"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end" font-size="12" fill="${C.muted}">${fmt(v)}</text>`); }
  const corto = t1-t0 < 2*86400000, fmtT = corto ? new Intl.DateTimeFormat("es-MX", {hour:"2-digit", minute:"2-digit", hourCycle:"h23"}) : fmtDia;
  for (let i=0;i<=3;i++){ const t=t0+(t1-t0)*i/3; g.push(`<text x="${X(t)}" y="${H-10}" text-anchor="${i===0?"start":i===3?"end":"middle"}" font-size="12" fill="${C.muted}">${fmtT.format(t)}</text>`); }
  if (banda) for (const [v, txt] of [[banda[1],"Máx."],[banda[0],"Mín."]])
    if (!dentro(v)) afuera.push(`${txt} ${fmt(v)} ${v>v1?"↑":"↓"}`); else g.push(`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.bad}" stroke-dasharray="6 5"/><text x="${W-R}" y="${Y(v)+(txt==="Máx."?-5:14)}" text-anchor="end" font-size="12" fill="${C.muted}">${txt} ${fmt(v)}</text>`);
  if (lim!==null && !dentro(lim)) afuera.push(`Límite ${fmt(lim)} ${lim>v1?"↑":"↓"}`);
  else if (lim!==null) g.push(`<line x1="${L}" x2="${W-R}" y1="${Y(lim)}" y2="${Y(lim)}" stroke="${C.bad}" stroke-dasharray="6 5"/><text x="${W-R}" y="${Y(lim)-5}" text-anchor="end" font-size="12" fill="${C.muted}">Límite ${fmt(lim)}</text>`);
  if (afuera.length) g.push(`<text x="${W-R}" y="${T+10}" text-anchor="end" font-size="12" fill="${C.bad}">${afuera.join(" · ")} (fuera de escala)</text>`);
  // la serie resaltada se dibuja al final para quedar encima; las demás, tenues
  const orden = series.map((s, si) => si).filter(si => si !== foco); if (series[foco]) orden.push(foco);
  g.push(`<g clip-path="url(#areaG)">`);
  for (const si of orden){
    const s = series[si], tenue = foco >= 0 && si !== foco, fuerte = si === foco;
    const dash = s.dash ? ` stroke-dasharray="8 4"` : "", op = tenue ? ` opacity=".18"` : "";
    if (s.pts.length>1) g.push(`<polyline fill="none" stroke="${s.color}" stroke-width="${fuerte?3.5:2}"${dash}${op} points="${s.pts.map(p=>X(p.t)+","+Y(p.v)).join(" ")}"/>`);
    s.pts.forEach((p, i) => {
      const mal = fuera && fuera(p.v);
      // punto visible (rojo y más grande si sale de límite) y un área de toque más grande, invisible
      g.push(`<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="${(mal?6:4)+(fuerte?1.5:0)}" fill="${mal?C.bad:s.color}" stroke="${C.fondo}" stroke-width="2"${op}><title>${esc(s.name)}: ${fmt(p.v)} (${fdate(p.t)})</title></circle>`);
      g.push(`<circle class="hit" data-s="${si}" data-i="${i}" cx="${X(p.t)}" cy="${Y(p.v)}" r="14" fill="transparent"/>`);
    });
  }
  g.push(`</g>`);
  const clip = `<defs><clipPath id="areaG"><rect x="${L-8}" y="${T-8}" width="${W-L-R+16}" height="${H-T-B+16}"/></clipPath></defs>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${clip}${g.join("")}</svg>`;
}
/* Dibuja en #chartBox con su leyenda. Al tocar un punto muestra equipo, fecha y valor (y la foto si la lectura tiene).
   Al tocar un equipo de la leyenda (o uno de sus puntos) se resalta su línea, las demás se atenúan y abajo salen
   todos sus datos. «Escala» ajusta el eje a los datos cuando el límite queda lejos y aplasta las líneas. */
let graficaActual = null, focoNombre = null, escalaAjustada = false;
function grafica(series, opts){
  if (!series.some(s => s.name === focoNombre)) focoNombre = null;
  graficaActual = {series, opts};
  const box = $("#chartBox"), leg = $("#legend");
  const foco = series.findIndex(s => s.name === focoNombre);
  box.innerHTML = svgGrafica(series, {...opts, ancho: box.clientWidth, foco, ajustar: escalaAjustada}) + `<div class="chart-tip hidden" id="chartTip" role="status"></div>`;
  const conEscala = opts.lim != null || !!opts.banda;
  leg.innerHTML = (series.length > 1 ? series.map((s, i) => `<button type="button" class="leg${i === foco ? " on" : ""}${foco >= 0 && i !== foco ? " tenue" : ""}" data-n="${i}" aria-pressed="${i === foco}"><i style="background:${s.color}"></i>${esc(s.name)}${s.dash?" (punteada)":""}</button>`).join("") : "")
    + (conEscala ? `<button type="button" class="leg esc" id="legEsc" aria-pressed="${escalaAjustada}" title="Ajustar el eje a los datos">${escalaAjustada ? "Escala: ajustada a los datos" : "Escala: con límite"}</button>` : "");
  let det = $("#chartDet");
  if (!det){ det = document.createElement("div"); det.id = "chartDet"; det.className = "chart-det"; leg.after(det); }
  detalleSerie(det, series[foco], opts);
  if (!leg.dataset.click){
    leg.dataset.click = "1";
    leg.addEventListener("click", ev => {
      const b = ev.target.closest("button.leg"); if (!b || !graficaActual) return;
      if (b.id === "legEsc") escalaAjustada = !escalaAjustada;
      else { const n = graficaActual.series[+b.dataset.n]?.name; focoNombre = focoNombre === n ? null : n; }
      grafica(graficaActual.series, graficaActual.opts);
    });
  }
  if (!box.dataset.tip){
    box.dataset.tip = "1";
    // en PC la ventana cambia de tamaño: se vuelve a dibujar al nuevo ancho
    let t = null, w = box.clientWidth;
    addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => {
      if (graficaActual && box.clientWidth && Math.abs(box.clientWidth - w) > 20){ w = box.clientWidth; grafica(graficaActual.series, graficaActual.opts); }
    }, 200); });
    box.addEventListener("click", ev => {
      const tip = $("#chartTip"); if (!tip || ev.target.closest("#chartTip")) return;
      const h = ev.target.closest("circle.hit");
      if (!h){ tip.classList.add("hidden"); return; }
      const {series, opts} = graficaActual, si = +h.dataset.s, s = series[si], p = s.pts[+h.dataset.i];
      // tocar un punto de otra serie la resalta; se redibuja y el globo se muestra sobre el punto nuevo
      if (series.length > 1 && focoNombre !== s.name){
        focoNombre = s.name; grafica(series, opts);
        const n = $(`#chartBox circle.hit[data-s="${si}"][data-i="${h.dataset.i}"]`); if (n) n.dispatchEvent(new MouseEvent("click", {bubbles:true}));
        return;
      }
      const mal = opts.fuera && opts.fuera(p.v);
      tip.innerHTML = `<b>${esc(s.name)}</b> · ${fdate(p.t)}<br><span class="v">${opts.fmt(p.v)}</span>${mal ? ` <span class="mal">⚠ fuera de límite</span>` : ""}${p.foto ? ` <button class="linkbtn" data-foto="${esc(p.id)}">Ver foto</button>` : ""}`;
      const r = box.getBoundingClientRect(), c = h.getBoundingClientRect();
      tip.classList.remove("hidden");
      const x = Math.min(Math.max(c.left + c.width/2 - r.left - tip.offsetWidth/2, 0), r.width - tip.offsetWidth);
      const yArriba = c.top - r.top - tip.offsetHeight - 4;
      tip.style.left = x + "px"; tip.style.top = (yArriba >= 0 ? yArriba : c.bottom - r.top + 4) + "px";
      document.querySelectorAll(`#chartDet tr.sel`).forEach(x => x.classList.remove("sel"));
      const fila = $(`#chartDet tr[data-i="${h.dataset.i}"]`); if (fila) fila.classList.add("sel");
    });
  }
}
/* Datos de la serie resaltada, del más reciente al más antiguo: fecha, valor y cambio contra el punto anterior. */
function detalleSerie(det, s, opts, todos = false){
  if (!s){ det.innerHTML = ""; return; }
  const pts = s.pts.map((p, i) => ({...p, i})).reverse(), N = 30, ver = todos ? pts : pts.slice(0, N);
  const vs = s.pts.map(p => p.v), prom = vs.reduce((a, b) => a + b, 0) / (vs.length || 1);
  det.innerHTML = `<div class="det-hd"><b><i style="background:${s.color}"></i>${esc(s.name)}</b> · ${s.pts.length} punto(s) · mín. ${opts.fmt(Math.min(...vs))} · prom. ${opts.fmt(prom)} · máx. ${opts.fmt(Math.max(...vs))}</div>
    <div class="tw"><table><thead><tr><th>Fecha</th><th>Valor</th><th>Cambio</th><th></th></tr></thead><tbody>${ver.map(p => {
      const a = s.pts[p.i - 1], d = a ? p.v - a.v : null, mal = opts.fuera && opts.fuera(p.v);
      return `<tr data-i="${p.i}"><td>${fdate(p.t)}</td><td${mal ? ' class="mal"' : ""}>${opts.fmt(p.v)}${mal ? " ⚠" : ""}</td><td class="muted">${d == null ? "—" : (d > 0 ? "+" : d < 0 ? "−" : "") + opts.fmt(Math.abs(d))}</td><td>${p.foto ? `<button class="linkbtn" data-foto="${esc(p.id)}">Foto</button>` : ""}</td></tr>`;
    }).join("")}</tbody></table></div>${!todos && pts.length > N ? `<button type="button" class="linkbtn" id="detTodos">Ver los ${pts.length} puntos</button>` : ""}`;
  const b = det.querySelector("#detTodos"); if (b) b.onclick = () => detalleSerie(det, s, opts, true);
}

/* ================= informe ================= */
/* Impresión común de los informes: sin recuadro, sin renglones partidos y valores fuera de límite en rojo. */
const CSS_IMPRESION = `
.rep .mal{color:#a3330b;font-weight:700}
.rep table.anexo{font-size:11px}.rep table.anexo td,.rep table.anexo th{white-space:nowrap;padding:3px 5px}
.rep h2.anexo{break-before:page}
.rep .hd img.logo{max-height:56px;max-width:180px;object-fit:contain;align-self:center}
@media print{.rep{border:0!important;padding:0!important;border-radius:0!important}.rep .tw{overflow:visible}
  .rep tr,.rep .bloque,.rep .kpi,.rep figure,.rep .firma{break-inside:avoid}.rep h2{break-after:avoid}}`;
/* Pie de cada hoja impresa: nombre del informe y "Página X de Y" (márgenes de página de CSS).
   Arriba van cajas vacías: así Chrome no pone su encabezado (fecha, hora y título de la página) aunque
   la opción «Encabezados y pies de página» del diálogo de impresión esté activada. */
const piePagina = (texto, horizontal = false) => `@page{size:letter${horizontal ? " landscape" : ""};margin:12mm 12mm 16mm;
  @top-left{content:""}@top-center{content:""}@top-right{content:""}
  @bottom-left{content:"${String(texto).replace(/[<>"\\\n]/g, "")}";font:9px system-ui,sans-serif;color:#6a7784}
  @bottom-right{content:"Página " counter(page) " de " counter(pages);font:9px system-ui,sans-serif;color:#6a7784}}`;
function cssInforme(css){ const st = document.createElement("style"); st.textContent = css + CSS_IMPRESION; document.head.append(st); }
const docInforme = (titulo, css, html, pie = titulo, horizontal = false) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titulo)}</title><style>body{margin:0;padding:12px;background:#eef1f4}${css}${CSS_IMPRESION}@media print{body{background:#fff;padding:0}}${piePagina(pie, horizontal)}</style></head><body>${html}</body></html>`;
/* Fotos que no se pudieron cargar en el último informe; accionesInforme las avisa. */
let fotosFaltantes = [];
/* Carga las fotos [{id, alt, pie}] y devuelve las <figure> del informe. Las que no están en el teléfono se bajan
   del servidor de dos en dos y con reintentos: pedirlas todas a la vez hacía que Apps Script rechazara varias
   y el informe salía con unas fotos sí y otras no. */
async function figurasInforme(fotos, lista){
  const urls = new Array(lista.length).fill(null), st = $("#repStatus");
  let sig = 0, hechas = 0, fallidas = 0;
  const una = async f => {
    for (let k = 0; k < 3; k++){
      const b = await fotos.get(f.id);
      if (b) return blobToDataURL(b);
      // sin servidor o sin señal no tiene caso insistir; tras dos fotos perdidas, las demás se intentan una sola vez
      if (!fotos.remoto || navigator.onLine === false || fallidas >= 2) break;
      await new Promise(r => setTimeout(r, 1500 * (k + 1)));
    }
    fallidas++;
    return null;
  };
  const trabajador = async () => {
    while (sig < lista.length){
      const i = sig++;
      urls[i] = await una(lista[i]);
      hechas++; if (st && lista.length > 1) estado(st, `Preparando fotos: ${hechas} de ${lista.length}…`);
    }
  };
  await Promise.all([trabajador(), trabajador()]);
  fotosFaltantes.push(...lista.filter((f, i) => !urls[i]).map(f => f.pie));
  return lista.map((f, i) => urls[i] ? `<figure><img src="${urls[i]}" alt="${esc(f.alt)}"><figcaption>${esc(f.pie)}</figcaption></figure>` : "").join("");
}
/* Botones del informe. generar() devuelve {html, texto, doc} o null si no hay lecturas. */
/* Logo de la empresa para los informes: se elige en la pantalla de inicio y lo usan todas las bitácoras. */
const LOGO = "bitacoras-logo";
const logo = () => { try{ return localStorage.getItem(LOGO) || ""; }catch{ return ""; } };
const conLogo = html => { const l = logo(); return l ? html.replace('<div class="hd">', `<div class="hd"><img class="logo" src="${l}" alt="Logo">`) : html; };
/* Anexo con los datos tal como se capturaron (sin cálculos ni redondeo), para quien pide los datos en bruto.
   d = {head, filas} como el CSV; ident: columnas que se repiten en cada tabla (fecha, equipo…); cols: columnas
   capturadas, en orden; etiquetas: nombre legible de cada columna. Las columnas vacías en todas las lecturas se omiten
   y el resto se reparte en tablas angostas para que quepan en la hoja carta. */
function anexoDatos(d, {ident, cols, etiquetas = {}, porTabla = 7}){
  const ix = n => d.head.indexOf(n), et = n => etiquetas[n] || n;
  const vacia = v => v == null || v === "";
  const iId = ident.map(ix).filter(i => i >= 0);
  const iCols = cols.map(ix).filter(i => i >= 0 && d.filas.some(f => !vacia(f[i])));
  const val = v => vacia(v) ? "—" : esc(String(v));
  let h = `<h2 class="anexo">Anexo: datos capturados</h2><p style="margin:4px 0;color:#6a7784;font-size:12px">${d.filas.length} lectura(s) tal como se capturaron, sin cálculos ni redondeo; «—» = campo sin captura. Los mismos datos, con los cálculos, salen en «Datos del informe (CSV)».</p>`;
  for (let k = 0; k < iCols.length; k += porTabla){
    const parte = iCols.slice(k, k + porTabla);
    h += `<div class="tw"><table class="anexo"><tr>${[...iId, ...parte].map(i => `<th>${esc(et(d.head[i]))}</th>`).join("")}</tr>${d.filas.map(f => `<tr>${[...iId, ...parte].map(i => `<td>${val(f[i])}</td>`).join("")}</tr>`).join("")}</table></div>`;
  }
  return h;
}
/* anexo(lecturas) → {head, filas, ident, cols, etiquetas}: si la página lo da y generar() devuelve rep.lecturas,
   la casilla #repAnexo agrega el anexo y aparece el botón «Datos del informe (CSV)». */
function accionesInforme({generar, guardarDatos, vacio, archivo, titulo, anexo}){
  let rep = null;
  $("#repGen").onclick = async () => {
    const st = $("#repStatus"); estado(st, "Generando…");
    $("#repGen").disabled = true;
    try{
      guardarDatos();
      fotosFaltantes = [];
      rep = await generar();
      if (rep && anexo && rep.lecturas?.length){
        const a = anexo([...rep.lecturas].sort((x, y) => new Date(x.ts) - new Date(y.ts)));
        rep.csv = a;
        if ($("#repAnexo")?.checked){
          const ax = anexoDatos(a, a), viejo = rep.html, nuevo = viejo.replace(/<\/div>\s*$/, () => ax + "</div>");
          rep.html = nuevo; rep.doc = rep.doc.replace(viejo, () => nuevo);
        }
      }
      if (rep){ rep.html = conLogo(rep.html); rep.doc = conLogo(rep.doc); }
      if (!rep){ estado(st, typeof vacio==="function" ? vacio() : vacio, true); $("#rep").innerHTML=""; $("#repAcc").classList.add("hidden"); return; }
      $("#rep").innerHTML = rep.html; $("#repAcc").classList.remove("hidden");
      let pp = $("#repPagina"); if (!pp){ pp = document.createElement("style"); pp.id = "repPagina"; document.head.append(pp); }
      pp.textContent = piePagina(rep.pie || titulo, rep.horizontal);
      $("#repShare").classList.toggle("hidden", !navigator.share);
      const nf = fotosFaltantes.length;
      estado(st, nf ? `Informe listo, pero ${nf === 1 ? "falta 1 foto que no se pudo bajar" : `faltan ${nf} fotos que no se pudieron bajar`} del servidor${nf <= 3 ? ` (${fotosFaltantes.join("; ")})` : ""}. Revisa la señal y toca «Generar informe» otra vez.` : "Informe listo.", !!nf);
    }catch{ estado(st, "No se pudo generar el informe.", true); }
    finally{ $("#repGen").disabled = false; }
  };
  if (anexo && !$("#repCsv")){
    const b = document.createElement("button"); b.className = "btn"; b.id = "repCsv"; b.type = "button"; b.textContent = "Datos del informe (CSV)";
    $("#repHtml").after(b);
  }
  if ($("#repCsv")) $("#repCsv").onclick = () => { if (rep?.csv) descargarCSV(`${archivo}_datos_${stamp()}_${horaArchivo()}.csv`, rep.csv.head, rep.csv.filas); };
  $("#repPrint").onclick = () => window.print();
  $("#repHtml").onclick = () => download(`${archivo}_${stamp()}_${horaArchivo()}.html`, rep.doc, "text/html;charset=utf-8");
  $("#repShare").onclick = async () => { try{ await navigator.share({title:titulo, text:rep.texto}); }catch{} };
  $("#repCopy").onclick = async () => {
    const st = $("#repStatus");
    try{ await navigator.clipboard.writeText(rep.texto); estado(st, "Resumen copiado. Pégalo en WhatsApp o en un correo."); }
    catch{
      const t = document.createElement("textarea"); t.value = rep.texto; document.body.append(t); t.select();
      const ok = document.execCommand && document.execCommand("copy"); t.remove();
      if (ok) estado(st, "Resumen copiado."); else estado(st, "No se pudo copiar automáticamente.", true);
    }
  };
}

/* ================= protección de datos ================= */
/* Fecha de creación codificada en el id (base 36 tras la letra inicial). */
const creado = r => { const n = parseInt(String(r.id||"").slice(1,9), 36); return isFinite(n) ? n : +new Date(r.ts); };
function respaldo({lecturas, cfg, persist, unidad = "lectura(s)"}){
  function aviso(){
    const L = lecturas(), P = cfg(), w = $("#bakWarn"); const lb = P.lastBackup ? +new Date(P.lastBackup) : 0;
    let pend = 0; for (const r of L) if (creado(r) > lb) pend++;
    const dias = lb ? Math.floor((Date.now()-lb)/86400000) : null;
    $("#lastBak").textContent = lb ? `Último respaldo: ${fdate(P.lastBackup)} (hace ${dias} día(s)). ${pend} ${unidad} nuevas desde entonces.` : "Aún no has descargado ningún respaldo.";
    if (!L.length || (lb && dias < 7 && pend < 30)){ w.classList.add("hidden"); return; }
    w.innerHTML = `${lb ? `Último respaldo hace ${dias} día(s)` : "Nunca has descargado un respaldo"}: ${pend} ${unidad} solo existen en este teléfono. <button class="linkbtn" id="bakNow">Respaldar ahora</button>`;
    w.classList.remove("hidden"); $("#bakNow").onclick = () => $("#bakBtn").click();
  }
  return {
    aviso,
    marcar(){ cfg().lastBackup = new Date().toISOString(); persist(); aviso(); },
    ronda(st){
      const b = document.createElement("button"); b.className = "btn"; b.style.marginTop = "8px"; b.textContent = "Ronda completa: descargar respaldo";
      b.onclick = () => { $("#bakBtn").click(); b.remove(); };
      st.append(document.createElement("br"), b);
    }
  };
}
async function renderUso(texto){
  try{ const e = await navigator.storage?.estimate?.(); if (e?.usage) texto += ` Espacio usado: ${(e.usage/1048576).toFixed(1)} MB.`; }catch{}
  $("#usage").textContent = texto;
}

/* Registra el modo sin señal y avisa cuando llega una versión nueva. Una app instalada que se
   reanuda no vuelve a cargar la página, así que también se busca versión al volver a ella. */
function vigilarVersion(){
  const sw = navigator.serviceWorker, habia = !!sw.controller;
  sw.register("sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(()=>{}); });
  }).catch(()=>{});
  sw.addEventListener("controllerchange", () => {
    if (!habia || document.getElementById("versionNueva")) return;
    const d = document.createElement("div"); d.id = "versionNueva"; d.className = "version-nueva noprint";
    d.innerHTML = `<span>Hay una versión nueva de la app.</span><button class="btn" type="button">Actualizar</button>`;
    d.querySelector("button").onclick = () => location.reload();
    document.body.append(d);
  });
}

/* Revisa almacenamiento, registra el modo sin señal y muestra los avisos en #storeNote. */
async function revisarEntorno({lsOk, persist, fotos, sinFotos}){
  const notes = [], pr = location.protocol;
  if (pr === "file:" || pr === "content:") notes.push("Estás usando la app como archivo local. Los datos quedan ligados a esta dirección exacta: si la abres por otro camino (WhatsApp, Drive, otra carpeta) aparecerá vacía. Usa la versión publicada o respalda al terminar cada ronda.");
  if ("serviceWorker" in navigator && (pr === "https:" || location.hostname === "localhost")) vigilarVersion();
  if (!lsOk || !persist()) notes.push("Este navegador no permite guardar datos al abrir el archivo así: la información se perderá al cerrar.");
  const db = await fotos.ready;
  if (!db) notes.push(sinFotos);
  else { try{ await fotos.put("__prueba__", new Blob(["x"],{type:"text/plain"})); await fotos.del("__prueba__"); }catch{ notes.push("El almacenamiento de fotos de este navegador falló la prueba de escritura. Las fotos podrían no guardarse."); } }
  if (notes.length){ const n=$("#storeNote"); n.innerHTML = notes.map(esc).join("<br>"); n.classList.remove("hidden"); }
  try{ navigator.storage?.persist?.(); }catch{}
}

/* Aviso fijo cuando el teléfono no pudo guardar (almacenamiento lleno o bloqueado): así no se pierde nada en silencio,
   aunque el cambio venga de un borrado, de los ajustes o de lo que llega del equipo. */
function falloGuardado(){
  let d = document.querySelector(".fallo-guardado");
  if (!d){
    d = document.createElement("div"); d.className = "fallo-guardado"; d.setAttribute("role", "alert");
    d.innerHTML = `<b>No se pudo guardar en este teléfono.</b> El almacenamiento está lleno o bloqueado: descarga un respaldo (Ajustes) y libera espacio. <button type="button" class="linkbtn">Cerrar</button>`;
    d.querySelector("button").onclick = () => d.remove();
    document.body.append(d);
  }
}
function avisoBorrador(){ const n=$("#draftNote"); n.textContent="Se recuperó la captura que tenías en proceso."; n.classList.remove("hidden"); setTimeout(()=>n.classList.add("hidden"),6000); }
const nuevoId = letra => letra + Date.now().toString(36) + Math.random().toString(36).slice(2,6);

/* ================= compartir con el equipo (Google Sheets) =================
   Las lecturas se guardan primero en el teléfono; cuando hay señal se suben al script de
   Google Apps Script (apps-script/Codigo.gs) y se bajan las que capturaron los demás.
   Marcas locales: r.srv (lectura ya en la hoja), r.fotoSrv (foto ya en Drive),
   e.srvUpd (versión del equipo que ya está en la hoja). */
const SYNC_CFG = "bitacoras-sync";
const leerLS = (k, def) => { try{ return {...def, ...JSON.parse(localStorage.getItem(k) || "{}")}; }catch{ return {...def}; } };
const escribirLS = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} };
/* autor, rol y captura los manda el script según la clave personal (no se escriben a mano). */
const syncConfig = () => leerLS(SYNC_CFG, {url:"", clave:"", autor:"", rol:"", captura:true});
const ROL_TXT = {admin:"administrador", captura:"captura", lectura:"solo lectura"};
/* Bitácoras compartidas y lo que cada una guarda en el teléfono (para borrarlo si el administrador le quita el acceso). */
const BITACORAS = {
  ups:           {nombre:"UPS",                pagina:"ups.html",           ls:["bitacora-ups-standalone-v1", "bitacora-ups-standalone-v1-borrador"], idb:["bitacora-ups-fotos"]},
  interruptores: {nombre:"Interruptores",      pagina:"interruptores.html", ls:["bitacora-interruptores-v1", "bitacora-interruptores-v1-borrador"], idb:["bitacora-interruptores-fotos"]},
  calidad:       {nombre:"Calidad",            pagina:"calidad.html",       ls:["bitacora-calidad-v1", "bitacora-calidad-v1-borrador"], idb:["bitacora-calidad-fotos"]},
  baterias:      {nombre:"Baterías",           pagina:"baterias.html",      ls:["bitacora-baterias-v1", "bitacora-baterias-cfg", "bitacora-baterias-reemplazos"], idb:["bitacora-baterias", "bitacora-baterias-fotos"]},
  notas:         {nombre:"Notas y reportes",   pagina:"notas.html",         ls:["bitacora-notas-v1", "bitacora-notas-v1-borrador"], idb:["bitacora-notas-fotos"]}
};
const NIVEL_TXT = {no:"sin acceso", ver:"solo ve", captura:"captura"};
/* Nivel de esta persona en una bitácora según lo último que dijo el script: "no", "ver" o "captura".
   Sin conectar, todo es del teléfono y se puede capturar. */
function nivelEn(b){
  const c = syncConfig();
  if (!(c.url && c.clave)) return "captura";
  if (c.rol === "admin") return "captura";
  const n = (c.bitacoras || {})[b];
  return n === "no" || n === "ver" || n === "captura" ? n : (c.captura === false ? "ver" : "captura");
}
/* Borra del teléfono todo lo de una bitácora: lecturas, borrador, estado de sincronización y fotos. */
function purgar(b){
  const d = BITACORAS[b]; if (!d) return;
  [...d.ls, "bitacoras-sync-" + b].forEach(k => { try{ localStorage.removeItem(k); }catch{} });
  d.idb.forEach(n => { try{ indexedDB.deleteDatabase(n); }catch{} });
}
/* Aplica los accesos guardados: borra los datos de las bitácoras sin acceso. Devuelve las que se borraron. */
function aplicarAccesos(){
  const c = syncConfig(); if (!(c.url && c.clave) || c.rol === "admin") return [];
  return Object.keys(BITACORAS).filter(b => nivelEn(b) === "no").map(b => { purgar(b); return b; });
}
const blobAB64 = b => blobToDataURL(b).then(u => { if (!u) throw new Error("foto"); return u.slice(u.indexOf(",")+1); });
const b64ABytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const sinLocales = (o, ...k) => { const c = {...o}; k.forEach(x => delete c[x]); return c; };
function haceTxt(iso){
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? "hace un momento" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m/60)} h` : `el ${fdate(iso)}`;
}
/* Sin encabezado Content-Type la solicitud es "simple" y Apps Script la acepta sin CORS previo. */
async function llamarScript(cfg, cuerpo){
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 90000);
  let r;
  try{ r = await fetch(cfg.url, {method:"POST", body:JSON.stringify({...cuerpo, clave:cfg.clave}), signal:ctl.signal}); }
  catch{ throw new Error(navigator.onLine === false ? "Sin conexión: se subirán al volver la señal." : "No se pudo contactar el script. Revisa la dirección o la señal."); }
  finally{ clearTimeout(t); }
  let o; try{ o = await r.json(); }catch{ throw new Error("La dirección no responde como el script de las bitácoras. Revisa que el acceso sea \"Cualquier persona\"."); }
  // un script anterior a esta bitácora no la conoce: hay que pegar el Codigo.gs nuevo en la hoja
  if (!o.ok){
    const e = new Error(o.error === "Bitácora desconocida." ? "El script de la hoja es de una versión anterior: pega el apps-script/Codigo.gs nuevo y publica una nueva versión (GUIA.md, «Si cambias el script»)." : o.error || "Error del script.");
    e.usuario = o.usuario; e.sinAcceso = !!o.sinAcceso;
    throw e;
  }
  return o;
}

/* o: {bitacora, fotos, lecturas(), setLecturas(arr), fila(r), alCambiar(), migrar?(r),
       equipos?(), setEquipos?(arr), filaEquipo?(e), editable?, imagenes?(r)}
   editable: los registros se pueden corregir después de guardados (r.upd = hora del último cambio; r.srvUpd = la
   versión que ya está en la hoja). imagenes(r): claves de varias fotos por registro (notas: fotos y firmas); las que
   ya están en Drive se anotan en r.imgSrv. */
function compartir(o){
  const KEY = "bitacoras-sync-" + o.bitacora;
  const st = leerLS(KEY, {url:"", cursor:0, borrar:[], borrarEq:[], ultima:null});
  const guardarSt = () => escribirLS(KEY, st);
  let enCurso = null, otraVez = false, error = "", rechazos = 0;
  const activo = () => { const c = syncConfig(); return !!(c.url && c.clave); };
  const nivel = () => nivelEn(o.bitacora);
  const puedeSubir = () => nivel() === "captura";
  /* Borrar o corregir un registro compartido: solo quien lo capturó o el administrador (el script también lo revisa). */
  const puede = r => { const c = syncConfig(); return !activo() || c.rol === "admin" || !r?.autor || r.autor === c.autor; };
  /* Solo lectura: se ocultan los botones de guardar y queda una nota en su lugar. */
  function aplicarModo(){
    const lect = activo() && !puedeSubir();
    document.body.classList.toggle("solo-lectura", lect);
    ["#saveBtn", "#eqSave"].forEach(sel => {
      const b = $(sel); if (!b) return;
      let n = b.parentElement.querySelector(".nota-lectura");
      if (!n){ n = document.createElement("span"); n.className = "nota-lectura muted"; n.textContent = "En esta bitácora solo puedes consultar: el administrador no te ha dado captura."; b.after(n); }
    });
  }
  /* El script dice quién eres en cada respuesta: si el administrador cambió tu acceso, se aplica aquí. */
  function recordarUsuario(u){
    if (!u || !activo()) return;
    const c = syncConfig(), bit = u.bitacoras || c.bitacoras;
    if (c.autor === u.nombre && c.rol === u.rol && c.captura === u.captura && JSON.stringify(c.bitacoras) === JSON.stringify(bit)) return;
    escribirLS(SYNC_CFG, {...c, autor:u.nombre, rol:u.rol, captura:u.captura, ...(bit ? {bitacoras:bit} : {})});
    if (revisarAcceso()) return;
    aplicarModo(); pintarUsuario();
  }
  /* Sin acceso a esta bitácora: se borran sus datos del teléfono y se vuelve al inicio. Devuelve true si fue así. */
  let sinAcceso = false;
  function revisarAcceso(){
    aplicarAccesos();
    if (nivel() !== "no") return false;
    if (!sinAcceso){
      sinAcceso = true;
      const d = document.createElement("div"); d.className = "sin-acceso";
      d.innerHTML = `<div class="card"><h2>Sin acceso</h2><p>El administrador no te ha dado acceso a <b>${esc(BITACORAS[o.bitacora]?.nombre || o.bitacora)}</b>. Sus datos se borraron de este teléfono.</p><a class="btn" href="index.html">Ir al inicio</a></div>`;
      document.body.append(d); document.body.classList.add("bloqueada");
      setTimeout(() => location.replace("index.html"), 2500);
    }
    return true;
  }

  o.fotos.remoto = async id => {
    const cfg = syncConfig(); if (!activo()) return null;
    try{
      const r = await llamarScript(cfg, {accion:"foto", bitacora:o.bitacora, id});
      const b = new Blob([b64ABytes(r.b64)], {type:r.tipo || "image/jpeg"});
      try{ await o.fotos.put(id, b); }catch{}
      o.fotos.error = "";
      return b;
    }catch(e){
      // por qué no se pudo: lo muestra el visor al tocar la foto
      o.fotos.error = navigator.onLine === false ? "Sin señal: la foto se bajará cuando vuelva."
        : /todavía no está en Drive/.test(e.message) ? "Esta foto todavía no está en Drive: quien la capturó debe abrir la app con señal para terminar de subirla."
        : "No se pudo bajar la foto del servidor. Inténtalo de nuevo en un momento.";
      return null;
    }
  };

  const porSubir = r => !r.srv || (!!o.editable && (r.srvUpd || 0) !== (r.upd || 0));
  const imgFaltan = r => o.imagenes ? o.imagenes(r).filter(k => !(r.imgSrv || []).includes(k)) : [];
  const pendientes = () => {
    if (!puedeSubir()) return 0;
    let n = 0; for (const r of o.lecturas()) if (porSubir(r) || (r.foto && !r.fotoSrv) || imgFaltan(r).length) n++;
    return n + st.borrar.length;
  };

  function estadoUI(){
    const bar = $("#syncBar"), sts = $("#syStatus");
    if (!activo()){
      bar?.classList.add("hidden");
      if (sts) estado(sts, "No conectada: las lecturas solo están en este teléfono.");
      return;
    }
    const pend = pendientes();
    const txt = enCurso ? "Sincronizando…"
      : error ? `${error}${pend ? ` ${pend} cambio(s) por subir.` : ""}`
      : `Compartida con el equipo${st.ultima ? ", actualizada " + haceTxt(st.ultima) : ""}${pend ? ` · ${pend} por subir` : ""}${puedeSubir() ? "" : " · solo lectura"}`;
    if (bar){ bar.textContent = "☁ " + txt; bar.classList.toggle("warn", !!error && !enCurso); bar.classList.remove("hidden"); }
    if (sts) estado(sts, txt, !!error && !enCurso);
  }

  /* Al cambiar de hoja, todo se vuelve a subir a la nueva. */
  function cambioDeHoja(url){
    for (const r of o.lecturas()){ delete r.srv; delete r.fotoSrv; delete r.srvUpd; delete r.imgSrv; }
    if (o.equipos) for (const e of o.equipos()) delete e.srvUpd;
    Object.assign(st, {url, cursor:0, borrar:[], borrarEq:[], ultima:null});
  }

  function aplicar(res){
    let cambio = false;
    if (o.equipos){
      const remap = res.remap || {};
      if (Object.keys(remap).length){
        // otro usuario ya había registrado ese identificador: se usa el suyo
        o.setEquipos(o.equipos().filter(e => !remap[e.id]));
        for (const r of o.lecturas()) if (remap[r.eq]) r.eq = remap[r.eq];
        cambio = true;
      }
      const porId = new Map(o.equipos().map(e => [e.id, e])), quitar = new Set();
      for (const x of res.equipos || []){
        if (typeof x.id !== "string" || !x.datos) continue;
        const loc = porId.get(x.id);
        if (x.borrado){ if (loc) quitar.add(x.id); continue; }
        if (st.borrarEq.includes(x.id)) continue;
        x.datos = {...x.datos, id:x.id, tag:String(x.datos.tag ?? ""), in:num(x.datos.in)};
        const upd = x.datos.upd || 0, autor = x.autor || loc?.autor;
        if (!loc){ o.equipos().push({...x.datos, srvUpd:upd, ...(autor ? {autor} : {})}); cambio = true; }
        else if (upd > (loc.upd || 0)){ Object.assign(loc, x.datos, {srvUpd:upd}, autor ? {autor} : {}); cambio = true; }
        else { if (upd === (loc.upd || 0)) loc.srvUpd = upd; if (autor && loc.autor !== autor){ loc.autor = autor; cambio = true; } }
      }
      if (quitar.size){
        o.setEquipos(o.equipos().filter(e => !quitar.has(e.id)));
        o.setLecturas(o.lecturas().filter(r => !quitar.has(r.eq)));
        cambio = true;
      }
    }
    const L = o.lecturas(), porId = new Map(L.map(r => [r.id, r])), quitar = new Set();
    // correcciones que el script no aceptó (el registro es de otra persona): se vuelve a la versión de la hoja
    const forzar = new Set(res.rechazados || []);
    rechazos += forzar.size + (res.rechazadosEq || []).length;
    for (const x of res.lecturas || []){
      if (typeof x.id !== "string" || !x.datos) continue;
      const loc = porId.get(x.id);
      if (x.borrado){ if (loc){ quitar.add(x.id); if (loc.foto) o.fotos.del(x.id); } continue; }
      if (loc && o.editable && ((x.datos.upd || 0) > (loc.upd || 0) || forzar.has(x.id))){
        // otra persona corrigió el registro: se toma su versión
        for (const k of Object.keys(loc)) delete loc[k];
        Object.assign(loc, x.datos, {id:x.id, srv:true, srvUpd:x.datos.upd || 0});
        if (o.imagenes) loc.imgSrv = o.imagenes(loc);
        if (x.autor) loc.autor = x.autor;
        cambio = true; continue;
      }
      if (loc){
        loc.srv = true;
        if (x.foto && !loc.fotoSrv){ loc.foto = true; loc.fotoSrv = true; cambio = true; }
        if (x.autor && !loc.autor){ loc.autor = x.autor; cambio = true; }   // la hoja sabe quién la capturó
        continue;
      }
      if (st.borrar.includes(x.id)) continue;     // la borraste aquí y el borrado aún no se sube
      const t = Date.parse(x.datos.ts); if (isNaN(t)) continue;
      const r = {...x.datos, id:x.id, ts:new Date(t).toISOString(), srv:true, foto:!!x.foto, fotoSrv:!!x.foto};
      if (x.autor && !r.autor) r.autor = x.autor;
      if (o.editable) r.srvUpd = r.upd || 0;
      if (o.imagenes) r.imgSrv = o.imagenes(r);     // las sube quien las capturó; aquí se bajan al usarlas
      L.push(o.migrar ? o.migrar(r) : r); cambio = true;
    }
    if (quitar.size){ o.setLecturas(o.lecturas().filter(r => !quitar.has(r.id))); cambio = true; }
    return cambio;
  }

  async function ronda(){
    const cfg = syncConfig();
    if (st.url !== cfg.url) cambioDeHoja(cfg.url);
    // una vez: volver a leer toda la hoja para completar quién capturó las lecturas que ya estaban aquí
    if (!st.autores){ st.cursor = 0; st.autores = 1; }
    const sube = puedeSubir();
    let pend = sube ? o.lecturas().filter(porSubir) : [], primera = true;
    while (primera || pend.length){
      primera = false;
      const lote = pend.slice(0, 100), versiones = lote.map(r => r.upd || 0), borrar = sube ? st.borrar.slice() : [], borrarEq = sube ? st.borrarEq.slice() : [];
      const eqs = sube && o.equipos ? o.equipos().filter(e => e.srvUpd === undefined || e.srvUpd !== (e.upd || 0)) : [];
      const res = await llamarScript(cfg, {accion:"sync", bitacora:o.bitacora, desde:st.cursor, borrar, borrarEq,
        subir: lote.map(r => ({id:r.id, datos:sinLocales(r, "srv", "fotoSrv", "foto", "srvUpd", "imgSrv"), vista:o.fila(r)})),
        equipos: eqs.map(e => ({id:e.id, datos:sinLocales(e, "srvUpd", "autor"), vista:o.filaEquipo(e)}))});
      recordarUsuario(res.usuario);
      // las capturadas antes de conectar se suben con tu nombre: el teléfono se queda con el mismo
      lote.forEach((r, i) => { r.srv = true; if (o.editable) r.srvUpd = versiones[i]; if (!r.autor && cfg.autor) r.autor = cfg.autor; });
      eqs.forEach(e => { e.srvUpd = e.upd || 0; if (!e.autor && cfg.autor) e.autor = cfg.autor; });
      st.borrar = st.borrar.filter(id => !borrar.includes(id));
      st.borrarEq = st.borrarEq.filter(id => !borrarEq.includes(id));
      const cambio = aplicar(res);
      st.cursor = Math.max(st.cursor, res.cursor || 0); st.ultima = new Date().toISOString();
      guardarSt();
      if (cambio || lote.length || eqs.length) o.alCambiar();
      pend = pend.slice(100);
    }
    // fotos propias que aún no están en Drive
    if (!puedeSubir()) return;
    for (const r of o.lecturas().filter(r => r.srv && r.foto && !r.fotoSrv)){
      const b = await o.fotos.getLocal(r.id); if (!b) continue;
      await llamarScript(cfg, {accion:"subirFoto", bitacora:o.bitacora, id:r.id, tipo:b.type || "image/jpeg", b64:await blobAB64(b)});
      r.fotoSrv = true; o.alCambiar(); estadoUI();
    }
    // varias imágenes por registro
    if (o.imagenes) for (const r of o.lecturas().filter(r => r.srv)){
      for (const k of imgFaltan(r)){
        const b = await o.fotos.getLocal(k); if (!b) continue;
        await llamarScript(cfg, {accion:"subirFoto", bitacora:o.bitacora, id:k, tipo:b.type || "image/jpeg", b64:await blobAB64(b)});
        r.imgSrv = [...(r.imgSrv || []), k]; o.alCambiar(); estadoUI();
      }
    }
  }

  /* Después de sincronizar, baja en segundo plano (una por una) las fotos recientes que capturaron otros, para que
     el informe y el historial las tengan al instante y sin señal. Si una falla se detiene; sigue en la próxima. */
  let precargando = false;
  async function precargarFotos(){
    if (precargando) return;
    precargando = true;
    try{
      const desde = Date.now() - 31 * 86400000;
      for (const r of o.lecturas()){
        if (+new Date(r.ts) < desde) continue;
        if (o.imagenes){
          for (const k of o.imagenes(r)) if (!(await o.fotos.has(k)) && !(await o.fotos.remoto(k))) return;
          continue;
        }
        if (!r.foto || !r.fotoSrv || await o.fotos.has(r.id)) continue;
        if (!(await o.fotos.remoto(r.id))) break;
      }
    }finally{ precargando = false; }
  }

  function sincronizar(){
    if (!activo() || revisarAcceso()) return Promise.resolve();
    if (enCurso){ otraVez = true; return enCurso; }
    enCurso = (async () => {
      try{
        rechazos = 0;
        do { otraVez = false; await ronda(); } while (otraVez);
        error = rechazos ? `${rechazos} cambio(s) no se aplicaron: eran registros de otra persona (solo quien los capturó o el administrador puede borrarlos o corregirlos). Se restauraron como están en la hoja.` : "";
        precargarFotos();
      }catch(e){ error = e.message; if (e.usuario) recordarUsuario(e.usuario); }
      finally{ enCurso = null; estadoUI(); }
    })();
    estadoUI();
    return enCurso;
  }

  /* Tarjeta de Ajustes */
  const card = $("#syncCard");
  function pintarUsuario(){
    const box = $("#syUsuario"); if (!box) return;
    const c = syncConfig();
    box.innerHTML = activo() && c.autor ? `Sesión de <b>${esc(c.autor)}</b> · ${esc(ROL_TXT[c.rol] || c.rol || "")}${c.rol !== "admin" ? ` · en esta bitácora: ${esc(NIVEL_TXT[nivel()])}` : ""}` : "";
    $("#syAdmin")?.classList.toggle("hidden", !(activo() && c.rol === "admin"));
  }
  /* Panel del administrador: acceso y captura de cada persona (el administrador no se puede deshabilitar). */
  async function usuarios(cambio){
    const box = $("#syUsers"), sts = $("#syAdmSt");
    estado(sts, cambio ? "Guardando…" : "Cargando…");
    try{
      const r = await llamarScript(syncConfig(), {accion: cambio ? "acceso" : "usuarios", bitacora:o.bitacora, ...(cambio || {})});
      recordarUsuario(r.usuario);
      const B = Object.keys(BITACORAS);
      box.innerHTML = `<table class="usuarios"><thead><tr><th>Persona</th><th>Acceso</th>${B.map(b => `<th>${esc(BITACORAS[b].nombre)}</th>`).join("")}</tr></thead><tbody>${r.usuarios.map(u => {
        const adm = u.rol === "admin", bit = u.bitacoras || {};
        return `<tr><td><b>${esc(u.nombre)}</b><br><span class="muted">${esc(ROL_TXT[u.rol] || u.rol)}</span></td>
          <td><label><input type="checkbox" data-u="${esc(u.nombre)}" data-k="activo"${u.activo ? " checked" : ""}${adm ? " disabled" : ""}> ${u.activo ? "Sí" : "No"}</label></td>
          ${B.map(b => adm ? `<td class="muted">Todo</td>` : `<td><select data-u="${esc(u.nombre)}" data-b="${b}" aria-label="${esc(u.nombre)} en ${esc(BITACORAS[b].nombre)}"${u.activo ? "" : " disabled"}>${["no", "ver", "captura"].map(n => `<option value="${n}"${(bit[b] || (u.captura ? "captura" : "ver")) === n ? " selected" : ""}>${{no:"—", ver:"Ve", captura:"Captura"}[n]}</option>`).join("")}</select></td>`).join("")}</tr>`; }).join("")}</tbody></table>`;
      estado(sts, cambio ? "Guardado. Se aplica en su siguiente sincronización." : "");
    }catch(e){ estado(sts, e.message, true); }
  }
  if (card){
    const c = syncConfig();
    card.innerHTML = `<p class="muted" style="margin-top:0">Sube tus lecturas a la hoja de Google Sheets del equipo y recibe las de los demás. Sin señal se guardan aquí y se suben cuando vuelve. La configuración aplica a todas las bitácoras.</p>
      <div class="campos">
        <label for="syUrl">Dirección del script (termina en /exec)</label><input class="plain" id="syUrl" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(c.url)}">
        <label for="syClave">Tu clave personal (te la da el administrador)</label><input class="plain clave" id="syClave" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" autocomplete="off" value="${esc(c.clave)}">
      </div>
      <p class="muted" id="syUsuario" style="margin:8px 0 0"></p>
      <div class="row" style="margin-top:12px">
        <button class="btn" id="sySave">Conectar y sincronizar</button>
        <button class="btn sec" id="syOff">Desconectar</button>
      </div>
      <div class="status" id="syStatus"></div>
      <div id="syAdmin" class="hidden" style="margin-top:14px;border-top:1px solid var(--line);padding-top:10px">
        <h3 style="margin:0 0 6px">Usuarios</h3>
        <p class="muted" style="margin:0 0 8px">Elige qué bitácoras ve cada persona: <b>—</b> no la ve, <b>Ve</b> consulta sin guardar, <b>Captura</b> ve y guarda. Tú siempre tienes todo. Los cambios se aplican en su siguiente sincronización. Si le quitas una bitácora, sus datos se borran de su teléfono; lo que ya está en la hoja no se toca.</p>
        <div class="row"><button class="btn sec" id="syVer">Ver usuarios</button><button class="btn sec" id="syTodosNo">Deshabilitar a todos</button><button class="btn sec" id="syTodosSi">Habilitar a todos</button></div>
        <div class="tbl-wrap" id="syUsers" style="margin-top:8px"></div>
        <div class="status" id="syAdmSt"></div>
      </div>`;
    $("#sySave").onclick = async () => {
      const nueva = {url:$("#syUrl").value.trim(), clave:$("#syClave").value.trim()};
      const sts = $("#syStatus");
      if (!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(nueva.url) && !/^http:\/\/localhost[:/]/.test(nueva.url)){ estado(sts, "La dirección debe ser la de la implementación del script: https://script.google.com/macros/s/…/exec", true); return; }
      if (!nueva.clave){ estado(sts, "Escribe tu clave personal.", true); return; }
      estado(sts, "Probando la conexión…"); $("#sySave").disabled = true;
      let r;
      try{ r = await llamarScript(nueva, {accion:"ping", bitacora:o.bitacora}); }
      catch(e){ estado(sts, e.message, true); $("#sySave").disabled = false; return; }
      const u = r.usuario || {};
      escribirLS(SYNC_CFG, {...nueva, autor:u.nombre || "", rol:u.rol || "", captura:u.captura !== false, ...(u.bitacoras ? {bitacoras:u.bitacoras} : {})}); error = "";
      if (revisarAcceso()) return;
      $("#sySave").disabled = false;
      aplicarModo(); pintarUsuario();
      await sincronizar();
    };
    $("#syOff").onclick = () => {
      if (!activo() || !confirm("¿Dejar de compartir en este teléfono? Las lecturas guardadas aquí no se borran.")) return;
      escribirLS(SYNC_CFG, {...syncConfig(), url:"", clave:""}); $("#syUrl").value = ""; $("#syClave").value = ""; aplicarModo(); pintarUsuario(); estadoUI();
    };
    $("#syVer").onclick = () => usuarios();
    $("#syTodosNo").onclick = () => { if (confirm("¿Deshabilitar el acceso de todos menos el tuyo?")) usuarios({nombre:"*", activo:false}); };
    $("#syTodosSi").onclick = () => usuarios({nombre:"*", activo:true});
    $("#syUsers").addEventListener("change", e => {
      const x = e.target.closest("input[data-u]"), s = e.target.closest("select[data-u]");
      if (x) usuarios({nombre:x.dataset.u, [x.dataset.k]:x.checked});
      if (s) usuarios({nombre:s.dataset.u, bitacora:s.dataset.b, nivel:s.value});
    });
    pintarUsuario();
  }
  if (!revisarAcceso()) aplicarModo();
  $("#syncBar")?.addEventListener("click", () => { error = ""; sincronizar(); });

  addEventListener("online", () => sincronizar());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sincronizar(); });
  setInterval(() => { if (document.visibilityState === "visible") sincronizar(); else estadoUI(); }, 120000);

  return {
    sincronizar, estadoUI,
    autor: () => activo() ? syncConfig().autor : undefined,
    puede,
    /* Para los botones de borrar: avisa y devuelve false si el registro es de otra persona. */
    permitido(r, que = "borrarlo"){
      if (puede(r)) return true;
      alert(`Este registro lo capturó ${r.autor}. Solo ${r.autor} o el administrador pueden ${que}.`);
      return false;
    },
    /* Borrados que deben llegar a la hoja (solo si la lectura o el equipo ya estaban ahí). */
    borrada(r){ if (r?.srv && !st.borrar.includes(r.id)){ st.borrar.push(r.id); guardarSt(); } },
    equipoBorrado(e){ if (e?.srvUpd !== undefined && !st.borrarEq.includes(e.id)){ st.borrarEq.push(e.id); guardarSt(); } }
  };
}

/* Botón «Mostrar más» debajo de una tabla larga: dibujar miles de renglones de golpe traba el teléfono.
   total: renglones que hay; mostrados: los que se dibujaron; mas(): dibuja otro bloque. */
function verMas(tbl, total, mostrados, mas){
  let b = tbl.nextElementSibling?.classList.contains("vermas") ? tbl.nextElementSibling : null;
  if (total <= mostrados){ b?.remove(); return; }
  if (!b){ b = document.createElement("button"); b.type = "button"; b.className = "linkbtn vermas"; b.style.marginTop = "8px"; tbl.after(b); }
  b.textContent = `Mostrar ${Math.min(PAGINA, total - mostrados)} más (van ${mostrados} de ${total})`;
  b.onclick = mas;
}
const PAGINA = 200;

return {verMas, PAGINA, LOGO, logo, vigilarVersion, $, esc, num, pct, fx, fdate, isoLocal, nowLocal, stamp, download, descargarCSV, estado,
  fotosDB, capturaFoto, reducir, visorFotos, DRAFT_KEY, pestanas, grafica, svgGrafica, horaCaptura, marcaHora,
  cssInforme, docInforme, figurasInforme, accionesInforme,
  respaldo, renderUso, revisarEntorno, avisoBorrador, falloGuardado, nuevoId, compartir, syncConfig, BITACORAS, nivelEn, aplicarAccesos};
})();
