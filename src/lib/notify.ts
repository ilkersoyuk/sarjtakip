export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window

export async function requestPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notifySupported()) return 'unsupported'
  return Notification.requestPermission()
}

/** Uygulama açıkken veya service worker üzerinden yerel bildirim gösterir. */
export async function showLocal(title: string, body: string, tag: string) {
  if (!notifySupported() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg)
      await reg.showNotification(title, { body, tag, icon: '/pwa-192.png', badge: '/pwa-192.png' })
    else new Notification(title, { body, tag, icon: '/pwa-192.png' })
  } catch {
    /* bildirim gösterilemedi; uygulama içi merkez yine de kaydeder */
  }
}
