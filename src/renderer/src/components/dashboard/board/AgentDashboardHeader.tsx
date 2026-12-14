import { createPortal } from 'react-dom'
import type { ReactNode, RefObject } from 'react'
import { Search, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CollapsibleTrigger } from '@/components/ui/collapsible'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

export function AgentDashboardHeader({
  headerTarget,
  total,
  headerActions,
  onClose,
  searchToggleRef,
  searchActive
}: {
  headerTarget?: HTMLElement | null
  total: number
  headerActions?: ReactNode
  onClose?: () => void
  searchToggleRef: RefObject<HTMLButtonElement | null>
  searchActive: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const header = (
    <div
      className={cn(
        'flex shrink-0 items-center gap-2',
        headerTarget ? 'h-full flex-1 px-3' : 'border-b border-border px-4 py-2.5'
      )}
    >
      <h1 className="text-sm font-semibold">{t('dashboardPopout.title', 'Agents')}</h1>
      <span className="text-2xs text-muted-foreground">
        {t('dashboardPopout.total', '{{count}} total', {
          count: total
        })}
      </span>
      <div className="ml-auto flex items-center gap-1 [-webkit-app-region:no-drag]">
        <Tooltip>
          <TooltipTrigger asChild>
            <CollapsibleTrigger asChild>
              <Button
                ref={searchToggleRef}
                variant="ghost-muted"
                size="icon-xs"
                aria-label={t('dashboardPopout.search.label', 'Search agents')}
                className="relative"
              >
                <Search className="size-4" />
                {searchActive ? (
                  <span
                    aria-hidden
                    className="absolute right-0.5 top-0.5 size-1 rounded-full bg-current"
                  />
                ) : null}
              </Button>
            </CollapsibleTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {t('dashboardPopout.search.label', 'Search agents')}
          </TooltipContent>
        </Tooltip>
        {headerActions}
        {onClose ? (
          <Button
            variant="ghost-muted"
            size="icon-xs"
            onClick={onClose}
            aria-label={t('dashboardPopout.close', 'Close dashboard')}
          >
            <XIcon className="size-4" />
          </Button>
        ) : null}
      </div>
    </div>
  )
  return headerTarget ? createPortal(header, headerTarget) : header
}
