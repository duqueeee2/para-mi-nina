# Plan de mejoras — Para mi niña

Base: main, commit 6fcde958b49f3deba54057758ccfdceda1d30cb8. Plan inicial en [ChatGPT]([plan original privado en ChatGPT]). Actualización: 17 de diciembre de 2026.

## Hallazgos de esta fase

| Hallazgo | Evidencia | Propuesta / estado |
|---|---|---|
| Cuatro contadores en una grilla de tres columnas | css/styles.css | Grilla 4 columnas en escritorio y 2 en móvil; implementado, visual pendiente |
| Fecha del contador interpretada en la zona local | js/main.js | Usar medianoche de Colombia (hora exacta por confirmar); implementado |
| Cabecera del reproductor no era un botón | index.html | Botón nativo, estado ARIA, controles inertes al cerrar y 44 px; implementado |
| Audio con precarga de metadatos al iniciar | index.html | preload=none; implementado, reducción de red sin medir |
| Varias animaciones continuas | estilos de portada, cartas y pétalos | Reducir movimiento decorativo según preferencias; implementado parcialmente |
| Aniversario de cuatro meses: 4.943.719 bytes en Git | árbol de Git | Examinar recursos insertados y externalizar/optimizar sin sustituir contenido; pendiente |
| Dependencia de Three.js externo | museo ya carga bajo demanda; juego depende del CDN | Validar carga, errores, memoria y fallback visual; pendiente |
| data.js y js/data.js duplican parte de los datos | árbol de Git; index carga js/data.js | Identificar fuente de verdad antes de cambiar nada |
| Funciones en netlify/functions, pero limites.mjs está en raíz | netlify.toml y árbol de Git | Verificar ruta desplegada con datos ficticios; no mover ni tocar producción |

## Prioridades ajustadas

| Prioridad | Tarea | Dificultad |
|---|---|---|
| P1 | Validar esta rama en 320/375/390/430 px, escritorio y celulares reales | Media |
| P1 | Mejorar navegación por secciones y espacio para la playlist (implementada en borrador, validar) | Media |
| P1 | Medir Lighthouse, optimizar fotos y aniversario, mantener museo bajo demanda | Media |
| P1 | Reducir animaciones fuera de pantalla, revisar interacción del museo y juego | Media |
| P2 | Cartas «Ábreme cuando…» con textos editables en js/data.js | Baja |
| P2 | Calendario de aniversarios y citas | Media |
| P2 | Vales y diario compartido; definir almacenamiento de prueba | Alta |
| P3 | Constelación de recuerdos y PWA | Alta |
| Posterior | Auditoría profunda de seguridad y privacidad | Alta |

## Pruebas

Node 20+ recomendado. Desde una copia del repositorio:

```bash
npm install
npm test
npx playwright install chromium
npm run test:browser
```

En Linux, si faltan bibliotecas del navegador, usar `npx playwright install --with-deps chromium` con permisos adecuados. Alternativamente, indicar un ejecutable Chromium válido mediante CHROMIUM_PATH.

- **Estáticas**: sintaxis JS/MJS e inline, referencias CSS/JS, puntos de entrada románticos, consistencia de zona horaria y controles de audio. Resultado local: 5/5.
- **Playwright**: cinco tamaños de pantalla, apertura de sorpresa, motivos y línea de tiempo, entradas al juego/museo/aniversario, cápsula de escritura simulada, carpeta, carta, ausencia de desbordamiento y errores JS, teclado y playlist, y contador entre zonas horarias. El servidor local solo devuelve datos ficticios y rechaza escrituras. Las pruebas bloquean medios y CDN: no verifican reproducción ni 3D.
- Intento local de Playwright bloqueado antes de abrir páginas porque no existe el binario Chromium del entorno. La fase 1 aprobó ambas suites en GitHub Actions ([ejecución](https://github.com/duqueeee2/para-mi-nina/actions/runs/49964420306)); la fase 2 también aprobó ambas suites en [GitHub Actions](https://github.com/duqueeee2/para-mi-nina/actions/runs/49965895479). No interpretar el bloqueo local como regresión de la web.
- Se revisó el árbol y se descargaron los archivos de texto mediante GitHub, sin clonar los binarios ni la página de 4 meses completa (tamaño). No se ejecutaron mediciones Lighthouse ni se probó Netlify real.

## Aprobación antes de publicar

- [ ] Ejecutar Playwright y arreglar cualquier regresión.
- [ ] Revisar visualmente la portada, el contador, la música, la carta y animaciones con movimiento normal y reducido.
- [ ] Probar el minijuego y el museo 3D con audio/medios/CDN disponibles.
- [ ] Medir carga en red móvil; comparar Lighthouse (LCP, INP cuando haya datos, CLS).
- [ ] Revisar Deploy Preview si Netlify lo genera. No usar cápsula/acuerdos reales; un preview no garantiza un almacén aislado.
- [ ] Aprobación explícita del dueño antes de fusionar a main.

Esta fase no elimina contenido ni agrega todavía cartas o funciones nuevas. Las mejoras visuales restantes requieren pruebas.


## Fase 2 — Navegación (17/12/2026)

- Menú superior fijo al desplazarse, visible únicamente después de abrir la sorpresa, con accesos directos a 11 secciones de la página. No cambia la portada ni revela su contenido de forma automática.
- Accesos a recuerdos, contador y días especiales; menú Más para el resto. Se cierra con Escape, al seleccionar un destino o al tocar fuera.
- Foco accesible y desplazamiento respetando la preferencia de movimiento reducido; la playlist se contrae al navegar, sin cambiar la canción ni pausar el audio.
- Secciones principales más compactas en móvil; se conservan los componentes y enlaces.
- Pruebas locales de sintaxis y destinos de navegación; CI ejecuta adicionales a 320/390/1280 px. Revisar aspecto real y probar navegación manual en el Deploy Preview antes de fusionar.
- Próxima fase: medir carga inicial y optimizar medios con datos de rendimiento reales.


## Fase 3 — Rendimiento (17/12/2026)

- El módulo JS del museo (~75 KB sin comprimir) ya no se solicita en la entrada; se descarga tras tocar Entrar al museo. Si falla, se puede reintentar. Three.js sigue cargando bajo demanda.
- Límite global de 2 cuadros en carga simultánea en móvil/equipo lento y 4 en escritorio. Se liberan recursos pendientes de cuadros alejados o al salir; videos usan precarga de metadatos para miniaturas. Se conservan las fotos y videos originales y sus rutas.
- Decoraciones infinitas se detienen fuera del viewport y cuando la página está en segundo plano. 45 estrellas en móvil en lugar de 90; escritorio conserva las 90. No se pausan las transiciones de apertura de cartas.
- Se mantienen el museo 3D, los álbumes, las fechas, las cartas, el juego y los datos existentes. Sin cambios a las funciones Netlify.
- Pruebas estáticas: 7/7 local. Nuevas pruebas Playwright: módulo diferido, error y reintento, pausa y reanudación de decoraciones. CI completada: 7 estáticas y 12 Playwright ([ejecución](https://github.com/duqueeee2/para-mi-nina/actions/runs/49966857703)).
- Ahorro esperado: una solicitud inicial menos y se difieren ~75 KB de código del museo sin comprimir; la lógica de carga añade algo de JS/CSS. No se midió transferencia real comprimida, Lighthouse o tiempo de carga ni se ejecutó WebGL con el CDN y medios disponibles. La compresión binaria de fotos/videos y la página pesada de cuatro meses quedan pendientes hasta obtener recursos originales localmente y comparar calidad.
- Siguiente: validar memoria y carga de museo real, medir en celular; después añadir las primeras cartas «Ábreme cuando…».



## Fases 4–6 — Rincón romántico e instalación (17/12/2026)

- Seis cartas de ejemplo editables en `js/data.js`, con diálogo accesible; requieren revisión personal antes de publicar.
- Calendario con próximo mes/aniversario en hora de Colombia; planes con fecha guardados en el navegador.
- Cuatro vales adicionales, reversibles; no reemplazan los vales originales.
- Diario local con texto y foto opcional (JPG/PNG/WebP de hasta 8 MB, redimensionada a 960 px y convertida a JPEG); máximo 20 entradas sujeto a cuota del navegador. No se envía al servidor. Borrar datos del navegador elimina los registros.
- Constelación de recuerdos usa la línea de tiempo existente sin cambiar fechas; manifiesto e iconos nuevos, instalación dependiente del navegador. Sin conexión solo se muestra aviso; no cachea contenido privado ni API.
- No hay sincronización entre dispositivos: requiere decidir acceso y almacenamiento seguro, no reutilizar almacenes reales ni hacer una API de escritura abierta.
- Ampliación a 16 destinos; pruebas con datos ficticios y sin escrituras de cápsula/acuerdos reales. CI aprobada: 8 pruebas estáticas, 16 Playwright; preview exitoso ([ejecución](https://github.com/duqueeee2/para-mi-nina/actions/runs/49968691246)).
- Pendientes: revisar el texto personal, validar visualmente el preview en teléfono real, verificar reproducción y WebGL reales, medición Lighthouse y optimización de medios originales. Fusión a main estrictamente sujeta a autorización.


## Fase 7 — Rincón compartido (17/12/2026)

- Autorizada por el dueño la sincronización de planes, vales y diario entre dos teléfonos. El modo local anterior sigue separado, sin transferencia automática; las cartas, cápsula y acuerdos no cambian.
- Entrada mediante una misma clave aleatoria de 32 bytes (43 caracteres base64url). No se guarda en código, Git, URL ni almacenamiento del navegador; se pide nuevamente al recargar. El modo compartido usa Netlify Blobs (datos almacenados en servidor, no cifrado de extremo a extremo). No incluir fotos íntimas hasta validar el acceso y consentimiento de ambos.
- Una única función nueva en /api/rincon, con permisos por clave, límites de tamaño, no-store, validación y escrituras condicionales por ETag. Dos almacenes y dos secretos distintos, separados por nombre de host explícito. Sin claves configuradas, devuelve 503 y no abre un almacén.
- SDK nuevo instalado como alias `@netlify/blobs-sync` (11.1.7, Node 22.12+) para no cambiar el SDK 8 de cápsula; la versión 8 no implementa escrituras condicionales. 11.1.7 corrige una carrera de escrituras (ver https://github.com/netlify/primitives/blob/main/packages/blobs/CHANGELOG.md). No se cambió netlify.toml. Verificar runtime Node 22.12+ antes de activar.
- Actualización cada 30 segundos con la pestaña visible y a petición; los borrados afectan ambos teléfonos. Máximo 50 planes y 20 recuerdos, fotos JPEG comprimidas a 640 px y hasta 120.000 caracteres base64; si no hay red, las escrituras compartidas no se encolan y se informa el fallo.
- Pruebas: API con almacén falso y concurrencia, permisos, aislamiento, límites, ETag y borrado; Playwright con dos contextos de navegador y foto ficticia. No llamar al backend real durante CI.
- Activación posterior (requiere configuración autorizada, por ahora no realizada): crear en Netlify una variable sensible `RINCON_SYNC_PREVIEW_KEY`, ámbito Functions, solo contexto Deploy Previews, usando un valor aleatorio generado en el equipo del dueño con `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. No compartirla en el chat, ni escribirla en el repositorio. Verificar que el entorno Functions usa Node >=22.12, redeplegar únicamente el preview y probar con datos ficticios. La variable `RINCON_SYNC_PRODUCTION_KEY` se crea solo tras autorización, en Production y con una clave distinta. No reutilizar secretos ni datos de prueba. No fusionar a main.

## Fase 8 — Límites compartidos (17/12/2026)

- Causa: `limites.mjs` vive en la raíz y Netlify solo despliega `netlify/functions`; el frontend anterior recurría al almacenamiento local. El nuevo frontend deja de usar esa ruta y utiliza la sesión privada y la API `/api/rincon`, sin publicar una función abierta.
- Las listas Esposo y Esposa permiten agregar, editar y borrar para ambos; actualización manual desde Acuerdos y automática cada 30 segundos con la página visible. Las escrituras compartidas fallidas no se guardan silenciosamente como locales.
- Se conserva `limitesLocal` por navegador. Al conectarse se muestran los límites del servidor; un botón de importación explícita copia los locales que no existen por ID, sin sobrescribir datos remotos ni borrar los originales. La importación debe hacerse desde cada navegador que tenga datos locales; las distintas direcciones web tienen almacenamientos locales distintos. No se ha consultado ningún almacén de acuerdos real.
- El estado anterior del rincón sin la propiedad de límites sigue siendo válido. Se añade validación, límite de 60 entradas por persona y actualizaciones condicionales junto a planes, vales y recuerdos. La clave y los almacenes de preview y producción siguen separados.
- `npm test`: 13/13 local, incluida concurrencia, edición, borrado, importación idempotente y compatibilidad de datos. Playwright intentado; no inicia porque falta el binario de Chromium en el entorno. Se añade caso de dos celulares con importación y CRUD ficticio para CI. Pendiente verificar CI y preview activado con la clave de Netlify; no modificar main ni producción sin autorización.

## Fase 9 — Retiro de «Ábreme cuando» (17/12/2026)

- Por petición del dueño, se quitan la sección de seis sobres, su enlace del menú, sus textos de ejemplo y su código y estilos exclusivos. Quedan 15 destinos; las cartas originales, cápsula, calendario, diario, vales, constelación y acuerdos compartidos se conservan.
- `npm test`: 13/13 local. Se adapta el caso Playwright para verificar la ausencia de la sección y que la constelación sigue funcionando; CI pendiente. Sin cambios a las funciones de servidor, los datos locales o los almacenes compartidos. No fusionar a main ni publicar en producción.

## Fase 10 — El rincón de mi niña (17/12/2026)

- Rincón exclusivo de autora: texto/carta, foto, audio subido o grabado (si el navegador permite micrófono) y lienzo táctil/ratón con color y grosor. El otro miembro solo puede leer, ver y escuchar. Se puede editar el título y mensaje o eliminar una publicación; para reemplazar su archivo se publica una nueva. No se modifican otros rincones.
- Usa la clave de pareja para lectura y una segunda clave aleatoria de 43 caracteres exclusivamente para ella. El servidor exige ambas para escribir y rechaza claves iguales. Las claves no se guardan en el navegador ni Git. Se necesita configurar `ELLA_PREVIEW_KEY` en Netlify (Functions, Deploy Previews) junto con `RINCON_SYNC_PREVIEW_KEY`; crear una clave aleatoria distinta con Node como en Fase 7 y entregarle la de autora privadamente. Producción requeriría las variables distintas `ELLA_PRODUCTION_KEY` y `RINCON_SYNC_PRODUCTION_KEY`, solo tras autorización.
- API /api/ella, almacén aislado de los acuerdos, CAS, no-store, validación de tamaño y formatos. Actualización cada 30 segundos con pestaña visible y manual. Hasta 40 publicaciones y 6 MB de medios base64 compartidos; hasta 250 KB por imagen JPEG comprimida y 1,5 MB por audio compatible. Grabación hasta 60 s. El servidor no devuelve archivos en el listado, se cargan al pedir ver/escuchar y requieren clave de pareja. Nada se guarda localmente por defecto.
- `npm test`: 15/15; incluidas pruebas de autorización, aislamiento, alta/edición/borrado y medios. Se amplía Playwright para simular dos celulares, con archivos ficticios; la reproducción real de audio y el micrófono se deben validar en dispositivos reales. Chromium local sigue sin binario. CI y activación del preview pendientes. No usar archivos íntimos en pruebas ni fusionar main.


## Fase 11 — Red social privada (18/12/2026)

- Se reutiliza el módulo inicial de sesiones y se añade /api/couple, habilitada exclusivamente para el host de Deploy Preview PR 2. Dos usuarios fijos: Duque0508 y AmorMio. No hay registro público. Contraseñas derivadas con scrypt y sal; cookie Secure/HttpOnly/SameSite=Strict de 30 días, con registro en servidor y revocación al cerrar sesión. Límite de ocho intentos por cuenta por 15 minutos. Verificación de origen en escrituras, validación de archivos y límites, CAS y respuestas privadas sin caché.
- Nueva página nosotros.html con perfiles, foto/portada, descripción, chat con texto y archivos de foto/audio, cartas, dedicatorias en perfiles y contador de mensajes sin leer; actualización cada 12 segundos mientras está visible. Solo el propietario edita su perfil; cada autor puede borrar sus propios mensajes. Los datos se comparten entre las dos cuentas y no se guardan en el navegador.
- En el preview, una vez configurado el nuevo acceso, las APIs de calendario, vales, diario, límites y rincón de ella pasan a verificar la cookie individual, conservando sus almacenes anteriores. Si la configuración es parcial, el servidor rechaza el acceso en lugar de aceptar las claves antiguas. AmorMio es la única que puede editar el rincón de ella. Sin configuración nueva, el sistema anterior de pruebas se conserva. No se toca producción ni la cápsula, ni se migran/borran datos.
- Para activar: descargar la rama de pruebas y ejecutar en una terminal privada `node scripts/couple-credentials.mjs`; introducir dos contraseñas distintas y guardar únicamente los tres valores resultantes como variables sensibles de Netlify (Functions, Deploy Previews), nunca en Git ni en el chat. Redeplegar el preview y probar ambas cuentas con datos ficticios. La página /nosotros.html no proporciona acceso mientras falte esta configuración; el resto de contenido estático preexistente y sus medios públicos no se han convertido en privados por este cambio.
- Límite: hasta 150 mensajes/cartas/dedicatorias y 5 MB totales de datos, fotos JPEG comprimidas hasta 200 KB, audio hasta 1 MB. Notificaciones internas, no push. Los datos no tienen cifrado de extremo a extremo. No usar medios sensibles mientras no se valide el despliegue y permisos.
- Pruebas de servidor con almacenamiento ficticio: 11/11 aprobadas; suite completa npm test 19/19. Se añade Playwright para dos contextos, pero la ejecución local no llegó a abrir Chromium (binario faltante). CI y pruebas del preview real pendientes. No fusionar main ni publicar sin autorización.

## Fase 11.1 — Acceso al perfil en la esquina superior (18/12/2026)

- Ícono fijo arriba a la derecha incluso antes de abrir la sorpresa, menú de perfil, edición, chat, cartas/dedicatorias, inicio/cierre de sesión. Muestra foto o inicial y avisos de mensajes nuevos. Los enlaces abren la sección correspondiente de nosotros.html y el acceso sigue dependiendo de la sesión individual. Se añade respuesta mínima autenticada para el menú. Se conserva el acceso antiguo al espacio compartido donde ya existía.
- Se amplía la prueba de navegador de dos cuentas para usar el menú. Se ajustan dos esperas de pruebas de borrado de diario/límites para no leer un resultado anterior mientras aún se sincroniza.

## Fase 12 — Idea 2: Spotify (18/12/2026)

- El reproductor conserva las canciones locales y ofrece una fuente de Spotify a las dos cuentas autenticadas. Duque0508 puede guardar o retirar el enlace de una playlist de Spotify (22 caracteres, validado también por el servidor); AmorMio puede escuchar la misma lista, no modificar la configuración. La selección se guarda en el almacén de preview ya existente, no en Git ni en localStorage. No se modifican otros datos.
- Se usa el reproductor oficial de Spotify y su iFrame API, con respaldo de embed convencional si no carga el controlador. Una vez configurada una playlist compartible, se selecciona por defecto y se intenta iniciar al tocar «Abrir mi sorpresa». Spotify y el navegador pueden exigir una interacción directa con el reproductor, inicio de sesión en Spotify o limitar la reproducción a muestras. El player flotante sigue disponible durante la navegación dentro de esta página; al elegir canciones locales se destruye el embed para evitar audio simultáneo. No se enlaza la cuenta privada por OAuth ni se promete reproducción completa o persistencia entre páginas. Para OAuth/SDK completo se requiere una fase posterior y autorización de Spotify.
- Falta que el dueño elija el enlace de su playlist compartible. No se guarda ningún enlace ficticio en el entorno real. Se añade prueba de autorización del servidor y un caso Playwright con un reproductor simulado, sin acceder a Spotify ni a datos reales durante las pruebas.
- npm test: 20/20 local. npm run test:browser: bloqueado antes de abrir navegador por falta de Chromium; pendiente CI y prueba con la playlist real. Se mantiene el PR en borrador y no se fusiona a main ni se cambian variables de Netlify.

## Fase 12.1 — Reproductor compacto y controles (18/12/2026)

- Corregido el fallo visual de la captura del dueño: el contenedor Spotify era un `section` y heredaba el diseño a pantalla completa. Ahora es una región independiente, de una sola columna, con embed de 152 px a ancho completo, selector de fuente compacto y barra flotante adaptable. El formulario de administración se guarda bajo un desplegable exclusivo para Duque0508 y se contrae tras guardar. La playlist ya guardada no se modifica.
- Botón de reproducción/pausa y barra fina de progreso cuando la API de Spotify proporciona tiempos. Slider real para el audio local, con volumen inicial del 30 % y preferencia guardada por navegador. Cuando el navegador no permite el volumen por JavaScript (por ejemplo iOS), se indica el control físico. Spotify Embed no ofrece una API documentada de volumen; se indica el volumen del dispositivo en lugar de mostrar una barra que no funcione.
- No se implementa OAuth/SDK de Spotify en esta fase: no es posible trasladar Premium de una cuenta a otra. La administración de la selección sigue limitada a Duque0508; el contenido de la playlist se puede administrar desde la cuenta titular directamente en Spotify. El SDK personalizado necesita autorización por usuario elegible y Premium; no compartir tokens ni credenciales. Referencia: https://developer.spotify.com/personal/documentation/web-playback-sdk/reference y https://developer.spotify.com/personal/documentation/embeds/references/iframe-api.
- CI anterior: 20/20 código/servidor; 20/21 navegador. El caso de perfiles esperaba la pestaña de perfiles tras recargar, cuando se conservaba correctamente el destino de chat. Se ajusta para comprobar la sesión y abrir cartas desde la pestaña conservada. Se agregan comprobaciones de dimensiones de Spotify a 320/390 px, pausa, progreso y volumen local persistente, con iframe simulado. npm test local: 20/20. Chromium local ausente; pendiente CI y prueba de escucha real. No fusionar ni publicar producción.

## Fase 12.2 — Solo Spotify y conexión directa preparada (18/12/2026)

- Se elimina del reproductor de portada el selector de fuente, el audio de canciones locales y sus controles. Se conservan los archivos originales en el repositorio y demás contenidos románticos; no se borra ningún recuerdo. Solo queda Spotify; exige sesión de pareja para ver la playlist compartida. La playlist elegida anteriormente se conserva.
- Fallback: embed oficial sin control programático de volumen (se usan los controles físicos del dispositivo). Sin slider simulado. Para Spotify directo se prepara Web Playback SDK: controles de play/pausa, siguiente/anterior, progreso, título/artista/portada, volumen inicial del 30 % y slider real habilitado únicamente cuando el SDK y el dispositivo confirman el volumen. Preferencia por navegador. iOS puede exigir volumen físico.
- OAuth PKCE con estado aleatorio de diez minutos, un solo uso, callback /spotify-connect.html y tokens cifrados AES-GCM en el servidor, ligados al hash de una sesión de pareja. La autorización de un usuario no se reutiliza para otro. Solo se entrega access token a la sesión que autorizó, no el refresh token. Desconexión local y logout revocan acceso desde esta aplicación; para quitar permiso de Spotify hay que usar su panel de apps. El frontend no contiene credenciales de Spotify. Se mantiene Duque0508 como único administrador de la playlist común.
- Activación pendiente: dueño crea/autoriza una app de desarrollo en https://developer.spotify.com/dashboard, registra exactamente https://deploy-preview-2--mi-mujeer.netlify.app/spotify-connect.html como Redirect URI, añade las cuentas de Spotify autorizadas según requisitos de Development Mode y configura su Client ID (no Client Secret) en `COUPLE_PREVIEW_SPOTIFY_CLIENT_ID` exclusivamente en Deploy Previews. Cada persona conecta su propia cuenta Premium mediante «Conexión de Spotify». No se mueve la suscripción entre cuentas ni se comparte token. Mientras no se configure, el embed sigue disponible.
- CI anterior fase 12.1: 20/20 código/servidor y 21/21 navegador. Fase 12.2: 21/21 código y servidor local, incluyendo PKCE, sesión aislada, cifrado, origen y desconexión con API Spotify ficticia. Se añade caso de SDK simulado y se cambia prueba de reproductor a solo Spotify. Pendiente CI Playwright, autorización y reproducción real. No se cambia main, producción, ni variables de Netlify.


## Preparación para producción (18/12/2026)

- Autorización del dueño para publicar la versión aprobada. Se añade soporte explícito al host principal, con tres credenciales y almacén de cuentas separados del preview; las sesiones cruzadas se rechazan. La sincronización y el rincón conservan su almacén de producción existente y utilizan las cuentas individuales. No se migran mensajes, recuerdos o datos de prueba ni tokens Spotify; el dueño vuelve a autorizar desde el dominio principal.
- Registrar https://mi-mujeer.netlify.app/spotify-connect.html en Spotify; configurar `COUPLE_PRODUCTION_DUQUE_HASH`, `COUPLE_PRODUCTION_AMOR_HASH`, `COUPLE_PRODUCTION_SESSION_KEY`, `COUPLE_PRODUCTION_SPOTIFY_CLIENT_ID` y opcionalmente `COUPLE_PRODUCTION_SPOTIFY_PLAYLIST_ID` únicamente para Production. Las claves de prueba no se reutilizan. La playlist inicial se aplica solo a un almacén social nuevo, sin sobrescribir elecciones previas.
- CI fase 12.2: 21/21 estáticas y API, 22/22 Playwright. El dueño indicó que Spotify funciona en la prueba real; el navegador remoto carecía de DRM y no verificó audio ni volumen. Antes de activar producción se comprueban cambios con fixtures aislados. No se escribe en cápsulas o acuerdos reales.

- Verificación local de producción: 22/22 pruebas de código y servidor; Chromium ausente en este entorno, la suite Playwright se verifica en CI. Aviso de permisos y desconexión incluido en el panel Spotify.

## Ajuste de credenciales por solicitud del dueño

- Se admite un PIN de cuatro dígitos únicamente para AmorMio en producción; Duque0508 conserva su contraseña y requisito de mínimo 12 caracteres, y el entorno de prueba no admite PIN. Se limita la cuenta a cinco intentos por hora y las sesiones de AmorMio quedan vinculadas a su credencial vigente. No se guarda el PIN ni el hash real en Git, y no se alteran datos compartidos. El PIN es fácil de adivinar; se recomienda una contraseña más larga para proteger recuerdos y mensajes privados.

## Ajuste de nombre del calendario

- La sección y su acceso de navegación pasan a llamarse «Nuestros planes». Se conserva el ID interno `calendarioPareja`, las fechas, los vales, el almacenamiento y toda su lógica. Se actualizan las pruebas Playwright que seleccionan el enlace por su etiqueta visible.

## Retiro de la sección de vales de amor

- Por solicitud del dueño, se retiran la sección y el enlace del menú, las referencias visibles y la lógica de renderizado/canje del frontend. Se conservan los datos históricos locales y compartidos, la definición original y el contrato del servidor; no se ejecutan operaciones de borrado ni se cambian otras funciones. Las pruebas verifican ausencia de la sección y conservación de los datos locales previos, además de la sincronización de planes y recuerdos.

## Conexión de Spotify recordada para el administrador

- Solo el usuario Duque0508 en el dominio de producción guarda su conexión de Spotify entre sesiones; la autorización PKCE sigue ligada a la sesión que la inicia, los tokens siguen cifrados y nunca se comparten con AmorMio ni con el entorno de prueba. Si existe una autorización previa de la sesión del administrador, se migra al registro individual de producción al consultarla. Desconectar Spotify retira esa vinculación de todos los dispositivos del administrador; cerrar sesión en la página solo cierra la sesión web. La playlist continúa disponible para ambos con el reproductor integrado; cada cuenta Premium puede vincularse por separado para controles directos. La autorización puede caducar o ser revocada por Spotify; en ese caso se permite volver a conectar.
- Se adaptan pruebas de servidor para migración, persistencia, renovación, revocación, aislamiento y desconexión concurrente; se prueba la interfaz del administrador y la opción de Spotify de AmorMio con SDK simulado. No se cambian los secretos de Netlify ni se comparte una suscripción Premium.

## Rediseño editorial — propuesta para revisión (19/12/2026)

- Portada más íntima en vino, rosa empolvado y marfil; tipografía editorial, espaciado uniforme, botones con bordes suaves y contraste reforzado. Se conservan las cartas, fechas y medios, animaciones de las sorpresas, museo y juego.
- Nuestros planes muestra primero las fechas importantes y después el acceso compartido y el formulario de cita en dos columnas cuando hay espacio; en móvil sigue el orden natural de lectura. Se preservan los identificadores y controles de sincronización.
- Spotify se acopla abajo a la derecha en escritorio y se centra en móvil, conservando el embed oficial de 152 px, controles, estados y avisos de autorización. El espacio privado mantiene su fondo claro, con una paleta cálida coherente.
- Sin modificaciones a JavaScript, almacenamiento, autenticación, OAuth ni configuración Netlify. No se escribe en datos reales. Este PR es únicamente una propuesta visual: el nuevo Deploy Preview, si se genera, puede mostrar el acceso privado no disponible porque el backend de pruebas está limitado al host del PR 2. No ampliar esa autorización ni reutilizar los datos de producción para revisar el diseño.
- `npm test`: 25/25 aprobadas. Playwright intentado, bloqueado al iniciar Chromium porque el ejecutable real no existe en este entorno. Se añaden comprobaciones de orden, anchos y acceso táctil para CI; pendiente revisar visualmente la vista de prueba con medios y Spotify real. Mantener el PR en borrador hasta la aprobación del dueño.

## Orden por prioridad — revisión del dueño (19/12/2026)

- Día a día: tiempo juntos, planes (acceso directo en el menú), rincón de ella, diario y acuerdos.
- Historia: comienzo, línea de tiempo, museo, razones y constelación.
- Sorpresas: días especiales (con el contenido plegado intacto), cuatro meses, cápsula, minijuego y carta final como cierre emotivo.
- Menú Más agrupado en las mismas secciones; las 15 anclas originales siguen siendo únicas. Se mantiene el enlace directo a Recuerdos. No se cambia contenido, comportamiento ni almacenamiento.
- `npm test`: 26/26 aprobadas, incluida comprobación del orden y acceso directo a Planes. La CI del rediseño anterior fue exitosa; pendiente CI de esta versión y revisión del dueño en el mismo Deploy Preview PR 7.


## Razones y aniversario dentro del rediseño editorial (19/12/2026)

- Se conserva el rediseño editorial del PR 7, los tres capítulos y sus grupos de navegación. No se usa el PR 8 como base porque partía de producción y no incluía este diseño.
- Las 11 razones conservan sus textos e iconos; se presentan como tarjetas con medallones, tres columnas en escritorio y dos en móvil, con los colores del rediseño. Se respeta la preferencia de movimiento reducido.
- «Feliz 4 meses» queda dentro de la carpeta Días especiales (3 sorpresas), conservando su fecha, página y acceso directo desde el menú. La navegación abre la carpeta automáticamente. Se mantiene el orden de capítulos y todas las demás secciones.

- `npm test`: 27/27 aprobadas en una copia de los archivos fuente, incluidas las pruebas de orden de capítulos y de la carpeta. Chromium sigue sin ejecutable en este entorno (la ejecución anterior quedó bloqueada); se añade una prueba funcional al conjunto de Playwright para CI. Pendiente revisión visual del mismo Deploy Preview del PR 7. No se modifica producción, Netlify ni almacenamiento real.
