# Bitácoras de inspección

App web instalable (PWA) para registrar inspecciones eléctricas en el teléfono, sin señal. Los datos se guardan en el teléfono y, si se activa, se comparten con el equipo en una hoja de Google Sheets.

## Contenido

| Archivo | Qué es |
|---|---|
| `index.html` | Inicio: acceso a cada bitácora, estado del teléfono y logo de los informes. |
| `ups.html` | Bitácora de UPS (ramas A y B). |
| `interruptores.html` | Interruptores Siemens WL con disparador ETU45B y línea base de ajustes. |
| `calidad.html` | Calidad de energía (PowerLogic): revisión contra ANSI C84.1, Código de Red e IEEE 519. |
| `baterias.html` | Baterías UPS: lee los CSV de Gexia y lleva el registro de reemplazos. |
| `notas.html` | Notas informativas y reportes fotográficos con fotos, firmas y PDF. |
| `sincronizacion.html`, `transferencia-ctos1.html` | Simuladores de aprendizaje. |
| `muestra-*.html` | Informes de ejemplo. |
| `diagnostico.html`, `reparar.html` | Revisión del teléfono y reinstalación de la app sin borrar datos. |
| `comun.js`, `comun.css` | Código y estilos compartidos (fotos, informes, sincronización). |
| `sw.js`, `manifest.webmanifest` | Funcionamiento sin señal e instalación. |
| `apps-script/Codigo.gs` | Servidor en Google Apps Script para compartir con el equipo. |

## Uso

Publicación, instalación, sincronización, usuarios y permisos: **[GUIA.md](GUIA.md)**.

Al publicar cambios, sube `VERSION` en `sw.js`. Si cambia `apps-script/Codigo.gs`, pégalo en la hoja y publica una nueva versión de la misma implementación.
