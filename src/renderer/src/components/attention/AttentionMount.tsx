import { useEffect, Suspense } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { playDesktopNotificationSound } from '@/lib/notifications/desktop-notification-sound'
import { Dialog, DialogTitle, DialogContent, DialogDescription } from '../ui/dialog'
import { desktopAttention, useAttention, showBoard, failed } from '@/lib/attention/state'
import { Settings } from './Settings'
import { watchReviewPermissions } from './review-permission-activity'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { awaitingReviewResult } from '#shared/attention/readiness'
const AttentionPanel = lazyWithRetry(() => import('./Attention'), { reloadKey: 'attention-board' })
function checkPendingReviews() {
  if (
    useAttention
      .getState()
      .data.entries.some(
        (e) =>
          e.lane === 'Ready for re-review' ||
          awaitingReviewResult(e, Date.now()) ||
          (e.lane === 'Needs attention' && e.review?.state === 'requested')
      )
  ) {
    void import('./automatic').then((m) => m.checkReviews())
  }
}

export function AttentionMount() {
  const t = useTranslate()
  const board = useAttention((s) => s.board)
  const settings = useAttention((s) => s.settings)
  const focus = useAttention((s) => s.focus)
  useEffect(() => {
    const api = desktopAttention()
    if (!api) {
      return
    }
    let active = true
    const stopWatchingPermissions = watchReviewPermissions()
    const stopChecking = installWindowVisibilityInterval({
      run: checkPendingReviews,
      intervalMs: 15000
    })
    const mute = api.sound((id, volume) => {
      void playDesktopNotificationSound(id, volume)
    })
    const stop = api.subscribe((data, open) => {
      active = false
      useAttention.setState({ data })
      checkPendingReviews()
      if (open) {
        showBoard(open)
      }
    })
    void api
      .snapshot()
      .then((data) => {
        if (active) {
          useAttention.setState({ data })
          checkPendingReviews()
        }
      })
      .catch(failed)
    return () => {
      active = false
      stop()
      stopChecking()
      stopWatchingPermissions()
      mute()
    }
  }, [])
  return (
    <>
      {board && (
        <Dialog open onOpenChange={() => useAttention.setState({ board: false, focus: undefined })}>
          <DialogContent
            className="flex h-[90vh] w-[96vw] flex-col sm:max-w-[96vw]"
            showCloseButton
          >
            <DialogTitle>{t('providerActivity.attentionBoard', 'Attention board')}</DialogTitle>
            <DialogDescription>
              {t('providerActivity.activityAcrossAllProjects', 'Activity across all projects')}
            </DialogDescription>
            <Suspense fallback={null}>
              <AttentionPanel key={focus} board />
            </Suspense>
          </DialogContent>
        </Dialog>
      )}
      {settings && <Settings target={settings} />}
    </>
  )
}
