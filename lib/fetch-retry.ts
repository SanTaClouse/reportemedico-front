/**
 * fetch con tiempo límite y UN reintento para lecturas.
 *
 * La API vive en Render: durante un redeploy o un reinicio el pedido tarda o
 * devuelve 502/503/504. Antes el admin mostraba error y había que recargar a
 * mano; ahora una lectura que falla así se reintenta sola, con más margen.
 *
 * Solo GET/HEAD: reintentar una escritura podría duplicarla.
 */
const RETRY_STATUS = new Set([502, 503, 504])
const RETRY_TIMEOUT_MS = 20000

export async function fetchWithRetry(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase()
  const attempt = (ms: number) => fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(ms) })
  // Escrituras, o quien maneja su propia señal de corte: un solo intento
  if ((method !== 'GET' && method !== 'HEAD') || init.signal) return attempt(timeoutMs)

  try {
    const res = await attempt(timeoutMs)
    if (!RETRY_STATUS.has(res.status)) return res
  } catch {
    // tiempo agotado o red caída: se reintenta abajo
  }
  await new Promise((r) => setTimeout(r, 1000))
  return attempt(RETRY_TIMEOUT_MS)
}
