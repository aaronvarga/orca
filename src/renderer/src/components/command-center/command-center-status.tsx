import { useTranslate } from '@/i18n/use-translate'
import type { CommandCenterTile } from './CommandCenterView'

export function commandCenterStatus(session: CommandCenterTile) {
  const state = session.available ? session.activity?.state : undefined
  if (state === 'permission' || state === 'waiting' || state === 'blocked' || state === 'failed') {
    return 'needs-input'
  }
  if (session.available && (session.activity?.unread || session.attention)) {
    return 'unread'
  }
  if (state === 'working') {
    return 'running'
  }
  if (state === 'done') {
    return 'done'
  }
  return 'waiting'
}

export function CommandCenterStatusMark({ session }: { session: CommandCenterTile }) {
  const t = useTranslate()
  const status = commandCenterStatus(session)
  const labels = {
    'needs-input': t('commandCenter.needsInput', 'Needs input'),
    unread: t('commandCenter.unreadUpdate', 'Unread update'),
    running: t('commandCenter.running', 'Running'),
    waiting: t('commandCenter.waiting', 'Waiting'),
    done: t('commandCenter.done', 'Done')
  }
  const color =
    status === 'running'
      ? 'text-unread'
      : status === 'done'
        ? 'text-status-success'
        : status === 'waiting'
          ? 'text-muted-foreground'
          : 'text-status-warning-text'
  return (
    <span className={`flex shrink-0 items-center gap-1.5 text-xs ${color}`}>
      <span
        className={`size-2 rounded-full border border-current ${status === 'waiting' ? '' : 'bg-current'}`}
        aria-hidden
      />
      {labels[status]}
    </span>
  )
}
