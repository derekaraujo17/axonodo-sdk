# Si algo no funciona

| Lo que ves | Qué revisar |
|---|---|
| Google dice que el acceso está bloqueado o que la app no está verificada | Tu cuenta no está en la lista de acceso de Axonodo. Pide al equipo que la agregue ([README](README.md#dónde-está-axonodo)) |
| La app sale en blanco dentro de Axonodo y la consola habla de `frame-ancestors` o de que no se dejó enmarcar | Tu cabecera `Content-Security-Policy: frame-ancestors` tiene que incluir el origen exacto de Axonodo, y no debes mandar `X-Frame-Options` ([navegadores.md](navegadores.md)) |
| `listo` termina en `TIEMPO_AGOTADO` | El `origenAnfitriona` del cliente no es el del Axonodo donde abriste la app (¿pruebas contra producción con el origen de otro entorno?), o creaste dos clientes en la misma página. En modo desarrollo, Axonodo te lo avisa en pantalla a los 10 s |
| `listo` termina en `NO_SOPORTADO` | Abriste tu app directo, fuera de Axonodo. Ábrela desde **Pruebas** en la página de tu app |
| `login()` responde `NO_SOPORTADO` | La versión cargada no es de nivel 2 (con SDK). El nivel se cambia con una versión nueva |
| Un método responde `PERMISO_DENEGADO` | Tu versión no declara lo que pide ese método (la cámara para `escanearQR`, las notificaciones para `permitirNotificaciones`, el dato para `solicitarAlcances`) |
| `login()` responde `NO_INTEGRANTE` | Tu cuenta no es integrante activa de esa comunidad |
| El canje responde `CREDENCIALES` | El `clientId` o el secreto están mal, o son de otro entorno de Axonodo. Si perdiste el secreto, genera otro |
| El canje responde `CODIGO_INVALIDO` | El código ya se usó, pasó más de un minuto, o lo canjeaste con las credenciales de otra app. Pide otro con `login()` |
| El canje responde `NO_AUTORIZADA` | La persona quitó su autorización, la app está pausada o suspendida en esa comunidad, o la versión ya no se puede abrir ahí |
| La sesión de tu app se pierde en iPhone o Mac | La guardas en una cookie; dentro del iframe Safari la bloquea. Usa un token en `sessionStorage` ([servidor.md](servidor.md#tu-sesión)) |
| No puedes publicar | Abre la versión en borrador, pulsa **Comprobar ahora** y arregla lo que diga ([comprobaciones.md](comprobaciones.md)). No se publica con origen `localhost` ni sin cambios sensibles |
| "Se vio cargar el SDK" sale en aviso | Abre la versión una vez en modo desarrollo antes de publicar |
| Publicaste y nadie la ve | Publicar la pone en el directorio; la administración de cada comunidad decide si la instala |
| Un método responde `LIMITE` | Hiciste demasiadas peticiones seguidas, o ya hay un diálogo de Axonodo abierto. Espera; no repitas en un ciclo ([sdk.md](sdk.md#topes)) |
| Los avisos no llegan | La persona tiene que haber aceptado `permitirNotificaciones()`, y hay un máximo de 10 por día por persona. Sin notificaciones del navegador, llegan solo a su campana de Axonodo |
