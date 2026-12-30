# Publicar las bitácoras en GitHub Pages

Con esto las bitácoras quedan en una dirección fija (por ejemplo `https://tuusuario.github.io/bitacoras/`), se instalan como app en el teléfono, abren sin señal y los datos ya no se pierden al cerrar Chrome.

Lo que se publica es solo el programa. Tus lecturas se guardan en el teléfono y **no se suben al repositorio**. Solo salen del teléfono si activas "Compartir con el equipo" (sección 8), y entonces van a tu hoja de Google Sheets. No subas respaldos (.json) ni CSV al repositorio.

## Qué incluye

- **UPS:** lecturas de carga por rama (A y B) y revisión contra los límites.
- **Interruptores ETU45B:** captura guiada de corrientes y ajustes, línea base y control de cambios.
- **Calidad de energía:** carátula del PowerLogic, revisión contra ANSI C84.1, Código de Red e IEEE 519.
- **Baterías UPS:** lee los CSV de Gexia, marca el estado de cada batería y registra reemplazos.
- **Notas y reportes fotográficos:** formatos de nota informativa y reporte fotográfico con fotos, firmas y PDF.
- **Simuladores:** sincronización generador–red y tablero de transferencia CTOS I (solo aprendizaje, sin datos).
- **Herramientas:** Diagnóstico y Reparar actualización.

Cada bitácora tiene su **Informe** (PDF), excepto Notas y reportes, que se imprimen desde **Vista / PDF**. Todas tienen **Ajustes** con respaldo.

## 1. Crear la cuenta y el repositorio (una sola vez, 10 minutos, mejor desde la PC)

1. Entra a github.com y crea una cuenta gratuita.
2. Arriba a la derecha: **+ → New repository**.
3. Nombre: `bitacoras`. Déjalo en **Public** (GitHub Pages gratuito requiere repositorio público; el código no contiene lecturas ni claves).
4. Marca **Add a README file** y presiona **Create repository**.

## 2. Subir los archivos

1. Descomprime el ZIP en tu PC.
2. En el repositorio: **Add file → Upload files**.
3. Arrastra **todo el contenido** de la carpeta `bitacoras`: todas las páginas `.html`, `comun.css`, `comun.js`, `sw.js`, `manifest.webmanifest` y las carpetas `icons` y `apps-script` (la lista completa está en el README). Deben quedar en la raíz del repositorio, no dentro de otra carpeta.
4. Abajo presiona **Commit changes**.

## 3. Activar GitHub Pages

1. En el repositorio: **Settings → Pages**.
2. En **Source** elige **Deploy from a branch**; en **Branch** elige `main` y carpeta `/ (root)`. Presiona **Save**.
3. Espera 1 a 3 minutos y recarga la página: arriba aparecerá la dirección, algo como `https://tuusuario.github.io/bitacoras/`.

## 4. Instalar en el teléfono

1. Abre esa dirección en **Chrome** del teléfono, con internet.
2. Espera a que la pantalla de inicio diga **"Lista para usarse sin señal"**.
3. Menú **⋮ → Instalar app** (o "Agregar a pantalla principal").
4. Desde ahora ábrela **siempre desde el ícono**. Funciona sin señal dentro del data center.

La pantalla principal muestra el estado del teléfono: dirección fija, modo sin señal, almacenamiento protegido y días desde el último respaldo de cada bitácora.

## 5. Pasar datos de la versión anterior

Si recuperaste registros en la versión de archivo:

1. En la versión vieja: **Ajustes → Descargar respaldo**.
2. En la app instalada: **Ajustes → Restaurar respaldo** y elige ese archivo.

Si solo tienes CSV exportados de la bitácora de UPS: **Ajustes → Importar CSV**. Puedes importar varios; los duplicados se detectan solos. Las fotos no viajan en respaldos ni en CSV.

## 6. Rutina recomendada

- Al guardar el último equipo de la ronda aparece **"Ronda completa: descargar respaldo"**. Tócalo y guarda el archivo en Drive o en tu PC.
- Si pasan más de 7 días o se acumulan 30 lecturas sin respaldo, la app te avisa arriba.

## 7. Publicar una actualización

1. Sube los archivos nuevos al repositorio (Add file → Upload files, reemplazan a los anteriores).
2. En `sw.js` cambia el número de `const VERSION = "bitacoras-v48";` por el siguiente (`"bitacoras-v49"`, y así sucesivamente). Sin este cambio, los teléfonos seguirán usando la copia guardada.
3. En el teléfono, abre la app con internet. Cuando termine de descargar la versión nueva aparece abajo el aviso **"Hay una versión nueva de la app"**: toca **Actualizar**. Tus datos no se tocan. La pantalla de inicio muestra la versión instalada.
4. Si el teléfono se queda con una versión vieja, abre en Chrome `https://tuusuario.github.io/bitacoras/reparar.html` y toca **Reparar ahora** (también está el botón **Reparar actualización** en la pantalla de inicio). Vuelve a descargar el programa sin borrar lecturas, fotos ni ajustes. Esa página siempre se baja del servidor, aunque la copia del teléfono esté atorada, y muestra un diagnóstico que puedes copiar.

## 8. Compartir con el equipo (Google Sheets)

Cada persona captura en su teléfono como siempre. Cuando hay señal, la app sube sus lecturas a una hoja de Google Sheets y baja las de los demás. Sin señal no pasa nada: se suben cuando vuelve.

### Preparar la hoja (una sola vez, una persona, mejor desde la PC)

1. En Google Drive crea una hoja de cálculo nueva, por ejemplo "Bitácoras del sitio".
2. En la hoja: **Extensiones → Apps Script**.
3. Borra lo que aparece y pega todo el contenido del archivo `apps-script/Codigo.gs` de este repositorio.
4. **Claves personales.** Arriba del script está el cuadro `USUARIOS` (Iridian administrador; Gerardo solo lectura; Diana, Jorge y Manuel captura). Cada persona necesita su propia clave:
   - Presiona **Guardar** (ícono de disco), elige la función **generarClaves** en la lista de arriba y toca **Ejecutar**. En el **Registro de ejecución** aparecen 5 claves de 16 caracteres.
   - Copia cada una en su renglón, en lugar de `CAMBIA_CLAVE_…`. No reutilices claves ni uses palabras fáciles.
   - Entrégale a cada quien **solo la suya**, en persona o por mensaje directo (no en un grupo).
5. Presiona **Guardar** otra vez.
6. Arriba a la derecha: **Implementar → Nueva implementación**. En el engrane elige **Aplicación web** y llena:
   - Descripción: `Bitácoras`
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
7. Presiona **Implementar**, luego **Autorizar acceso** y elige tu cuenta. Si aparece "Google no verificó esta app", toca **Configuración avanzada → Ir a Bitácoras (no seguro)**: es tu propio script.
8. Copia la **URL de la aplicación web** (termina en `/exec`). Si la abres en el navegador debe decir "El servidor de las bitácoras está activo".

Las pestañas **UPS**, **Interruptores**, **Equipos interruptores**, **Calidad de energía**, **Medidores calidad**, **Reemplazos baterías**, **Baterías por mes** y **Notas informativas** se crean solas con la primera lectura. Las fotos se guardan en la carpeta de Drive **"Bitácoras - fotos"** (las de las notas, con sus firmas, en la subcarpeta **"Notas informativas"**).

### Conectar cada teléfono

En cualquiera de las bitácoras: **Ajustes → Compartir con el equipo**. Pega la dirección del script, escribe **tu clave personal** y toca **Conectar y sincronizar**. Abajo aparece «Sesión de …» con tu nombre y tu rol: el nombre lo pone el script según la clave, así nadie puede capturar a nombre de otra persona. Basta hacerlo en una bitácora: la configuración aplica a todas.

La primera vez se suben todas las lecturas que ya tenías en el teléfono. Arriba de cada bitácora aparece la barra ☁ con el estado. Tócala para sincronizar en ese momento.

### Cómo funciona

- **Lecturas:** cada una es un renglón con la persona que la capturó. Las de los demás aparecen en tu Historial (columna **Capturó**), Resumen, Tendencias e Informe.
- **Fotos:** se bajan de Drive la primera vez que las abres o generas un informe.
- **Interruptores y medidores de calidad:** el catálogo (y en interruptores, las líneas base) también se comparte.
- **Baterías:** la telemetría diaria de Gexia se queda en el teléfono que cargó los CSV. Se comparten el **resumen mensual de cada banco** (estado, conteos, resistencia mediana, flotación, hallazgos y las 20 baterías más urgentes) y el **registro de reemplazos** con su foto. Quien no cargó los CSV ve los bancos con ☁ y puede generar el informe con esos resúmenes. La telemetría de los cargadores (CSV `CARGADORES_LADO_A` y `_B`) también se queda en el teléfono, agrupada por hora; no se sube a la hoja. Si dos personas dan de alta el mismo identificador, se queda el primero y las lecturas del segundo se pasan a ese.
- **Notas informativas:** cada nota es un renglón (fecha, título, OT, sitio, área, ubicación, emisor, destinatario, conclusiones y número de fotos). A diferencia de las lecturas, una nota se puede corregir después de guardada (solo quien la capturó o el administrador): la corrección llega a todos y se queda la versión que se guardó al último. Para hacer tu propia versión de la nota de otra persona usa **Duplicar**. Las fotos y las firmas se suben una por una a Drive y los demás las bajan al abrir la nota o generar el PDF. Mientras quien capturó no termine de subirlas (la barra ☁ de su teléfono dice «por subir»), en los demás teléfonos aparece un aviso en lugar de la foto; al tocarlo se vuelve a intentar. Para compartir notas, la hoja necesita el `Codigo.gs` de la v42 o posterior.
- **Borrados:** borra siempre desde la app (Historial → Borrar), no en la hoja; así el borrado llega a todos los teléfonos. En la hoja la lectura queda marcada con la fecha en la columna "Borrado".
- **Quién puede borrar o corregir:** cada registro (lectura, nota, reemplazo o equipo) solo lo puede borrar o corregir **quien lo capturó** (columna «Capturó») o **el administrador**. Al borrar un equipo se borran también sus lecturas, aunque sean de otras personas. Los datos de un equipo (por ejemplo, la línea base) los puede actualizar cualquiera con captura. Si alguien lo intenta desde una app sin actualizar, el script no lo acepta y el registro vuelve a aparecer en su teléfono. Requiere el `Codigo.gs` de la v45 o posterior.
- **Protección de la hoja (v45):** el script solo escribe en las columnas de lectura lo que manda el teléfono; las técnicas (Capturó, Foto, Borrado, rev, id, datos) las llena él mismo. Un texto que empieza con `=`, `+`, `-` o `@` se guarda como texto (con `'` delante, que no se ve) para que la hoja no lo tome como fórmula. Y el script solo entrega fotos de la carpeta «Bitácoras - fotos», nunca otro archivo de tu Drive.
- **Columnas de la derecha:** `rev`, `id` y `datos` las usa la app. No las edites.
- **Parámetros:** los de UPS y los límites de interruptores y de calidad de energía siguen siendo de cada teléfono.

### Si una bitácora dice que el script es de una versión anterior

La hoja necesita el `Codigo.gs` actualizado. Copia el archivo nuevo completo, vuelve a poner las claves del cuadro `USUARIOS` y publícalo como se explica abajo. Las lecturas que ya están en la hoja no se tocan.

### Si cambias el script

Después de editar `Codigo.gs`: **Implementar → Administrar implementaciones → ✏️ → Versión: Nueva versión → Implementar**. Así la dirección no cambia. Si creas una implementación nueva, la dirección cambia y hay que pegarla otra vez en cada teléfono.

Si pegas el archivo nuevo completo, **vuelve a poner las claves** en el cuadro `USUARIOS` antes de publicar; si no, nadie se podrá conectar. Los permisos que diste desde la app se conservan.

### Usuarios y permisos

- **Administrador (Iridian):** siempre tiene acceso a todo. En **Ajustes → Compartir con el equipo → Usuarios → Ver usuarios** aparece una tabla con cada persona y cada bitácora. Ahí habilita o deshabilita el **acceso** de cada quien (o de todos a la vez con «Deshabilitar a todos» / «Habilitar a todos») y elige su nivel en cada bitácora. No se necesita tocar el script; el cambio se aplica en la siguiente sincronización de esa persona.
- **Niveles por bitácora** (UPS, Interruptores, Calidad, Baterías, Notas y reportes):
  - **—** (sin acceso): la bitácora desaparece de su inicio, el script no le manda ni le acepta nada de ella y **sus datos se borran de su teléfono** (lecturas, borrador y fotos). Lo que ya está en la hoja no se toca. Si la abre por un enlace directo, ve «Sin acceso» y vuelve al inicio.
  - **Ve:** consulta todo lo del equipo en esa bitácora, pero no aparecen los botones de guardar y el script rechaza lo que intente subir o borrar.
  - **Captura:** ve y sube lecturas, fotos, equipos y borrados (borrar o corregir, solo lo suyo).
- **Punto de partida:** quien tiene rol de captura empieza con «Captura» en todas; Gerardo (solo lectura), con «Ve» en todas.
- Los simuladores (Transferencia CTOS1, Sincronización) y las herramientas (Diagnóstico, Reparar) no tienen datos del equipo: los ven todos.
- **Deshabilitado:** el script ya no le responde. Lo que tenga en su teléfono no se borra, pero ya no recibe ni envía nada.
- Los niveles por bitácora requieren el `Codigo.gs` de la v46 o posterior.

### Seguridad

- **Una clave por persona.** Si una clave se filtra o alguien deja el equipo: deshabilítalo desde el panel (inmediato) y después cámbiale la clave en el script o borra su renglón, y publica una nueva versión.
- **La hoja y la carpeta de fotos no se comparten.** El script entra con tu cuenta; nadie más necesita acceso directo. En Drive, **Compartir** en la hoja «Bitácoras del sitio» y en la carpeta «Bitácoras - fotos» debe mostrar solo a ti (y, si quieres, a quien deba revisar la hoja). «Acceso general» debe decir **Restringido**, no «Cualquier persona con el vínculo».
- **La dirección del script** (`/exec`) sola no da acceso: sin una clave registrada el script no responde datos.
- **El programa** (las páginas de la app) está publicado en GitHub Pages y es visible para quien tenga la dirección, pero no contiene lecturas: esas viven en cada teléfono y en tu hoja.

## Notas informativas y reportes fotográficos

En el inicio, **Notas y reportes fotográficos**. Arriba del formulario eliges el tipo: **Nota informativa** o **Reporte fotográfico** («Nueva nota» y «Nuevo reporte» abajo). La nota informativa se llena en el mismo orden que el impreso:

1. **Datos generales:** título, OT, sitio, área, ubicación, fecha, emitido por y dirigido a. Sitio, área, emisor y destinatario se quedan con lo de la nota anterior; los demás sugieren lo que ya escribiste. La OT sugiere la siguiente con el patrón de la última (año y mes actuales, número + 1).
2. **Antecedentes, Diagnóstico, Acciones y Conclusiones:** un punto por renglón; se numeran solos (1.1, 1.2…). Con ↑ ↓ se reordenan y con ✕ se quitan. **🕒 Hora** escribe la hora actual (24 h). **💬 Frases** muestra lo que más has escrito en esa sección para agregarlo con un toque.
3. **Memoria fotográfica:** «Tomar foto» o «Galería» (varias a la vez). Cada foto lleva su pie (opcional) y se puede mover o quitar. En el PDF van de 2 en 2.
4. **Firmas:** quien elabora y quien revisa, con nombre y cargo. «Firmar» abre un recuadro para firmar con el dedo. La última firma de cada persona se guarda en ese teléfono y se puede reutilizar con «Usar firma guardada».
5. **Revisión antes de emitir:** dice qué falta (título, OT, secciones vacías, fotos, firmas).
6. **Guardar** y luego **Vista / PDF → Imprimir / PDF → Guardar como PDF** (tamaño Carta). «Compartir resumen» manda el texto por WhatsApp. Si en el PDF aparecen arriba la fecha, la hora o el nombre de la página, en el diálogo de impresión abre «Más opciones» y desmarca «Encabezados y pies de página» (Chrome lo recuerda).

Mientras escribes se guarda un borrador: si se cierra la app, al volver sigue ahí. En **Guardados** están todas, con buscador, y los botones Abrir (para corregir), Vista / PDF, Duplicar (copia el texto, sin fotos ni firmas) y Borrar. El código del formato, el nombre del documento y la leyenda del encabezado se cambian en **Ajustes → Formato**.

**Reporte fotográfico:** título, sitio, OT, fecha, quién ejecutó la actividad (varios nombres separados por coma), quién la supervisó, a quién va dirigido y la actividad. Abajo de cada foto se escribe lo que se hizo («Se realiza reapriete de terminales.»); las descripciones que ya usaste aparecen como sugerencias. Lleva una sola firma, la de **Vo.Bo.**, que toma el nombre de quien supervisó (se puede cambiar). El PDF sale en **hoja carta horizontal** con el encabezado en cada hoja, **3 fotos por hoja** y el Vo.Bo. en el lugar libre de la última hoja. El **logo del cliente** (a la izquierda del encabezado) se elige en **Ajustes → Formato → Logo del cliente**; el de la derecha es el logo de los informes del inicio. Se sincroniza igual que las notas, en la misma pestaña de la hoja; con el `Codigo.gs` de la v43 la hoja agrega la columna **Tipo**.

## Notas

- Si borras los datos de Chrome o desinstalas la app, se borran las lecturas. Por eso el respaldo semanal.
- Si el teléfono no puede guardar (almacenamiento lleno o bloqueado), aparece abajo un aviso rojo: descarga un respaldo y libera espacio antes de seguir capturando.
- Cada bitácora guarda sus datos por separado; no se mezclan.
- **Logo de los informes:** en el inicio, tarjeta «Logo de los informes» → «Elegir logo» (PNG o JPG; se reduce solo). Sale en la cabecera de los informes de todas las bitácoras, en pantalla, PDF y HTML. Se guarda en ese teléfono; cada teléfono elige el suyo y no se sincroniza.
- Antes de usarla con información del sitio, confirma con tu supervisor que está permitido registrar estos datos en un teléfono.
- Alternativa a GitHub: Netlify (app.netlify.com/drop) permite arrastrar la carpeta desde la PC; crea una cuenta para que el sitio no expire.
