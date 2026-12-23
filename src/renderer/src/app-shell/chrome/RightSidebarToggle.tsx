import { memo, useCallback, useState } from 'react'
import { RightSidebar } from '@/components/right-sidebar/right-sidebar-preload'
import { LoaderCircle, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { keepPaneFocusPressProps } from '@/lib/overlay-interaction/focus-keeping-press'
import { useShortcutLabel } from '../../lib/keyboard/useShortcutLabel'
import { useAppStore } from '../../store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { selectRightSidebarOwnerWorktreeId } from '../../lib/workspace/creation/worktree-creation-surface'
import { useBotForWorkspace } from '@/lib/bots/workspaces/bot-workspace'
import { LazyBotNowProbe } from '../../components/bots/needs-you/LazyBotNowProbe'
import type { BotNowCounts } from '../../components/bots/needs-you/BotNowProbe'
import { botRefKey } from '@/lib/bot-hosts'
import type { Bot } from '../../../../shared/bot-types'
import { appStoreActions } from '@/store/actions'
import { usePrReviewActivity } from '@/components/attention/state'
import { cn } from '@/lib/class-names'

export const RightSidebarToggle = memo(function RightSidebarToggle(): React.JSX.Element {
  const t = useTranslate()
  const toggleRightSidebar = appStoreActions.toggleRightSidebar
  const rightSidebarShortcutLabel = useShortcutLabel('sidebar.right.toggle')
  const open = useAppStoreKey('rightSidebarOpen')
  const hostId = useAppStoreKey('activeWorkspaceExecutionHostId') ?? undefined
  const bot = useBotForWorkspace(useAppStore(selectRightSidebarOwnerWorktreeId), hostId)
  // A bot page's closed panel badges what needs the owner (the open panel's Activity tab counts it); it never opens by itself.
  const shown = open ? null : bot
  const [counted, setCounted] = useState<{ key: string; needsYou: number } | null>(null)
  const onCounts = useCallback((countedBot: Bot, counts: BotNowCounts) => {
    setCounted({ key: botRefKey(countedBot), needsYou: counts.needsYou })
  }, [])
  const needsYou = shown && counted?.key === botRefKey(shown) ? counted.needsYou : 0
  const { blocked, ready, unread, running } = usePrReviewActivity()
  const Icon = open ? PanelRightClose : PanelRightOpen
  const label = open
    ? t('auto.components.right.sidebar.index.e8e2e4ce74', 'Toggle right sidebar')
    : t('auto.App.9e0b441a91', 'Toggle right sidebar')
  const shortcutLabel = open
    ? t('auto.components.right.sidebar.index.9fffaf17c1', 'Toggle right sidebar ({{value0}})', {
        value0: rightSidebarShortcutLabel
      })
    : t('auto.App.c184e056de', 'Toggle right sidebar ({{value0}})', {
        value0: rightSidebarShortcutLabel
      })
  const details = [
    blocked > 0 &&
      t('providerActivity.reviewBadgeBlocked', '{{count}} PR reviews need attention', {
        count: blocked,
        defaultValue_one: '{{count}} PR review needs attention'
      }),
    running > 0 &&
      t('providerActivity.reviewBadgeRunning', '{{count}} PR reviews running', {
        count: running,
        defaultValue_one: '{{count}} PR review running'
      }),
    ready > 0 &&
      t('providerActivity.reviewBadgeReady', '{{count}} PRs ready to approve', {
        count: ready,
        defaultValue_one: '{{count}} PR ready to approve'
      }),
    unread > 0 &&
      t('providerActivity.reviewBadgeUnread', '{{count}} new PR notifications', {
        count: unread,
        defaultValue_one: '{{count}} new PR notification'
      }),
    needsYou > 0 &&
      t('bots.panel.showNeedYou', 'Show panel · {{count}} need you', {
        count: needsYou,
        defaultValue_one: 'Show panel · {{count}} needs you'
      })
  ].filter(Boolean)
  const badge = blocked || ready || unread || needsYou
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className={cn('sidebar-toggle relative', open ? 'mr-1' : 'mr-2')}
            onClick={toggleRightSidebar}
            onPointerEnter={RightSidebar.preload}
            onFocus={RightSidebar.preload}
            {...keepPaneFocusPressProps}
            aria-expanded={open}
            aria-label={[label, ...details].join(' · ')}
          >
            <Icon size={16} aria-hidden="true" />
            {running > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute rounded-full bg-background p-0.5 text-callout-note',
                  badge ? '-bottom-0.5 -left-0.5' : '-top-0.5 -right-0.5'
                )}
              >
                <LoaderCircle className="size-3 animate-spin motion-reduce:animate-none" />
              </span>
            )}
            {badge > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute -right-0.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-3xs font-semibold leading-none tabular-nums ring-2 ring-background',
                  blocked
                    ? 'bg-destructive text-destructive-foreground'
                    : ready
                      ? 'bg-status-success text-background'
                      : unread
                        ? 'bg-status-warning-background text-status-warning-foreground'
                        : 'bg-agent-question text-white'
                )}
              >
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {[rightSidebarShortcutLabel ? shortcutLabel : label, ...details].join(' · ')}
        </TooltipContent>
      </Tooltip>
      {shown ? <LazyBotNowProbe bot={shown} onCounts={onCounts} /> : null}
    </>
  )
})
