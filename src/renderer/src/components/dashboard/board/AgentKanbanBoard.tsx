import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DASHBOARD_BUCKET_ORDER,
  type DashboardBucket,
  type DashboardCard,
  type DashboardSnapshot,
  type DashboardRevealAgentArgs as AgentRevealArgs
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { RepoIcon } from '../../../../../shared/repository/appearance/repo-icon'
import { cn } from '@/lib/class-names'
import { getShortcutPlatform } from '@/lib/keyboard/shortcut-platform'
import { keyTokenFromInput } from '../../../../../shared/keybindings/input-key-identities'
import { Badge } from '@/components/ui/badge'
import { ShortcutKeyCombo } from '@/components/ui/ShortcutKeyCombo'
import { TooltipProvider } from '@/components/ui/tooltip'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { AgentKanbanLaneCardList } from './AgentKanbanLaneCardList'
import { AgentDashboardHeader } from './AgentDashboardHeader'
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { AgentDashboardToolbar } from './AgentDashboardToolbar'
import {
  activeDashboardFilterCount,
  EMPTY_DASHBOARD_FILTERS,
  type DashboardFilters
} from './agent-board-filtering'
import './agent-board-transitions.css'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentSubjectReadIntent } from '@/attention/agent-subject-read-actions'
import { createDashboardBoardProjection, type DashboardLane } from './agent-board-projection'
import { dashboardCardIndex } from '../snapshot/dashboard-card-changes'
import { dashboardBucketLabel } from '@/components/dashboard/dashboard-bucket-label'

/** Relay acknowledgments to the main renderer; optional calls tolerate dev-HMR preload skew until restart. */
function ackAgentViaPopoutRelay(paneKey: string, intent: AgentSubjectReadIntent): void {
  void window.api.dashboard.ackAgent?.(paneKey, intent)
}

/** Reveal via main-window IPC; optional calls tolerate the same dev-HMR preload skew as acknowledgments. */
function revealAgentViaPopoutRelay(args: AgentRevealArgs): void {
  void window.api.dashboard.revealAgent?.(args)
}

function KanbanColumn({
  bucket,
  cards,
  lane,
  repoIconsByRepoId,
  now,
  dialogPaneKey,
  expandedSessionPaneKey,
  onToggleSession,
  onOpenTerminal,
  onActivate,
  onPreviewClose,
  onBrowserForeground
}: {
  bucket: DashboardBucket
  cards: DashboardCard[]
  lane: DashboardLane
  repoIconsByRepoId: Record<string, RepoIcon | null> | undefined
  now: number
  dialogPaneKey: string | null
  expandedSessionPaneKey: string | null
  onToggleSession: (card: DashboardCard) => void
  onOpenTerminal: (card: DashboardCard) => void
  onActivate: (card: DashboardCard) => void
  onPreviewClose: () => void
  onBrowserForeground?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const label = dashboardBucketLabel(bucket, t)
  // State, not a ref: the list's virtualizer must re-render once the parent scroller attaches.
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null)

  return (
    // Cards carry attention color; keep the column neutral to avoid duplicate signaling.
    <section
      aria-label={label}
      className="flex min-w-[264px] flex-1 flex-col rounded-xl border border-border/60 bg-muted/30"
    >
      <header className="flex items-center gap-2 px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
          {label}
        </span>
        <span className="ml-auto rounded-full bg-background px-1.5 text-[11px] tabular-nums text-muted-foreground">
          {lane.indexes.length}
        </span>
      </header>
      <div
        ref={setScrollElement}
        className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-2 pb-2"
      >
        {lane.indexes.length === 0 ? (
          <p className="px-1 py-2 text-[11px] text-muted-foreground">
            {t('dashboardPopout.bucket.empty', 'None')}
          </p>
        ) : (
          <AgentKanbanLaneCardList
            cards={cards}
            lane={lane}
            scrollElement={scrollElement}
            repoIconsByRepoId={repoIconsByRepoId}
            now={now}
            dialogPaneKey={dialogPaneKey}
            expandedSessionPaneKey={expandedSessionPaneKey}
            onToggleSession={onToggleSession}
            onOpenTerminal={onOpenTerminal}
            onActivate={onActivate}
            onPreviewClose={onPreviewClose}
            onBrowserForeground={onBrowserForeground}
          />
        )}
      </div>
    </section>
  )
}

type AgentKanbanBoardProps = {
  snapshot: DashboardSnapshot
  headerTarget?: HTMLElement | null
  fullWidth?: boolean
  /** Fill the pop-out window or the in-window page’s host. */
  containerClassName?: string
  /** Default to the pop-out IPC relay; in-window hosts acknowledge directly in the store. */
  onAckAgent?: (paneKey: string, intent: AgentSubjectReadIntent) => void
  /** Default to the pop-out IPC relay; in-window hosts activate locally and close their overlay. */
  onRevealAgent?: (args: AgentRevealArgs) => void
  /** Workspace of the agent open in the dialog; null once it closes or the board unmounts. */
  onDialogWorktreeChange?: (worktreeId: string | null) => void
  /** In-window hosts provide a close control; pop-outs use native window controls. */
  onClose?: () => void
  onBrowserForeground?: () => void
  /** Board settings controls; the pop-out's store writes them through settings IPC. */
  headerActions?: React.ReactNode
}

/** Share snapshot-fed status columns across pop-out and in-window hosts with injected routing and sizing. */
export function AgentKanbanBoard({
  snapshot,
  headerTarget,
  fullWidth = false,
  containerClassName = 'h-screen w-screen',
  onAckAgent = ackAgentViaPopoutRelay,
  onRevealAgent = revealAgentViaPopoutRelay,
  onDialogWorktreeChange,
  onClose,
  onBrowserForeground,
  headerActions
}: AgentKanbanBoardProps): React.JSX.Element {
  const visibleBuckets = useMemo(
    () =>
      DASHBOARD_BUCKET_ORDER.filter((bucket) => bucket !== 'idle' || snapshot.showIdle === true),
    [snapshot.showIdle]
  )
  const [searchOpen, setSearchOpen] = useState(false)
  const searchToggleRef = useRef<HTMLButtonElement>(null)
  const [query, setQuery] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_DASHBOARD_FILTERS)
  const [projectBoard] = useState(createDashboardBoardProjection)
  const { lanes, visibleCards, hasRelativeTimestamps } = projectBoard(
    snapshot.cards,
    snapshot.showIdle === true,
    query,
    filters
  )
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!hasRelativeTimestamps) {
      return
    }
    return installWindowVisibilityInterval({
      run: () => setNow(Date.now()),
      intervalMs: 30_000
    })
  }, [hasRelativeTimestamps])

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus()
    }
  }, [searchOpen])

  useEffect(() => {
    const handleSearchShortcut = (event: KeyboardEvent): void => {
      const platform = getShortcutPlatform()
      const usesPlatformModifier = platform === 'darwin' ? event.metaKey : event.ctrlKey
      if (
        event.defaultPrevented ||
        isImeOwnedKeyboardEvent(event) ||
        !usesPlatformModifier ||
        event.altKey ||
        keyTokenFromInput(event, platform) !== 'K'
      ) {
        return
      }
      if (
        event.target instanceof Element &&
        event.target.closest(
          'input, textarea, [contenteditable="true"], .xterm, [role="dialog"], [role="alertdialog"]'
        )
      ) {
        return
      }
      event.preventDefault()
      setSearchOpen(true)
      searchInputRef.current?.focus()
    }
    document.addEventListener('keydown', handleSearchShortcut)
    return () => document.removeEventListener('keydown', handleSearchShortcut)
  }, [])

  // Resolve open dialogs by paneKey across bucket moves; retain vanished cards until dismissal but clear routing because PTY IDs can be reused.
  const [openedCard, setOpenedCard] = useState<DashboardCard | null>(null)
  const [expandedSessionPaneKey, setExpandedSessionPaneKey] = useState<string | null>(null)
  const dialogCard = useMemo(() => {
    if (!openedCard) {
      return null
    }
    return (
      snapshot.cards[dashboardCardIndex(snapshot.cards, openedCard.paneKey)] ?? {
        ...openedCard,
        ptyId: null,
        leafId: null
      }
    )
  }, [snapshot.cards, openedCard])
  const dialogWorktreeId = openedCard?.worktreeId ?? null
  useEffect(() => {
    if (dialogWorktreeId === null) {
      return
    }
    onDialogWorktreeChange?.(dialogWorktreeId)
    return () => onDialogWorktreeChange?.(null)
  }, [dialogWorktreeId, onDialogWorktreeChange])
  const handleDialogOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setOpenedCard(null)
    }
  }, [])

  // Relay read acknowledgments through the shared app-wide map; the next snapshot clears unseen.
  const clickAcked = useRef<{ paneKey: string; stateChangedAt: number } | null>(null)
  const handleOpenTerminal = useCallback(
    (card: DashboardCard) => {
      onAckAgent(card.paneKey, 'view')
      clickAcked.current = { paneKey: card.paneKey, stateChangedAt: card.stateChangedAt }
      setOpenedCard(card)
    },
    [onAckAgent]
  )
  const handlePreviewClose = useCallback(() => setOpenedCard(null), [])
  const handleToggleSession = useCallback(
    (card: DashboardCard) => {
      setOpenedCard(null)
      setExpandedSessionPaneKey((current) => (current === card.paneKey ? null : card.paneKey))
      onAckAgent(card.paneKey, 'view')
    },
    [onAckAgent]
  )
  const handleActivate = useCallback(
    (card: DashboardCard) => {
      setOpenedCard(null)
      onAckAgent(card.paneKey, 'explicit')
      onRevealAgent({
        repoId: card.repoId,
        worktreeId: card.worktreeId,
        executionHostId: card.executionHostId,
        tabId: card.tabId,
        leafId: card.leafId
      })
    },
    [onAckAgent, onRevealAgent]
  )
  // Acknowledge state changes while watched so open-dialog cards do not become unseen again.
  useEffect(() => {
    // The click already read the state it opened on; only later changes are watched.
    const clicked = clickAcked.current
    if (
      dialogCard?.unseen &&
      !(
        clicked?.paneKey === dialogCard.paneKey &&
        clicked.stateChangedAt === dialogCard.stateChangedAt
      )
    ) {
      onAckAgent(dialogCard.paneKey, 'view')
    }
  }, [dialogCard?.paneKey, dialogCard?.unseen, dialogCard?.stateChangedAt, onAckAgent])

  return (
    // Pop-outs have no app provider; supply the card tooltip provider in either host.
    <TooltipProvider>
      <Collapsible
        open={searchOpen}
        onOpenChange={setSearchOpen}
        className={cn('relative flex flex-col bg-background text-foreground', containerClassName)}
      >
        <AgentDashboardHeader
          headerTarget={headerTarget}
          total={visibleCards.length}
          onClose={onClose}
          headerActions={headerActions}
          searchToggleRef={searchToggleRef}
          searchActive={Boolean(query.trim()) || activeDashboardFilterCount(filters) > 0}
        />
        <CollapsibleContent
          animation="height"
          className="shrink-0 overflow-hidden"
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              !event.defaultPrevented &&
              !isImeOwnedKeyboardEvent(event.nativeEvent)
            ) {
              event.preventDefault()
              setSearchOpen(false)
              searchToggleRef.current?.focus()
            }
          }}
        >
          <div className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-150">
            <AgentDashboardToolbar
              cards={visibleCards}
              filterOptions={snapshot.filterOptions}
              filteredCount={visibleBuckets.reduce(
                (count, bucket) => count + lanes[bucket].indexes.length,
                0
              )}
              query={query}
              onQueryChange={setQuery}
              filters={filters}
              onFiltersChange={setFilters}
              searchInputRef={searchInputRef}
            />
          </div>
        </CollapsibleContent>
        <div className="scrollbar-sleek flex min-h-0 flex-1 overflow-x-auto p-3">
          {/* Auto margins center the capped board and collapse during horizontal overflow. */}
          <div className={cn('mx-auto flex w-full gap-3', !fullWidth && 'max-w-[1280px]')}>
            {visibleBuckets.map((bucket) => (
              <KanbanColumn
                key={bucket}
                bucket={bucket}
                cards={snapshot.cards}
                lane={lanes[bucket]}
                repoIconsByRepoId={snapshot.repoIconsByRepoId}
                now={now}
                dialogPaneKey={openedCard?.paneKey ?? null}
                expandedSessionPaneKey={expandedSessionPaneKey}
                onToggleSession={handleToggleSession}
                onOpenTerminal={handleOpenTerminal}
                onActivate={handleActivate}
                onPreviewClose={handlePreviewClose}
                onBrowserForeground={onBrowserForeground}
              />
            ))}
          </div>
        </div>
      </Collapsible>
    </TooltipProvider>
  )
}
