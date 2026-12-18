/* Servidor de las Bitácoras de inspección en Google Sheets.
   Se pega en la hoja: Extensiones → Apps Script. Instrucciones en GUIA.md, "Compartir con el equipo".

   Cada lectura es un renglón. Las columnas de la izquierda son para leer; las de la derecha
   (rev, id, datos) las usa la app: no las edites ni las borres. Para borrar una lectura,
   hazlo desde la app (Historial → Borrar) para que el borrado llegue a todos los teléfonos. */

/* ===== usuarios =====
   Cada persona tiene su propia clave; la escribe en la app (Ajustes → Compartir con el equipo).
   La hoja registra como "Capturó" el nombre de este cuadro, no lo que cada quien escriba en su teléfono.
   rol: "admin"   = siempre tiene acceso a todo y desde la app administra a los demás.
        "captura" = empieza con «Captura» en todas las bitácoras.
        "lectura" = empieza con «Ve» en todas (solo consulta).
   El rol es el punto de partida: desde la app el administrador habilita o deshabilita a cada persona y elige
   su nivel en cada bitácora (sin acceso, ve o captura), sin tocar el script.
   Claves: largas y distintas (puedes generarlas con la función generarClaves de abajo).
   Para quitarle el acceso a alguien al instante, hazlo desde la app; para sacarlo para siempre,
   borra su renglón o cámbiale la clave y vuelve a implementar. */
const USUARIOS = [
  {nombre:"Iridian", clave:"CAMBIA_CLAVE_IRIDIAN", rol:"admin"},
  {nombre:"Gerardo", clave:"CAMBIA_CLAVE_GERARDO", rol:"lectura"},
  {nombre:"Diana",   clave:"CAMBIA_CLAVE_DIANA",   rol:"captura"},
  {nombre:"Jorge",   clave:"CAMBIA_CLAVE_JORGE",   rol:"captura"},
  {nombre:"Manuel",  clave:"CAMBIA_CLAVE_MANUEL",  rol:"captura"}
];

/* Ejecútala una vez desde el editor (botón Ejecutar) y copia las claves del registro de ejecución al cuadro de arriba. */
function generarClaves(){
  USUARIOS.forEach(u => Logger.log(u.nombre + ": " + Utilities.getUuid().replace(/-/g, "").slice(0, 16)));
}

/* Lo que el administrador cambia desde la app se guarda en las propiedades del script:
   {nombre: {activo:bool, captura:bool, bit:{ups:"no"|"ver"|"captura", …}}}. Sin cambio, cada quien queda activo
   y con el nivel de su rol en todas las bitácoras ("captura", o "ver" para solo lectura). "captura" (sin bitácora)
   es el permiso de versiones anteriores y sigue sirviendo de punto de partida. */
const NIVELES = ["no", "ver", "captura"];
function permisos(){
  try{ return JSON.parse(PropertiesService.getScriptProperties().getProperty("permisos") || "{}"); }catch(err){ return {}; }
}
function estadoDe(u, P){
  const x = (P || permisos())[u.nombre] || {}, bitacoras = {};
  const admin = u.rol === "admin";
  const base = admin || (typeof x.captura === "boolean" ? x.captura : u.rol === "captura") ? "captura" : "ver";
  Object.keys(POR_BITACORA).forEach(b => { bitacoras[b] = admin ? "captura" : NIVELES.indexOf((x.bit || {})[b]) >= 0 ? x.bit[b] : base; });
  return {nombre:u.nombre, rol:u.rol, activo:admin || x.activo !== false, captura:base === "captura", bitacoras};
}
function usuarioDe(clave){
  if (typeof clave !== "string" || clave.length < 8 || /^CAMBIA_CLAVE_/.test(clave)) return null;
  return USUARIOS.find(u => u.clave === clave) || null;
}

const HOJAS = {
  ups: {nombre:"UPS", vista:["Fecha","Rama","Equipo","kW","kVA","Estado","Nota"]},
  interruptores: {nombre:"Interruptores", vista:["Fecha","Interruptor","Tablero","I1 (A)","I2 (A)","I3 (A)","IN (A)","Estado","Nota"]},
  equipos: {nombre:"Equipos interruptores", vista:["Identificador","Tablero","Rama","In (A)","Descripción","Línea base"]},
  calidad: {nombre:"Calidad de energía", vista:["Fecha","Medidor","V L-L (V)","I prom (A)","kW","FP","THD V (%)","THD I (%)","Estado","Nota"]},
  medidores: {nombre:"Medidores calidad", vista:["Identificador","Ubicación","Descripción","V nominal","I nominal (A)","Icc 3F (A)"]},
  baterias: {nombre:"Reemplazos baterías", vista:["Fecha","Banco","Batería","Modelo","Serie","Nota"]},
  resumenes: {nombre:"Baterías por mes", vista:["Identificador","Mes","Banco","Modelo","Estado","Reemplazar","Vigilar","Sin lectura","R mediana (mΩ)","V/celda","Hallazgos"]},
  notas: {nombre:"Notas informativas", vista:["Fecha","Tipo","Título","OT","Sitio","Área","Ubicación","Emitido por","Dirigido a","Conclusiones","Fotos"]}
};
const TECNICAS = ["Capturó","Guardado","Foto","Borrado","rev","id","datos"];
const POR_BITACORA = {ups:"ups", interruptores:"interruptores", calidad:"calidad", baterias:"baterias", notas:"notas"};
/* Bitácoras cuyos registros se pueden corregir después de guardados (gana la versión con "upd" más reciente)
   y que llevan varias imágenes por registro (fotos y firmas), guardadas en Drive con el nombre "<id>~<imagen>". */
const EDITABLES = {notas:true};
const VARIAS_FOTOS = {notas:"Notas informativas"};
/* Bitácoras que comparten su catálogo de equipos, y la pestaña donde va. */
const EQUIPOS_DE = {interruptores:"equipos", calidad:"medidores", baterias:"resumenes"};

function doGet(){
  return json({ok:true, mensaje:"El servidor de las bitácoras está activo. Copia esta dirección en la app (Ajustes → Compartir con el equipo)."});
}

function doPost(e){
  let p;
  try{ p = JSON.parse(e.postData.contents); }catch(err){ return json({ok:false, error:"Solicitud inválida."}); }
  if (USUARIOS.every(u => /^CAMBIA_CLAVE_/.test(u.clave))) return json({ok:false, error:"Falta poner las claves de los usuarios en el script y volver a implementar."});
  const u = usuarioDe(p.clave);
  if (!u){ Utilities.sleep(1500); return json({ok:false, error:"Esa clave no está registrada. Pide tu clave personal al administrador."}); }
  const yo = estadoDe(u);
  if (!yo.activo) return json({ok:false, error:"Tu acceso está deshabilitado. Pide al administrador que lo habilite.", usuario:yo});
  if (!POR_BITACORA[p.bitacora]) return json({ok:false, error:"Bitácora desconocida."});
  const nivel = yo.bitacoras[p.bitacora];
  yo.captura = nivel === "captura";                   // en esta bitácora
  const conUsuario = o => json(Object.assign(o, {usuario:yo}));
  try{
    if (p.accion === "ping") return conUsuario({ok:true});
    if (nivel === "no" && p.accion !== "usuarios" && p.accion !== "acceso")
      return json({ok:false, sinAcceso:true, error:"No tienes acceso a esta bitácora. Pide al administrador que te la habilite.", usuario:yo});
    if (p.accion === "foto") return conUsuario(foto(p));
    if (p.accion === "usuarios" || p.accion === "acceso"){
      if (yo.rol !== "admin") return json({ok:false, error:"Solo el administrador puede cambiar los accesos."});
      if (p.accion === "acceso") cambiarAcceso(p);
      const P = permisos();
      return conUsuario({ok:true, usuarios:USUARIOS.map(x => estadoDe(x, P))});
    }
    // solo lectura: nada se sube ni se borra
    if (!yo.captura && (p.accion === "subirFoto" || (p.subir || []).length || (p.borrar || []).length || (p.equipos || []).length || (p.borrarEq || []).length))
      return json({ok:false, error:"En esta bitácora tu usuario es de solo lectura: no puede subir ni borrar.", usuario:yo});
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try{
      if (p.accion === "sync") return conUsuario(sync(p, yo));
      if (p.accion === "subirFoto") return conUsuario(subirFoto(p));
    }finally{ lock.releaseLock(); }
    return json({ok:false, error:"Acción desconocida."});
  }catch(err){
    return json({ok:false, error:"Error en el script: " + (err && err.message || err)});
  }
}

/* p.nombre: a quién (o "*" para todos menos el administrador); p.activo / p.captura: true o false;
   p.bitacora + p.nivel ("no", "ver" o "captura"): el nivel de esa persona en esa bitácora. */
function cambiarAcceso(p){
  const P = permisos(), quienes = p.nombre === "*" ? USUARIOS.filter(x => x.rol !== "admin") : USUARIOS.filter(x => x.nombre === p.nombre && x.rol !== "admin");
  quienes.forEach(x => {
    const e = P[x.nombre] || {};
    if (typeof p.activo === "boolean") e.activo = p.activo;
    if (typeof p.captura === "boolean") e.captura = p.captura;
    if (POR_BITACORA[p.bitacora] && NIVELES.indexOf(p.nivel) >= 0) e.bit = Object.assign({}, e.bit, {[p.bitacora]:p.nivel});
    P[x.nombre] = e;
  });
  PropertiesService.getScriptProperties().setProperty("permisos", JSON.stringify(P));
}

function json(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ===== hojas ===== */
function abrir(clave){
  const def = HOJAS[clave], ss = SpreadsheetApp.getActiveSpreadsheet();
  const cab = def.vista.concat(TECNICAS);
  let sh = ss.getSheetByName(def.nombre);
  if (!sh){
    sh = ss.insertSheet(def.nombre);
    sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  const head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  const col = {};
  head.forEach((h, i) => { if (h !== "") col[h] = i; });
  cab.forEach(h => {                       // columnas que falten (hoja vieja o editada a mano)
    if (!(h in col)){ const c = sh.getLastColumn() + 1; sh.getRange(1, c).setValue(h).setFontWeight("bold"); col[h] = c - 1; }
  });
  const ancho = Math.max.apply(null, Object.keys(col).map(k => col[k])) + 1;
  const n = sh.getLastRow() - 1;
  const filas = n > 0 ? sh.getRange(2, 1, n, ancho).getValues() : [];
  const porId = new Map();
  filas.forEach((f, i) => { if (f[col.id]) porId.set(String(f[col.id]), i); });
  return {sh, col, ancho, filas, porId};
}
function aFila(H, obj){
  const f = new Array(H.ancho).fill("");
  Object.keys(obj).forEach(k => { if (k in H.col) f[H.col[k]] = obj[k]; });
  return f;
}
function agregar(H, objs){
  if (!objs.length) return;
  const filas = objs.map(o => aFila(H, o));
  H.sh.getRange(H.sh.getLastRow() + 1, 1, filas.length, H.ancho).setValues(filas);
}
function actualizar(H, i, obj){
  Object.keys(obj).forEach(k => { if (k in H.col) H.filas[i][H.col[k]] = obj[k]; });
  H.sh.getRange(i + 2, 1, 1, H.ancho).setValues([H.filas[i]]);
}
function cambios(H, desde){
  const out = [];
  H.filas.forEach(f => {
    if (Number(f[H.col.rev]) <= desde || !f[H.col.id]) return;
    let datos = {};
    try{ datos = JSON.parse(f[H.col.datos] || "{}"); }catch(err){}
    out.push({id:String(f[H.col.id]), datos, borrado:!!f[H.col.Borrado], foto:!!f[H.col.Foto], autor:String(f[H.col["Capturó"]] || "")});
  });
  return out;
}
/* Lo que el teléfono manda para las columnas de lectura. Solo se aceptan las columnas visibles de esa pestaña:
   las técnicas (Capturó, Foto, Borrado, rev, id, datos) las escribe únicamente el script. Un texto que empieza
   con = + - @ se guarda como texto (con ' delante) para que la hoja no lo tome como fórmula. */
function vista(it, clave){
  const src = it.vista && typeof it.vista === "object" ? it.vista : {}, v = {};
  HOJAS[clave].vista.forEach(k => { if (k in src) v[k] = comoTexto(src[k]); });
  if (v.Fecha) v.Fecha = new Date(v.Fecha);
  return v;
}
function comoTexto(x){
  if (x === null || x === undefined) return "";
  if (typeof x === "number" || typeof x === "boolean") return x;
  const t = String(x);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

/* ===== sincronización =====
   rev es un contador global: cada renglón nuevo o cambiado recibe el siguiente número,
   y cada teléfono pide "lo que cambió desde el último rev que vi". */
function sync(p, yo){
  const props = PropertiesService.getScriptProperties();
  let rev = Number(props.getProperty("rev") || 0);
  const ahora = new Date(), remap = {}, autor = yo.nombre, admin = yo.rol === "admin";
  /* Borrar o corregir: solo quien lo capturó o el administrador. Si alguien más lo intenta, el renglón recibe un rev
     nuevo para que su teléfono lo vuelva a recibir tal como está en la hoja. */
  const esSuyo = (T, i) => admin || String(T.filas[i][T.col["Capturó"]] || "") === autor;
  const rechazados = [], rechazadosEq = [];
  const rechazar = (T, i, lista, id) => { rev++; actualizar(T, i, {rev}); lista.push(id); };
  const desde = Number(p.desde || 0);
  let E = null;

  const hojaEq = EQUIPOS_DE[p.bitacora];
  if (hojaEq){
    E = abrir(hojaEq);
    const porTag = new Map();
    E.filas.forEach((f, i) => { if (!f[E.col.Borrado]) porTag.set(String(f[E.col.Identificador]).trim().toLowerCase(), i); });
    const nuevos = [];
    (p.equipos || []).forEach(it => {
      if (!it || !it.id || !it.datos) return;
      const i = E.porId.get(it.id), d = it.datos;
      if (i === undefined){
        const tag = String(d.tag || "").trim().toLowerCase(), j = porTag.get(tag);
        if (j !== undefined){ remap[it.id] = String(E.filas[j][E.col.id]); return; }   // ya registrado por otra persona
        rev++;
        nuevos.push(Object.assign(vista(it, hojaEq), {"Capturó":autor, Guardado:ahora, rev, id:it.id, datos:JSON.stringify(d)}));
        E.porId.set(it.id, -1); porTag.set(tag, -1);
      } else if (i >= 0 && !E.filas[i][E.col.Borrado]){
        let prev = {}; try{ prev = JSON.parse(E.filas[i][E.col.datos] || "{}"); }catch(err){}
        if ((d.upd || 0) > (prev.upd || 0)){
          rev++;
          actualizar(E, i, Object.assign(vista(it, hojaEq), {Guardado:ahora, rev, datos:JSON.stringify(d)}));   // «Capturó» sigue siendo quien lo dio de alta
        }
      }
    });
    agregar(E, nuevos);
    (p.borrarEq || []).forEach(id => {
      const i = E.porId.get(id);
      if (!(i >= 0) || E.filas[i][E.col.Borrado]) return;
      if (!esSuyo(E, i)){ rechazar(E, i, rechazadosEq, id); return; }
      rev++; actualizar(E, i, {Borrado:ahora, rev});
    });
  }

  const clave = POR_BITACORA[p.bitacora], H = abrir(clave);
  const nuevas = [];
  /* Las lecturas de un equipo borrado se pueden borrar aunque sean de otra persona (se borran con su equipo). */
  const eqBorrado = i => {
    if (!E) return false;
    let d = {}; try{ d = JSON.parse(H.filas[i][H.col.datos] || "{}"); }catch(err){}
    const j = d.eq ? E.porId.get(String(d.eq)) : undefined;
    return j >= 0 && !!E.filas[j][E.col.Borrado];
  };
  (p.subir || []).forEach(it => {
    if (!it || !it.id || !it.datos) return;
    if (H.porId.has(it.id)){                                           // una lectura guardada no cambia…
      const i = H.porId.get(it.id);
      if (!EDITABLES[p.bitacora] || i < 0 || H.filas[i][H.col.Borrado]) return;
      let prev = {}; try{ prev = JSON.parse(H.filas[i][H.col.datos] || "{}"); }catch(err){}
      if ((it.datos.upd || 0) > (prev.upd || 0)){                      // …salvo en las editables, si es más reciente
        if (!esSuyo(H, i)){ rechazar(H, i, rechazados, it.id); return; }
        rev++;
        actualizar(H, i, Object.assign(vista(it, clave), {Guardado:ahora, rev, datos:JSON.stringify(it.datos)}));
      }
      return;
    }
    const d = it.datos;
    if (d.eq && remap[d.eq]) d.eq = remap[d.eq];
    rev++;
    nuevas.push(Object.assign(vista(it, clave), {"Capturó":autor, Guardado:ahora, rev, id:it.id, datos:JSON.stringify(d)}));
    H.porId.set(it.id, -1);
  });
  agregar(H, nuevas);
  (p.borrar || []).forEach(id => {
    const i = H.porId.get(id);
    if (!(i >= 0) || H.filas[i][H.col.Borrado]) return;
    if (!esSuyo(H, i) && !eqBorrado(i)){ rechazar(H, i, rechazados, id); return; }
    rev++; actualizar(H, i, {Borrado:ahora, rev});
  });
  props.setProperty("rev", String(rev));

  const res = {ok:true, cursor:rev, remap, rechazados, rechazadosEq, lecturas:cambios(abrir(clave), desde)};
  if (E){
    const E2 = abrir(hojaEq), destinos = new Set(Object.keys(remap).map(k => remap[k]));
    res.equipos = cambios(E2, desde);
    // los equipos a los que se reasignó algo van siempre, aunque el teléfono ya los hubiera visto
    E2.filas.forEach(f => {
      const id = String(f[E2.col.id]);
      if (destinos.has(id) && !res.equipos.some(x => x.id === id)) res.equipos.push(cambios({filas:[f], col:E2.col}, -1)[0]);
    });
  }
  return res;
}

/* ===== fotos en Drive ===== */
function carpeta(){
  const props = PropertiesService.getScriptProperties(), id = props.getProperty("carpeta");
  if (id){ try{ return DriveApp.getFolderById(id); }catch(err){} }
  const c = DriveApp.createFolder("Bitácoras - fotos");
  props.setProperty("carpeta", c.getId());
  return c;
}
/* Carpeta propia dentro de "Bitácoras - fotos" para las bitácoras con varias imágenes por registro. */
function subcarpeta(bitacora){
  const props = PropertiesService.getScriptProperties(), clave = "carpeta-" + bitacora, id = props.getProperty(clave);
  if (id){ try{ return DriveApp.getFolderById(id); }catch(err){} }
  const c = carpeta().createFolder(VARIAS_FOTOS[bitacora]);
  props.setProperty(clave, c.getId());
  return c;
}
function buscarImagen(bitacora, id){
  const c = subcarpeta(bitacora);
  for (const n of [id + ".jpg", id + ".png"]){ const it = c.getFilesByName(n); if (it.hasNext()) return it.next(); }
  return null;
}
function subirImagen(p){
  if (!/^[a-z0-9]+~[a-z0-9]+$/i.test(String(p.id || ""))) return {ok:false, error:"Identificador de imagen inválido."};
  const H = abrir(POR_BITACORA[p.bitacora]), i = H.porId.get(p.id.split("~")[0]);
  if (i === undefined) return {ok:false, error:"El registro todavía no está en la hoja."};
  if (buscarImagen(p.bitacora, p.id)) return {ok:true};
  const png = /png/i.test(p.tipo || "");
  subcarpeta(p.bitacora).createFile(Utilities.newBlob(Utilities.base64Decode(p.b64), png ? "image/png" : "image/jpeg", p.id + (png ? ".png" : ".jpg")));
  if (!H.filas[i][H.col.Foto]) actualizar(H, i, {Foto:subcarpeta(p.bitacora).getUrl()});
  return {ok:true};
}
function subirFoto(p){
  if (VARIAS_FOTOS[p.bitacora]) return subirImagen(p);
  const H = abrir(POR_BITACORA[p.bitacora]), i = H.porId.get(p.id);
  if (i === undefined) return {ok:false, error:"La lectura todavía no está en la hoja."};
  if (H.filas[i][H.col.Foto]) return {ok:true};
  const blob = Utilities.newBlob(Utilities.base64Decode(p.b64), p.tipo || "image/jpeg", p.id + ".jpg");
  const f = carpeta().createFile(blob);
  const props = PropertiesService.getScriptProperties(), rev = Number(props.getProperty("rev") || 0) + 1;
  props.setProperty("rev", String(rev));
  actualizar(H, i, {Foto:f.getUrl(), rev});        // el nuevo rev avisa a los demás que ya hay foto
  return {ok:true};
}
function foto(p){
  if (VARIAS_FOTOS[p.bitacora]){
    const f = /^[a-z0-9]+~[a-z0-9]+$/i.test(String(p.id || "")) ? buscarImagen(p.bitacora, p.id) : null;
    if (!f) return {ok:false, error:"Esa imagen todavía no está en Drive."};
    const b = f.getBlob();
    return {ok:true, tipo:b.getContentType(), b64:Utilities.base64Encode(b.getBytes())};
  }
  const H = abrir(POR_BITACORA[p.bitacora]), i = H.porId.get(p.id);
  const url = i === undefined ? "" : String(H.filas[i][H.col.Foto] || "");
  const m = url.match(/[-\w]{25,}/);
  if (!m) return {ok:false, error:"Esa lectura no tiene foto en Drive."};
  const f = DriveApp.getFileById(m[0]);
  // solo se entregan archivos de la carpeta de fotos, nunca otro archivo del Drive
  const dentro = id => { const it = f.getParents(); while (it.hasNext()) if (it.next().getId() === id) return true; return false; };
  if (!dentro(carpeta().getId())) return {ok:false, error:"Esa foto no está en la carpeta de las bitácoras."};
  const b = f.getBlob();
  return {ok:true, tipo:b.getContentType(), b64:Utilities.base64Encode(b.getBytes())};
}
