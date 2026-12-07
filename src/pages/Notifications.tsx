import { useEffect } from 'react'
import { Bell } from 'lucide-react'
import { Button, Empty, PageHeader } from '@/components/ui'
import { useStore } from '@/store/useStore'
import { fmtDateTime } from '@/lib/util'
import { cn } from '@/lib/util'

export default function Notifications() {
  const { notifications, markAllRead, clearNotifications } = useStore()
  useEffect(() => {
    const t = setTimeout(markAllRead, 1500)
    return () => clearTimeout(t)
  }, [markAllRead])
  return (
    <>
      <PageHeader title="Bildirim merkezi" back />
      {notifications.length === 0 ? (
        <Empty title="Bildirim yok" text="Hedef doluluğa ulaşıldığında burada görünür." />
      ) : (
        <>
          <ul className="space-y-3">
            {notifications.map((n) => (
              <li key={n.id} className="flex gap-3 rounded-card bg-surface p-4">
                <Bell
                  className={cn('mt-1 h-5 w-5 shrink-0', n.read ? 'text-muted' : 'text-brand')}
                  aria-hidden
                />
                <div>
                  <p className="font-bold">{n.title}</p>
                  <p className="text-sm text-muted">{n.body}</p>
                  <p className="mt-1 text-help text-muted">{fmtDateTime(n.at)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Button variant="secondary" onClick={clearNotifications}>
              Tümünü temizle
            </Button>
          </div>
        </>
      )}
    </>
  )
}
