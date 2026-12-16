# Comprobaciones automáticas

Antes de publicar una versión, Axonodo visita tu origen y revisa algunas cosas. Las que **bloquean** impiden publicar; las que **avisan** no, pero los administradores de cada comunidad las ven al instalar tu app o aprobar una versión.

Puedes correrlas antes de publicar con **Comprobar ahora** en el borrador, y en la versión publicada con **Comprobar de nuevo**. Axonodo también las repite cada semana.

| Comprobación | Nivel 0 | Nivel 1 | Nivel 2 |
|---|---|---|---|
| La ruta de inicio responde 200 por HTTPS | Bloquea | Bloquea | Bloquea |
| El aviso de privacidad responde 200 | Bloquea | Bloquea | Bloquea |
| `/.well-known/miniapp.json` trae tu `clientId` | Avisa | Bloquea | Bloquea |
| `frame-ancestors` deja abrirla en Axonodo | No aplica | Bloquea | Bloquea |
| Manda alguna regla de marco (y no deja abrirla en cualquier sitio) | No aplica | Avisa | Avisa |
| Cabeceras de seguridad: HSTS, `nosniff`, CSP, `Referrer-Policy` | Avisa | Avisa | Avisa |
| Se vio cargar el SDK | No aplica | No aplica | Avisa |

## El archivo de propiedad

Sirve en tu origen `/.well-known/miniapp.json`:

```json
{ "clientId": "ci_…" }
```

Si el mismo origen atiende dos entornos de Axonodo (pruebas y producción), con credenciales distintas:

```json
{ "clientIds": ["ci_…", "ci_…"] }
```

El `clientId` no es secreto; el secreto nunca va aquí. Es como Axonodo sabe que el origen es tuyo y que nadie registró tu sitio a tu nombre.

## "Se vio cargar el SDK"

Axonodo no ejecuta tu página. Esta comprobación pasa cuando alguien abre la versión dentro de Axonodo y el SDK se presenta. Antes de publicar una versión nueva, ábrela una vez en modo desarrollo (**Pruebas**, en la página de tu app).

## Cómo pide Axonodo tus páginas

Con un `GET` sin cookies, desde los servidores de Axonodo. Espera 5 s por petición, sigue hasta 3 redirecciones sin salir de tu origen (en nivel 0 la ruta de inicio sí puede redirigir a otro sitio, por ejemplo a un login) y solo acepta nombres de dominio públicos: no IPs ni `localhost`. Si tu ruta de inicio pide sesión, que responda 200 igual (con una pantalla de "abre esta app desde Axonodo", por ejemplo), no un 401 ni una redirección a otro dominio.

## Si una versión publicada empieza a fallar

No sale del directorio sola. Los administradores ven el resultado de la última revisión, así que arréglalo y vuelve a comprobar.
