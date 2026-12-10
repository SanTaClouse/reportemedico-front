import type { Metadata } from 'next'
import BajaEventoClient from './BajaEventoClient'

export const metadata: Metadata = {
  title: 'Baja de los correos del evento — Reporte Médico',
  robots: { index: false, follow: false },
}

export default function EventoBajaPage({ searchParams }: { searchParams: { t?: string } }) {
  return <BajaEventoClient t={searchParams.t ?? ''} />
}
