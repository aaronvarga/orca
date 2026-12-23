import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { RecentProjectSessions } from '../../tab-bar/recent-sessions/RecentProjectSessions'

export function LandingRecentSessions({
  worktreeId,
  onBack
}: {
  worktreeId: string
  onBack: () => void
}) {
  const t = useTranslate()
  return (
    <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-2 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-2 py-2">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('recentProjectSessions.back', 'Back to new tab')}
          onClick={onBack}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <span className="text-sm font-medium">
          {t('recentProjectSessions.title', 'Recent sessions')}
        </span>
      </div>
      <div className="scrollbar-sleek max-h-72 overflow-y-auto p-2">
        <RecentProjectSessions
          key={worktreeId}
          worktreeId={worktreeId}
          renderRow={({ id, disabled, open, content }) => (
            <Button
              key={id}
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={open}
              className="w-full justify-start"
            >
              {content}
            </Button>
          )}
        />
      </div>
    </div>
  )
}
