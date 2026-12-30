'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  AlertTriangle, Check, Eye, Loader2, Mail, MailX, MessageCircle, Plus, Save, Search, Send, Trash2, Undo2, UserCheck,
  UserX, Users, X,
} from 'lucide-react'
import {
  AUDIENCE_LABELS, clearWhatsapp, createMessage, deleteMessage, fillPlaceholders, getMessageRecipients,
  previewMessage, recordWhatsapp, sendMessage, testMessage, updateMessage,
  type AdminEvent, type EventMessage, type MessageAudience, type MessageContent, type MessageRecipient,
} from '@/lib/api-eventos'

/** Tope diario del plan gratuito de Brevo (mismo valor que EventVolumeAlert) */
const BREVO_FREE_DAILY = 300

const FIRMA = 'Equipo de Reporte Médico'

/**
 * Solo el mensaje a los que asistieron arranca con un texto de base. Los demás
 * públicos arrancan en blanco: el cliente no quiere un "te extrañamos" de
 * plantilla (2026-12-10); si les escribe, el texto lo redacta el equipo.
 */
const ATTENDED_DRAFT = {
  subject: 'Gracias por acompañarnos en el {evento}',
  body:
    'Hola {nombre},\n\n' +
    'Gracias por acompañarnos en el {evento}. Tu presencia hizo posible un encuentro de aprendizaje e intercambio entre los profesionales de la salud del país.\n\n' +
    'Muy pronto te compartiremos lo mejor del foro y las novedades de los próximos encuentros de Reporte Médico.\n\n' +
    '¡Nos vemos en la próxima edición!\n\n' +
    FIRMA,
  whatsappText:
    'Hola {nombre}, te saluda el equipo de Reporte Médico. ¡Gracias por acompañarnos en el {evento}! Fue un gusto tenerte con nosotros.',
}
const BLANK = { subject: '', body: '', whatsappText: '' }

const STATUS_BADGE: Record<EventMessage['status'], { label: string; cls: string }> = {
  DRAFT: { label: 'Borrador', cls: 'bg-[var(--color-surface-2)] text-[var(--color-text-secondary)]' },
  SENDING: { label: 'Enviando…', cls: 'bg-amber-100 text-amber-800' },
  SENT: { label: 'Enviado', cls: 'bg-emerald-100 text-emerald-800' },
}

const fecha = (d: string) =>
  new Date(d).toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo', dateStyle: 'short', timeStyle: 'short' })

const input =
  'w-full px-3 py-2 border border-[var(--color-border)] rounded-lg text-sm bg-[var(--color-surface)] text-[var(--color-text-primary)] disabled:opacity-60'
const label = 'block text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] mb-1'
const btn =
  'inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-text-secondary)] hover:border-primary/40 hover:text-primary disabled:opacity-40'
const btnPrimary =
  'inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40'

export default function CommunicateTab({
  event, messages, openId, token,
}: {
  event: AdminEvent
  messages: EventMessage[]
  openId: string | null
  token: string
}) {
  const router = useRouter()
  const [creating, setCreating] = useState<MessageAudience | null>(null)
  const open = messages.find((m) => m.id === openId) ?? messages[0] ?? null
  const s = event.stats

  const openMessage = (id: string) => router.push(`/admin/eventos/${event.id}?tab=comunicar&msg=${id}`)

  const create = async (audience: MessageAudience) => {
    setCreating(audience)
    try {
      const d = audience === 'ATTENDED' ? ATTENDED_DRAFT : BLANK
      const msg = await createMessage(event.id, { audience, ...d, ctaLabel: null, ctaUrl: null }, token)
      openMessage(msg.id)
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setCreating(null)
    }
  }

  // Mientras sale un lote, los números se actualizan solos
  const anySending = messages.some((m) => m.status === 'SENDING')
  useEffect(() => {
    if (!anySending) return
    const t = setInterval(() => router.refresh(), 5000)
    return () => clearInterval(t)
  }, [anySending, router])

  // Pocos ingresos registrados frente a los aprobados: casi seguro el escáner no se usó con todos
  const lowAttendanceData = s.approved > 0 && s.attended < s.approved * 0.5

  return (
    <div className="space-y-5">
      {lowAttendanceData && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
            <AlertTriangle size={16} className="text-amber-600" />
            Solo {s.attended} de {s.approved} aprobados figuran como asistentes
          </p>
          <p className="mt-1 text-[var(--color-text-secondary)]">
            Si entró gente sin escanear el QR, márcala antes de enviar para que el mensaje también les llegue. En{' '}
            <Link
              href={`/admin/eventos/${event.id}?status=APPROVED&attended=no`}
              className="font-semibold text-primary hover:underline"
            >
              Inscritos → No asistieron
            </Link>{' '}
            selecciona a quienes fueron y usa <strong>Asistió</strong>.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          onClick={() => create('ATTENDED')}
          disabled={!!creating}
          className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary-pale p-4 text-left hover:border-primary disabled:opacity-50"
        >
          <span className="rounded-lg bg-primary p-2 text-white">
            {creating === 'ATTENDED' ? <Loader2 size={18} className="animate-spin" /> : <UserCheck size={18} />}
          </span>
          <span>
            <span className="flex items-center gap-1 text-sm font-semibold text-[var(--color-text-primary)]">
              <Plus size={13} /> Contactar a los que asistieron
            </span>
            <span className="text-xs text-[var(--color-text-muted)]">
              {s.attended} persona{s.attended === 1 ? '' : 's'} · arranca con un texto de agradecimiento editable
            </span>
          </span>
        </button>

        {/* Opcional y sin texto de base: nada de "te extrañamos" de plantilla */}
        <div className="text-xs text-[var(--color-text-muted)]">
          <p>Opcional, el mensaje arranca en blanco:</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {(['NO_SHOW', 'ALL'] as MessageAudience[]).map((a) => {
              const n = a === 'NO_SHOW' ? s.noShow : s.approved
              const Icon = a === 'NO_SHOW' ? UserX : Users
              return (
                <button
                  key={a}
                  onClick={() => create(a)}
                  disabled={!!creating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-medium text-[var(--color-text-secondary)] hover:border-primary/40 hover:text-primary disabled:opacity-50"
                >
                  {creating === a ? <Loader2 size={13} className="animate-spin" /> : <Icon size={13} />}
                  Escribir a «{AUDIENCE_LABELS[a]}» ({n})
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {messages.length === 0 ? (
        <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-10 text-center text-sm text-[var(--color-text-muted)]">
          Todavía no hay mensajes. Nada se envía solo: cada correo sale únicamente cuando alguien del equipo toca «Enviar» y
          lo confirma.
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          <ul className="space-y-2">
            {messages.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => openMessage(m.id)}
                  className={`w-full rounded-xl border p-3 text-left ${
                    open?.id === m.id
                      ? 'border-primary bg-primary-pale'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--color-text-secondary)]">{AUDIENCE_LABELS[m.audience]}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[m.status].cls}`}>
                      {STATUS_BADGE[m.status].label}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm font-medium text-[var(--color-text-primary)]">
                    {m.subject || <span className="italic text-[var(--color-text-muted)]">(sin asunto)</span>}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                    <Mail size={10} className="inline -mt-0.5" /> {m.counts.emailSent}/{m.counts.audience}
                    {' · '}
                    <MessageCircle size={10} className="inline -mt-0.5" /> {m.counts.whatsapp}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          {open && <MessagePanel key={open.id} event={event} message={open} token={token} />}
        </div>
      )}
    </div>
  )
}

// ─── Un mensaje: editor, envío por correo y WhatsApp ─────────────────────────

function MessagePanel({ event, message, token }: { event: AdminEvent; message: EventMessage; token: string }) {
  const router = useRouter()
  const isDraft = message.status === 'DRAFT'
  const [draft, setDraft] = useState({
    audience: message.audience,
    subject: message.subject,
    body: message.body,
    ctaLabel: message.ctaLabel ?? '',
    ctaUrl: message.ctaUrl ?? '',
    whatsappText: message.whatsappText ?? '',
  })
  const [working, setWorking] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null)
  const [testTo, setTestTo] = useState('')
  const c = message.counts

  useEffect(() => {
    setTestTo(localStorage.getItem('rm_event_test_email') ?? '')
  }, [])

  const content = (): MessageContent => ({
    subject: draft.subject,
    body: draft.body,
    ctaLabel: draft.ctaLabel.trim() || null,
    ctaUrl: draft.ctaUrl.trim() || null,
  })

  const dirty =
    draft.audience !== message.audience ||
    draft.subject !== message.subject ||
    draft.body !== message.body ||
    draft.ctaLabel !== (message.ctaLabel ?? '') ||
    draft.ctaUrl !== (message.ctaUrl ?? '') ||
    draft.whatsappText !== (message.whatsappText ?? '')

  const run = async (key: string, fn: () => Promise<void>) => {
    setWorking(key)
    try {
      await fn()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setWorking(null)
    }
  }

  const save = () =>
    updateMessage(
      event.id,
      message.id,
      isDraft
        ? { ...content(), audience: draft.audience, whatsappText: draft.whatsappText.trim() || null }
        : { whatsappText: draft.whatsappText.trim() || null },
      token,
    )

  const onSave = () =>
    run('save', async () => {
      await save()
      toast.success('Guardado')
      router.refresh()
    })

  const onPreview = () =>
    run('preview', async () => {
      setPreview(await previewMessage(event.id, content(), token))
    })

  const onTest = () =>
    run('test', async () => {
      if (!testTo.trim()) throw new Error('Escribe el correo al que mandar la prueba')
      localStorage.setItem('rm_event_test_email', testTo.trim())
      const res = await testMessage(event.id, { ...content(), to: testTo.trim() }, token)
      if (!res.smtp) toast.warning('SMTP no configurado: el correo no salió (modo local).')
      else if (res.sent) toast.success(`Prueba enviada a ${res.to}`)
      else toast.error(`El servidor de correo no aceptó el envío: ${res.error ?? 'sin detalle'}`, { duration: 15000 })
    })

  const toSend = isDraft ? null : c.notYetEmailed
  const onSend = () => {
    const n = isDraft ? c.audience - c.optedOut : c.notYetEmailed
    const ok = confirm(
      (isDraft
        ? `Vas a enviar «${fillPlaceholders(draft.subject, 'Nombre', event.name)}» a ${n} persona${n === 1 ? '' : 's'} (${AUDIENCE_LABELS[draft.audience]}).`
        : `Vas a enviar el correo a ${n} persona${n === 1 ? '' : 's'} que todavía no lo recibieron.`) +
        '\n\nNo se puede deshacer. Después de enviar ya no se puede editar el correo.' +
        (n > BREVO_FREE_DAILY ? `\n\nSon más de ${BREVO_FREE_DAILY}: con el plan gratuito de Brevo, el resto sale mañana.` : ''),
    )
    if (!ok) return
    void run('send', async () => {
      if (isDraft && dirty) await save()
      try {
        const res = await sendMessage(event.id, message.id, token)
        if (!res.smtp) toast.warning('SMTP no configurado en el servidor: los correos no salen.')
        else toast.success(`${res.queued} correo${res.queued === 1 ? '' : 's'} en camino`)
      } catch (e) {
        // Sin respuesta a tiempo el envío pudo haberse encolado igual: no es seguro que falló.
        // Volver a tocar "Enviar" no duplica (a nadie le llega dos veces).
        if ((e as Error).name === 'TimeoutError' || /abort|timeout/i.test((e as Error).message)) {
          toast.warning('El servidor tardó en responder. Revisa los números en unos segundos antes de volver a enviar.', {
            duration: 12000,
          })
        } else throw e
      } finally {
        router.refresh()
      }
    })
  }

  const onDelete = () => {
    if (!confirm('¿Borrar este borrador?')) return
    void run('delete', async () => {
      await deleteMessage(event.id, message.id, token)
      router.push(`/admin/eventos/${event.id}?tab=comunicar`)
      router.refresh()
    })
  }

  // El público del select puede no estar guardado: el número es el del evento
  const audienceCount =
    draft.audience === 'ATTENDED' ? event.stats.attended : draft.audience === 'NO_SHOW' ? event.stats.noShow : event.stats.approved

  return (
    <div className="space-y-5">
      {/* ── Correo ── */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
            <Mail size={17} className="text-primary" /> Correo
          </h2>
          {message.createdByName && (
            <span className="text-xs text-[var(--color-text-muted)]">
              Creado por {message.createdByName} · {fecha(message.createdAt)}
            </span>
          )}
        </div>

        {!isDraft && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { k: 'Enviados', v: c.emailSent, cls: 'text-emerald-700' },
              { k: 'En cola', v: c.emailQueued, cls: 'text-amber-700' },
              { k: 'Fallidos', v: c.emailFailed, cls: c.emailFailed ? 'text-red-600' : '' },
              { k: 'Se dieron de baja', v: c.optedOut, cls: '' },
            ].map((x) => (
              <div key={x.k} className="rounded-lg bg-[var(--color-surface-2)] px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-text-muted)]">{x.k}</p>
                <p className={`font-display text-xl font-bold ${x.cls || 'text-[var(--color-text-primary)]'}`}>{x.v}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
            <div>
              <label className={label}>Para</label>
              <select
                value={draft.audience}
                disabled
                onChange={(e) => setDraft({ ...draft, audience: e.target.value as MessageAudience })}
                className={input}
              >
                {(Object.keys(AUDIENCE_LABELS) as MessageAudience[]).map((a) => (
                  <option key={a} value={a}>{AUDIENCE_LABELS[a]}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {audienceCount} persona{audienceCount === 1 ? '' : 's'}
              </p>
            </div>
            <div>
              <label className={label}>Asunto</label>
              <input
                value={draft.subject}
                disabled={!isDraft}
                maxLength={160}
                placeholder="Asunto del correo"
                onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                className={input}
              />
            </div>
          </div>
          <div>
            <label className={label}>Texto</label>
            <textarea
              value={draft.body}
              disabled={!isDraft}
              rows={11}
              maxLength={8000}
              placeholder={'Hola {nombre},\n\n…'}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              className={`${input} font-[inherit] leading-relaxed`}
            />
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              <code>{'{nombre}'}</code> se reemplaza por el nombre de cada persona y <code>{'{evento}'}</code> por «{event.name}».
              Deja una línea en blanco entre párrafos. Los links que pegues quedan clicables.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
            <div>
              <label className={label}>Botón (opcional)</label>
              <input
                value={draft.ctaLabel}
                disabled={!isDraft}
                maxLength={60}
                placeholder="Ver las fotos"
                onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
                className={input}
              />
            </div>
            <div>
              <label className={label}>Link del botón</label>
              <input
                value={draft.ctaUrl}
                disabled={!isDraft}
                maxLength={500}
                placeholder="https://…"
                onChange={(e) => setDraft({ ...draft, ctaUrl: e.target.value })}
                className={input}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button onClick={onPreview} disabled={!!working} className={btn}>
            {working === 'preview' ? <Loader2 size={15} className="animate-spin" /> : <Eye size={15} />} Vista previa
          </button>
          {isDraft && (
            <button onClick={onSave} disabled={!!working || !dirty} className={btn}>
              {working === 'save' ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Guardar
            </button>
          )}
          {isDraft && (
            <button onClick={onDelete} disabled={!!working} className={`${btn} hover:!border-red-300 hover:!text-red-600`}>
              <Trash2 size={15} /> Borrar
            </button>
          )}
          <span className="flex-1" />
          {isDraft ? (
            <button
              onClick={onSend}
              disabled={!!working || audienceCount === 0 || draft.subject.trim().length < 3 || draft.body.trim().length < 10}
              title={draft.subject.trim().length < 3 || draft.body.trim().length < 10 ? 'Falta escribir el asunto y el texto' : undefined}
              className={btnPrimary}
            >
              {working === 'send' ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              Enviar a {Math.max(0, audienceCount - c.optedOut)} persona{audienceCount - c.optedOut === 1 ? '' : 's'}
            </button>
          ) : toSend ? (
            <button onClick={onSend} disabled={!!working || message.status === 'SENDING'} className={btnPrimary}>
              {working === 'send' ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              Enviar a {toSend} que falta{toSend === 1 ? '' : 'n'}
            </button>
          ) : (
            message.sentAt && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
                <Check size={15} /> Enviado el {fecha(message.sentAt)}
              </span>
            )
          )}
        </div>
        {c.failReasons.length > 0 && (
          <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm dark:border-red-500/30 dark:bg-red-500/10">
            <p className="font-semibold text-red-800 dark:text-red-300">
              {c.emailQueued > 0 ? 'Algunos correos fueron rechazados y se reintentan cada 10 minutos.' : 'Correos que no salieron:'}
            </p>
            <ul className="mt-1 space-y-1 text-xs text-[var(--color-text-secondary)]">
              {c.failReasons.map((r) => (
                <li key={r.error}>
                  <strong>{r.count}</strong> · <span className="font-mono break-all">{r.error}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-[var(--color-text-muted)]">
              Es el motivo que dio el servidor de correo (Brevo). Un tope diario se resuelve al día siguiente con «Enviar a
              los que faltan»; un remitente o cuenta bloqueada se resuelve en el panel de Brevo.
            </p>
          </div>
        )}
        {!isDraft && toSend ? (
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            «Faltan» son quienes entraron al público después del envío (por ejemplo, marcados como asistentes más tarde) o
            cuyo correo falló. A nadie le llega dos veces.
          </p>
        ) : null}

        {isDraft && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4">
            <input
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="tu@correo.com"
              className={`${input} max-w-[260px]`}
            />
            <button onClick={onTest} disabled={!!working} className={btn}>
              {working === 'test' ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />} Enviarme una prueba
            </button>
            <span className="text-xs text-[var(--color-text-muted)]">Sale con el texto tal como está, aunque no esté guardado.</span>
          </div>
        )}
      </section>

      <WhatsAppSection
        event={event}
        message={message}
        text={draft.whatsappText}
        onTextChange={(whatsappText) => setDraft({ ...draft, whatsappText })}
        onSaveText={onSave}
        textDirty={draft.whatsappText !== (message.whatsappText ?? '')}
        saving={working === 'save'}
        token={token}
      />

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setPreview(null)}>
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-[var(--color-surface)] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
              <p className="text-sm">
                <span className="text-[var(--color-text-muted)]">Asunto:</span>{' '}
                <strong className="text-[var(--color-text-primary)]">{preview.subject}</strong>
              </p>
              <button onClick={() => setPreview(null)} aria-label="Cerrar" className="rounded p-1 hover:bg-[var(--color-surface-2)]">
                <X size={18} />
              </button>
            </div>
            <iframe title="Vista previa del correo" srcDoc={preview.html} sandbox="" className="h-[70vh] w-full bg-white" />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── WhatsApp uno a uno ─────────────────────────────────────────────────────

function WhatsAppSection({
  event, message, text, onTextChange, onSaveText, textDirty, saving, token,
}: {
  event: AdminEvent
  message: EventMessage
  text: string
  onTextChange: (t: string) => void
  onSaveText: () => void
  textDirty: boolean
  saving: boolean
  token: string
}) {
  const [people, setPeople] = useState<MessageRecipient[] | null>(null)
  const [q, setQ] = useState('')
  const [onlyPending, setOnlyPending] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setPeople(await getMessageRecipients(event.id, message.id, token))
    } catch (e) {
      toast.error((e as Error).message)
      setPeople([])
    }
  }, [event.id, message.id, token])

  // Se recarga cuando cambian los números del mensaje (envío, refresh del server)
  useEffect(() => {
    void load()
  }, [load, message.counts.emailSent, message.counts.whatsapp, message.audience])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (people ?? []).filter((p) => {
      if (onlyPending && p.delivery?.whatsappAt) return false
      if (!term) return true
      return [p.firstName, p.lastName, p.email, p.phone, p.institution ?? ''].some((v) => v.toLowerCase().includes(term))
    })
  }, [people, q, onlyPending])

  const contacted = (people ?? []).filter((p) => p.delivery?.whatsappAt).length

  const openChat = async (p: MessageRecipient) => {
    if (textDirty) {
      toast.warning('Guarda el texto de WhatsApp antes de abrir los chats')
      return
    }
    const body = fillPlaceholders(text, p.firstName, event.name)
    // Se abre en el acto (si se espera al servidor, el navegador bloquea la pestaña)
    window.open(`https://wa.me/${p.waNumber}${body ? `?text=${encodeURIComponent(body)}` : ''}`, '_blank', 'noopener')
    setBusy(p.id)
    try {
      const res = await recordWhatsapp(event.id, message.id, p.id, token)
      setPeople((prev) =>
        prev?.map((x) =>
          x.id === p.id
            ? {
                ...x,
                delivery: {
                  emailSentAt: x.delivery?.emailSentAt ?? null,
                  emailQueued: x.delivery?.emailQueued ?? false,
                  emailError: x.delivery?.emailError ?? null,
                  ...res,
                },
              }
            : x,
        ) ?? null,
      )
    } catch (e) {
      toast.error(`El chat se abrió, pero no quedó registrado: ${(e as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  const undo = async (p: MessageRecipient) => {
    setBusy(p.id)
    try {
      await clearWhatsapp(event.id, message.id, p.id, token)
      setPeople((prev) =>
        prev?.map((x) => (x.id === p.id && x.delivery ? { ...x, delivery: { ...x.delivery, whatsappAt: null, whatsappByName: null } } : x)) ??
          null,
      )
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const emailBadge = (p: MessageRecipient) => {
    if (p.emailOptOutAt) return <span className="inline-flex items-center gap-1 text-red-600"><MailX size={11} /> se dio de baja</span>
    const d = p.delivery
    if (d?.emailSentAt) return <span className="inline-flex items-center gap-1 text-emerald-700"><Mail size={11} /> correo enviado</span>
    if (d?.emailQueued) return <span className="text-amber-700">correo en cola</span>
    if (d?.emailError) return <span className="text-red-600" title={d.emailError}>correo falló</span>
    return <span className="text-[var(--color-text-muted)]">sin correo</span>
  }

  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
          <MessageCircle size={17} className="text-emerald-600" /> WhatsApp uno a uno
        </h2>
        {people && (
          <span className="text-xs text-[var(--color-text-muted)]">
            {contacted} de {people.length} contactados
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
        Cada botón abre WhatsApp con el texto listo y el nombre de la persona. Revisa y toca «enviar» en WhatsApp: queda
        registrado quién la contactó.
      </p>

      <div className="mt-3">
        <textarea
          value={text}
          rows={3}
          maxLength={1500}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="Hola {nombre}, …"
          className={input}
        />
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-xs text-[var(--color-text-muted)]">
            Admite <code>{'{nombre}'}</code> y <code>{'{evento}'}</code>. Se puede cambiar aunque el correo ya se haya enviado.
          </p>
          {textDirty && (
            <button onClick={onSaveText} disabled={saving} className={btn}>
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Guardar texto
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar persona…" className={`${input} pl-9`} />
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />
          Solo sin contactar
        </label>
      </div>

      {people === null ? (
        <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">
          <Loader2 size={16} className="inline animate-spin" /> Cargando…
        </p>
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">
          {people.length === 0 ? 'Nadie en este público.' : onlyPending && !q ? '¡Todos contactados!' : 'Sin resultados.'}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)]">
          {filtered.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-[180px] flex-1">
                <p className="font-medium text-[var(--color-text-primary)]">
                  {p.firstName} {p.lastName}
                  {p.isVip && <span className="ml-1 text-[10px] font-bold text-brand-gold">VIP</span>}
                </p>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {p.phone}
                  {p.institution ? ` · ${p.institution}` : ''}
                  {' · '}
                  {emailBadge(p)}
                </p>
              </div>
              {p.delivery?.whatsappAt ? (
                <span className="inline-flex items-center gap-2 text-xs text-emerald-700">
                  <Check size={14} /> Contactado {fecha(p.delivery.whatsappAt)}
                  {p.delivery.whatsappByName ? ` por ${p.delivery.whatsappByName}` : ''}
                  <button
                    onClick={() => openChat(p)}
                    disabled={busy === p.id}
                    title="Abrir el chat otra vez"
                    className="rounded p-1 text-emerald-700 hover:bg-emerald-50"
                  >
                    <MessageCircle size={14} />
                  </button>
                  <button
                    onClick={() => undo(p)}
                    disabled={busy === p.id}
                    title="Desmarcar"
                    className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]"
                  >
                    <Undo2 size={14} />
                  </button>
                </span>
              ) : (
                <button
                  onClick={() => openChat(p)}
                  disabled={busy === p.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {busy === p.id ? <Loader2 size={13} className="animate-spin" /> : <MessageCircle size={13} />} WhatsApp
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
