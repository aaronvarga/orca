import { useEffect, Suspense } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { playDesktopNotificationSound } from '@/lib/notifications/desktop-notification-sound'
import { Dialog, DialogTitle, DialogContent, DialogDescription } from '../ui/dialog'
import { desktopAttention, useAttention, showBoard, failed } from './state'
import { Settings } from './Settings'
const AttentionPanel = lazyWithRetry(() => import('./Attention'), { reloadKey: 'attention-board' })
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
    const timer = window.setInterval(() => {
      if (
        useAttention
          .getState()
          .data.entries.some((e) => e.lane === 'Ready for re-review' || e.lane === 'Re-reviewing')
      ) {
        void import('./automatic').then((m) => m.checkReviews())
      }
    }, 15000)
    const mute = api.sound((id, volume) => {
      void playDesktopNotificationSound(id, volume)
    })
    const stop = api.subscribe((data, open) => {
      active = false
      useAttention.setState({ data })
      if (open) {
        showBoard(open)
      }
    })
    void api
      .snapshot()
      .then((data) => {
        if (active) {
          useAttention.setState({ data })
        }
      })
      .catch(failed)
    return () => {
      active = false
      stop()
      window.clearInterval(timer)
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
