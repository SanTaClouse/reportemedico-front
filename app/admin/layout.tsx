import { Suspense } from 'react'
import { cookies } from 'next/headers'
import AdminSidebar from '@/components/admin/AdminSidebar'
import { Toaster } from 'sonner'
import { getPendingSpecialties } from '@/lib/api'
import { getPendingDoctorsCount } from '@/lib/api-guia'

/**
 * Los contadores del menú (especialidades y médicos pendientes) llegan por
 * streaming. Antes el layout los esperaba antes de pintar NADA: con la API
 * lenta, todo el panel quedaba en blanco hasta 10 s (y volvía a esperarlos en
 * cada router.refresh()). Ahora el menú sale al instante sin contadores y se
 * completan cuando responde la API.
 */
async function SidebarWithBadges({ token }: { token: string }) {
  const [pendingSpecialties, pendingDoctors] = await Promise.all([
    getPendingSpecialties(token).catch(() => []),
    getPendingDoctorsCount(token).catch(() => ({ count: 0, reverifyCount: 0 })),
  ])
  return (
    <AdminSidebar
      pendingTagsBadge={pendingSpecialties.length > 0}
      pendingDoctorsCount={pendingDoctors.count + (pendingDoctors.reverifyCount ?? 0)}
    />
  )
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const token = cookieStore.get('rm_token')?.value || ''

  return (
    <div className="flex min-h-screen bg-[var(--color-surface-2)]">
      {token ? (
        <Suspense fallback={<AdminSidebar />}>
          <SidebarWithBadges token={token} />
        </Suspense>
      ) : (
        <AdminSidebar />
      )}
      <main className="flex-1 overflow-auto">
        {children}
      </main>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: { fontFamily: 'var(--font-dm-sans, sans-serif)' },
        }}
        richColors
        closeButton
      />
    </div>
  )
}
