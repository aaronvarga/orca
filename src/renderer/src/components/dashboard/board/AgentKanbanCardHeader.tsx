import { SquareArrowOutUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { RepoIconGlyph } from '@/components/repo/repo-icon'
import { AgentStateDot } from '@/components/agent/status/AgentStateDot'
import { useTranslate } from '@/i18n/use-translate'
import { normalizeRepoBadgeColor } from '../../../../../shared/repository/appearance/repo-badge-color'
import type { RepoIcon } from '../../../../../shared/repository/appearance/repo-icon'
import type {
  DashboardCard,
  DashboardCardDisplayState
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'

export function AgentKanbanCardHeader({
  card,
  repoIcon,
  dotState,
  sessionExpanded,
  onToggleSession,
  onActivate
}: {
  card: DashboardCard
  repoIcon: RepoIcon | null
  dotState: DashboardCardDisplayState
  sessionExpanded: boolean
  onToggleSession?: (card: DashboardCard) => void
  onActivate: (card: DashboardCard) => void
}) {
  const t = useTranslate()
  const projectColor = normalizeRepoBadgeColor(card.projectColor)
  const openLabel = t('dashboardPopout.terminal.openSession', 'Open session')
  return (
    <div
      style={
        projectColor
          ? {
              backgroundColor: `color-mix(in srgb, ${projectColor} 25%, var(--card))`,
              borderBottomColor: projectColor
            }
          : undefined
      }
      className="-mx-2.5 -mt-2.5 flex h-7 items-center gap-1 rounded-t-lg border-b border-border/60 bg-muted/40 px-2"
    >
      <button
        type="button"
        aria-expanded={onToggleSession ? sessionExpanded : undefined}
        onClick={() => (onToggleSession ?? onActivate)(card)}
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="inline-flex size-5 shrink-0 items-center justify-center">
          <RepoIconGlyph
            repoIcon={repoIcon}
            color={projectColor ?? undefined}
            className="size-4"
            iconClassName="size-4"
          />
        </span>
        <span className="truncate text-xs font-semibold" title={card.repoName}>
          {card.repoName}
        </span>
        {card.askSummary ? null : (
          <AgentStateDot state={dotState} unread={card.unseen} className="ml-auto" />
        )}
      </button>
      {onToggleSession ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={openLabel}
              onClick={() => onActivate(card)}
            >
              <SquareArrowOutUpRight className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{openLabel}</TooltipContent>
        </Tooltip>
      ) : null}
    </div>
  )
}
