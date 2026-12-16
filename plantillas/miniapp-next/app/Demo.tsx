"use client";

import { crearCliente, esErrorAxonodo, type Cliente, type InfoInicio, type Tema } from "@axonodo/miniapp-sdk";
import { useEffect, useRef, useState } from "react";

/**
 * Lo mínimo de una mini app: crear el cliente del SDK, esperar el saludo de
 * la anfitriona y llamar a sus métodos.
 *
 * El cliente se crea con el origen exacto de la anfitriona: el SDK descarta
 * cualquier mensaje que venga de otro lado.
 */
const ORIGEN_ANFITRIONA = process.env.NEXT_PUBLIC_ORIGEN_ANFITRIONA ?? "";

type Estado =
  | { tipo: "conectando" }
  | { tipo: "lista"; info: InfoInicio }
  | { tipo: "fuera" }
  | { tipo: "error"; mensaje: string };

type Renglon = { id: number; ok: boolean; texto: string };

/** Lo que devuelve el backend de la app (`/api/sesion`), ver `lib/axonodo.ts`. */
interface Sesion {
  openid: string;
  comunidad: { id: string; nombre: string };
  perfil: {
    nombre?: string;
    correo?: string;
    tipo?: { nombre: string } | null;
    grupo?: { nombre: string; etiqueta: string } | null;
  };
  alcances: string[];
  roles?: string[];
  rolesSimulados?: true;
  subcomunidades?: { nombre: string; administra: boolean }[];
  abiertaDesde?: { nombre: string } | null;
  /** Opcional: una sesión guardada antes de `vincular()` no lo trae. */
  vinculado?: boolean;
  vence: number;
}

/**
 * Una sesión por comunidad: la misma persona tiene otro `openid` en
 * otra, y la app guarda sus datos por separado. En `sessionStorage` y no en
 * cookies, que dentro del iframe son de terceros.
 */
const claveSesion = (comunidadId: string) => `sesion:${comunidadId}`;

function leerGuardada(comunidadId: string): { token: string; sesion: Sesion } | null {
  try {
    const guardada = JSON.parse(sessionStorage.getItem(claveSesion(comunidadId)) ?? "null") as {
      token: string;
      sesion: Sesion;
    } | null;
    return guardada && guardada.sesion.vence > Date.now() ? guardada : null;
  } catch {
    return null;
  }
}

function describir(error: unknown): string {
  if (esErrorAxonodo(error)) return `${error.codigo}: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}

export function Demo() {
  const cliente = useRef<Cliente | null>(null);
  const [estado, setEstado] = useState<Estado>({ tipo: "conectando" });
  const [tema, setTema] = useState<Tema>("claro");
  const [registro, setRegistro] = useState<Renglon[]>([]);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  /** Qué se está esperando; mientras tanto, los botones se apagan. */
  const [ocupado, setOcupado] = useState<string | null>(null);
  /** A qué otra mini app de la comunidad lleva "Abrir otra app". */
  const [otraApp, setOtraApp] = useState("reportes");
  const token = useRef<string | null>(null);
  const siguiente = useRef(1);

  useEffect(() => {
    let c: Cliente;
    try {
      c = crearCliente({ origenAnfitriona: ORIGEN_ANFITRIONA });
    } catch (error) {
      setEstado({ tipo: "error", mensaje: describir(error) });
      return;
    }
    cliente.current = c;
    c.listo.then(
      (info) => {
        setEstado({ tipo: "lista", info });
        setTema(info.tema);
        const guardada = leerGuardada(info.comunidad.id);
        if (guardada) {
          token.current = guardada.token;
          setSesion(guardada.sesion);
        }
      },
      (error) => {
        if (esErrorAxonodo(error) && error.codigo === "NO_SOPORTADO") setEstado({ tipo: "fuera" });
        else setEstado({ tipo: "error", mensaje: describir(error) });
      },
    );
    const dejar = c.escuchar("tema", ({ tema: nuevo }) => setTema(nuevo));
    return () => {
      dejar();
      c.desconectar();
      cliente.current = null;
    };
  }, []);

  // El tema de la anfitriona, para que la app no desentone dentro de ella.
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);

  async function probar(nombre: string, llamada: (c: Cliente) => Promise<unknown>) {
    const c = cliente.current;
    if (!c) return;
    const id = siguiente.current++;
    setOcupado(nombre);
    try {
      const resultado = await llamada(c);
      const texto = resultado === undefined ? "listo" : JSON.stringify(resultado);
      setRegistro((r) => [{ id, ok: true, texto: `${nombre} → ${texto}` }, ...r].slice(0, 8));
    } catch (error) {
      setRegistro((r) => [{ id, ok: false, texto: `${nombre} → ${describir(error)}` }, ...r].slice(0, 8));
    } finally {
      setOcupado(null);
    }
  }

  /**
   * `login()` da un código; el backend de la app lo canjea y abre su propia
   * sesión. `vincular()` da uno igual, pero siempre pregunta y el canje deja el
   * vínculo: es para apps que ya tienen sus usuarios. La plantilla no tiene
   * login propio, así que la cuenta es de mentira.
   */
  async function entrar(c: Cliente, comunidadId: string, vincular = false) {
    const { codigo } = vincular ? await c.vincular({ cuenta: "cuenta-de-prueba@plantilla" }) : await c.login();
    const respuesta = await fetch("/api/sesion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo }),
    });
    const datos = (await respuesta.json()) as { token?: string; sesion?: Sesion; error?: string };
    if (!respuesta.ok || !datos.token || !datos.sesion) throw new Error(datos.error ?? "El backend no abrió la sesión.");
    token.current = datos.token;
    setSesion(datos.sesion);
    try {
      sessionStorage.setItem(claveSesion(comunidadId), JSON.stringify({ token: datos.token, sesion: datos.sesion }));
    } catch {
      // Sin sessionStorage la sesión dura lo que dure la página.
    }
    return { openid: datos.sesion.openid };
  }

  /** Le pide al backend que mande un aviso a esta persona (`POST /api/v1/notificaciones`). */
  async function mandarAviso() {
    const respuesta = await fetch("/api/avisar", {
      method: "POST",
      headers: { Authorization: `Bearer ${token.current ?? ""}` },
    });
    const datos = (await respuesta.json()) as Record<string, unknown>;
    if (!respuesta.ok) throw new Error(String(datos.error ?? respuesta.status));
    return datos;
  }

  async function preguntarAlBackend() {
    const respuesta = await fetch("/api/yo", { headers: { Authorization: `Bearer ${token.current ?? ""}` } });
    const datos = (await respuesta.json()) as Record<string, unknown>;
    if (!respuesta.ok) throw new Error(String(datos.error ?? respuesta.status));
    return datos;
  }

  if (estado.tipo === "conectando") {
    return (
      <main>
        <p className="apagado">Conectando con la anfitriona…</p>
      </main>
    );
  }

  if (estado.tipo === "fuera") {
    return (
      <main>
        <h1>Esta es una mini app</h1>
        <p>Se abre desde la anfitriona, dentro de una comunidad. Por su cuenta no hace nada.</p>
      </main>
    );
  }

  if (estado.tipo === "error") {
    return (
      <main>
        <h1>No se pudo conectar</h1>
        <p className="error">{estado.mensaje}</p>
      </main>
    );
  }

  const { info } = estado;
  return (
    <main>
      <h1>Hola desde la plantilla</h1>
      <p className="apagado">La anfitriona contestó el saludo. Esto es lo que la app sabe al arrancar:</p>

      <dl>
        <dt>Comunidad</dt>
        <dd>
          {info.comunidad.nombre} {info.comunidad.verificada ? "(verificada)" : "(no verificada)"}
        </dd>
        <dt>Id de la comunidad</dt>
        <dd className="mono">{info.comunidad.id}</dd>
        <dt>Abierta desde</dt>
        <dd>{info.abiertaDesde ? info.abiertaDesde.nombre : "la comunidad"}</dd>
        <dt>Versión</dt>
        <dd>
          {info.version} · modo {info.modo}
        </dd>
        <dt>Tema</dt>
        <dd>{tema}</dd>
        <dt>miniAppId</dt>
        <dd className="mono">{info.miniAppId}</dd>
      </dl>

      {sesion && (
        <section className="sesion">
          <h2>Tu sesión en {sesion.comunidad.nombre}</h2>
          <p className="apagado">Lo que el backend de la app recibió al canjear el código:</p>
          <dl>
            <dt>Nombre</dt>
            <dd>{sesion.perfil.nombre ?? "—"}</dd>
            <dt>Correo</dt>
            <dd>{sesion.perfil.correo ?? "—"}</dd>
            <dt>Tipo</dt>
            <dd>{sesion.perfil.tipo === undefined ? "—" : (sesion.perfil.tipo?.nombre ?? "sin tipo")}</dd>
            <dt>{sesion.perfil.grupo?.etiqueta ?? "Grupo"}</dt>
            <dd>
              {sesion.perfil.grupo === undefined
                ? "—"
                : sesion.perfil.grupo
                  ? `${sesion.perfil.grupo.nombre} (lo eligió la persona)`
                  : "sin grupo"}
            </dd>
            <dt>Roles</dt>
            <dd className="mono">
              {sesion.roles && sesion.roles.length > 0 ? sesion.roles.join(", ") : "ninguno"}
              {sesion.rolesSimulados && " (simulados)"}
            </dd>
            <dt>Subcomunidades</dt>
            <dd>
              {sesion.subcomunidades && sesion.subcomunidades.length > 0
                ? sesion.subcomunidades.map((s) => (s.administra ? `${s.nombre} (la administra)` : s.nombre)).join(", ")
                : "ninguna"}
            </dd>
            <dt>Vinculada</dt>
            <dd>{sesion.vinculado ? "sí (cuenta-de-prueba@plantilla)" : "no"}</dd>
            <dt>openid</dt>
            <dd className="mono">{sesion.openid}</dd>
          </dl>
          <p className="apagado chico">
            «—» es un dato que la app no pidió. El openid cambia en cada comunidad.
          </p>
        </section>
      )}

      <fieldset className="botones" disabled={ocupado !== null}>
        <button type="button" onClick={() => probar("login() y canje", (c) => entrar(c, info.comunidad.id))}>
          Iniciar sesión
        </button>
        <button type="button" onClick={() => probar("vincular() y canje", (c) => entrar(c, info.comunidad.id, true))}>
          Vincular mi cuenta
        </button>
        {sesion && (
          <button type="button" onClick={() => probar("GET /api/yo", () => preguntarAlBackend())}>
            Preguntar al backend
          </button>
        )}
        {sesion && (
          <button type="button" onClick={() => probar("POST /api/avisar", () => mandarAviso())}>
            Mandarme un aviso
          </button>
        )}
        <button type="button" onClick={() => probar("obtenerAlcances()", (c) => c.obtenerAlcances())}>
          Ver datos autorizados
        </button>
        <button type="button" onClick={() => probar("solicitarAlcances()", (c) => c.solicitarAlcances(["PERFIL_GRUPO"]))}>
          Pedir el grupo
        </button>
        <button type="button" onClick={() => probar("establecerTitulo()", (c) => c.establecerTitulo("Probando el SDK"))}>
          Poner subtítulo
        </button>
        <button type="button" onClick={() => probar("establecerTitulo('')", (c) => c.establecerTitulo(""))}>
          Quitar subtítulo
        </button>
        <button
          type="button"
          onClick={() => probar("escanearQR()", (c) => c.escanearQR({ titulo: "Cualquier código, para probar" }))}
        >
          Escanear un QR
        </button>
        <button
          type="button"
          onClick={() =>
            probar("compartir()", (c) =>
              c.compartir({ titulo: "Plantilla de Axonodo", texto: "Así se ve compartir desde una mini app.", ruta: "/" }),
            )
          }
        >
          Compartir
        </button>
        <button type="button" onClick={() => probar("permitirNotificaciones()", (c) => c.permitirNotificaciones())}>
          Permitir avisos
        </button>
        <button type="button" onClick={() => probar("abrirEnlace()", (c) => c.abrirEnlace({ url: "https://example.com/" }))}>
          Abrir example.com
        </button>
        <span className="otra-app">
          <input
            value={otraApp}
            onChange={(e) => setOtraApp(e.target.value.trim())}
            aria-label="Slug de otra mini app de la comunidad"
            spellCheck={false}
          />
          <button type="button" onClick={() => probar("abrirMiniApp()", (c) => c.abrirMiniApp({ slug: otraApp }))}>
            Abrir otra app
          </button>
        </span>
        <button type="button" onClick={() => probar("cerrar()", (c) => c.cerrar())}>
          Cerrar
        </button>
      </fieldset>
      {ocupado && (
        <p className="apagado" role="status">
          Esperando {ocupado}…
        </p>
      )}

      {registro.length > 0 && (
        <ul className="registro">
          {registro.map((r) => (
            <li key={r.id} className={r.ok ? "" : "error"}>
              {r.texto}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
