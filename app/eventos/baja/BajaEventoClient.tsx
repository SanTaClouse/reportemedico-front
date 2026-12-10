'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, Loader2, MailX } from 'lucide-react'
import { unsubscribeFromEvent } from '@/lib/api-eventos'

type State = { status: 'idle' | 'loading' | 'ok' | 'error'; eventName?: string; message?: string }

/**
 * Baja de los correos posteriores a un evento. A diferencia del newsletter,
 * pide un clic: los antivirus de correo corporativo abren los links solos y
 * darían de baja a gente que nunca lo pidió.
 */
export default function BajaEventoClient({ t }: { t: string }) {
  const [state, setState] = useState<State>(
    t ? { status: 'idle' } : { status: 'error', message: 'El enlace de baja está incompleto.' },
  )

  const confirmar = () => {
    setState({ status: 'loading' })
    unsubscribeFromEvent(t)
      .then((res) => setState({ status: 'ok', eventName: res.eventName }))
      .catch((err) => setState({ status: 'error', message: (err as Error).message }))
  }

  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-8">
        {(state.status === 'idle' || state.status === 'loading') && (
          <>
            <MailX size={36} className="mx-auto text-[var(--color-text-muted)] mb-4" strokeWidth={1.6} />
            <h1 className="font-display font-bold text-xl text-[var(--color-text-primary)] mb-2">
              ¿Dejar de recibir correos de este evento?
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)]">
              No te enviaremos más mensajes sobre este evento. No afecta el newsletter ni otros correos de Reporte Médico.
            </p>
            <button
              onClick={confirmar}
              disabled={state.status === 'loading'}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {state.status === 'loading' && <Loader2 size={16} className="animate-spin" />} Sí, darme de baja
            </button>
          </>
        )}

        {state.status === 'ok' && (
          <>
            <CheckCircle2 size={36} className="mx-auto text-green-600 mb-4" strokeWidth={1.6} />
            <h1 className="font-display font-bold text-xl text-[var(--color-text-primary)] mb-2">Listo, te diste de baja</h1>
            <p className="text-sm text-[var(--color-text-secondary)]">
              No recibirás más correos sobre el {state.eventName}.
            </p>
          </>
        )}

        {state.status === 'error' && (
          <>
            <AlertTriangle size={36} className="mx-auto text-amber-500 mb-4" strokeWidth={1.6} />
            <h1 className="font-display font-bold text-xl text-[var(--color-text-primary)] mb-2">
              No pudimos procesar la baja
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)]">
              {state.message || 'El enlace no es válido.'} Si el problema sigue, respóndenos el correo y te damos de baja a mano.
            </p>
          </>
        )}

        <Link href="/" className="inline-block mt-6 text-sm font-semibold text-[var(--color-primary,#001450)] hover:underline">
          Volver al inicio
        </Link>
      </div>
    </div>
  )
}
