import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchWithRetry } from '@/lib/fetch-retry'

const ok = () => new Response('{}', { status: 200 })
const status = (n: number) => new Response('', { status: n })

describe('fetchWithRetry', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('GET que responde bien: un solo intento', async () => {
    const f = vi.fn().mockResolvedValue(ok())
    vi.stubGlobal('fetch', f)
    const res = await fetchWithRetry('https://api/x', {}, 1000)
    expect(res.status).toBe(200)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('GET con 503 (servidor despertando): reintenta una vez', async () => {
    const f = vi.fn().mockResolvedValueOnce(status(503)).mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', f)
    const res = await fetchWithRetry('https://api/x', {}, 1000)
    expect(res.status).toBe(200)
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('GET con tiempo agotado: reintenta una vez', async () => {
    const f = vi.fn().mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError')).mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', f)
    expect((await fetchWithRetry('https://api/x', {}, 1000)).status).toBe(200)
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('un 404 o 401 no se reintenta', async () => {
    const f = vi.fn().mockResolvedValue(status(401))
    vi.stubGlobal('fetch', f)
    expect((await fetchWithRetry('https://api/x', {}, 1000)).status).toBe(401)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('POST nunca se reintenta (podría duplicar la acción)', async () => {
    const f = vi.fn().mockResolvedValue(status(503))
    vi.stubGlobal('fetch', f)
    expect((await fetchWithRetry('https://api/x', { method: 'POST' }, 1000)).status).toBe(503)
    expect(f).toHaveBeenCalledTimes(1)
  })
})
