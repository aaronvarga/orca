import { readNotificationAuthorizationStatus } from '../ipc/notifications/notification-authorization-status'
import {
  getEffectiveNotificationSoundId,
  usesCustomNotificationSound
} from '../../shared/notifications/notification-settings-types'
import { Notification } from 'electron'
import { createHash } from 'node:crypto'
import { policyFor, needsAttention, type Entry, type Snapshot } from '../../shared/attention/model'
import type { NotificationSettings } from '../../shared/notifications/notification-settings-types'
import { deliverNativeNotification } from '../ipc/notifications/native-notification-delivery'
import { activeNotificationsById } from '../ipc/notifications/native-notification-lifecycle'
import { closeDesktopNotification } from '../notifications/desktop-notification'
import { focusedFullWindow, mainWindow } from '../window/app-window-registry'
import { safelyRevealWindow } from '../window/activation/focus-existing-window'
import { sendToMainWindow } from '../window/app-window-routing'
function key(e: Entry) {
  return `activity-${createHash('sha256')
    .update(JSON.stringify([e.id, e.revision, e.changed]))
    .digest('hex')
    .slice(0, 32)}`
}
export function retire(e: Entry) {
  const id = key(e)
  const active = activeNotificationsById.get(id)
  if (active) {
    closeDesktopNotification(active.notification)
    active.release()
  }
  if (process.platform === 'darwin') {
    Notification.remove([id])
  }
}
export async function notify(e: Entry, get: () => Snapshot, settings: NotificationSettings) {
  const data = get()
  if (
    !settings.enabled ||
    (e.lane === 'Ready to approve' && !policyFor(data, e.project).notify) ||
    data.muted.includes(e.provider) ||
    !Notification.isSupported() ||
    (settings.suppressWhenFocused && focusedFullWindow()) ||
    process.env.ORCA_BACKGROUND_LAUNCH === '1'
  ) {
    return
  }
  const title = `${e.provider} · ${e.lane === 'Needs attention' ? e.reasons[0] : e.lane}`
  const subtitle = [data.sources.find((s) => s.project === e.project)?.label, e.repo]
    .filter(Boolean)
    .join(' · ')
  const preview = e.title.replace(/[\r\n\t]/g, ' ').slice(0, 160)
  const options =
    process.platform === 'darwin'
      ? { title, subtitle, body: preview }
      : { title, body: `${subtitle} · ${preview}` }
  if (
    (await readNotificationAuthorizationStatus()) === 'denied' ||
    !get().entries.some(
      (row) => row.id === e.id && needsAttention(row.lane) && row.revision === e.revision
    )
  ) {
    return
  }
  const result = await deliverNativeNotification(
    { source: 'provider-activity', notificationId: key(e) },
    options,
    settings,
    undefined,
    () => {
      const win = mainWindow()
      if (win && get().entries.some((row) => row.id === e.id)) {
        safelyRevealWindow(win)
        sendToMainWindow('attention:updated', get(), e.id)
      }
    }
  )
  const sound = getEffectiveNotificationSoundId(settings)
  if (result.delivered && usesCustomNotificationSound(sound)) {
    sendToMainWindow('attention:sound', sound, settings.customSoundVolume)
  }
}
