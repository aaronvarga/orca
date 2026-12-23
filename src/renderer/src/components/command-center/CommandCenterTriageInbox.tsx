import { useId, useRef, useState } from 'react'
import { useSidebarResize, clampSidebarResizeWidth } from '@/hooks/useSidebarResize'
import { cn } from '@/lib/class-names'
import { CommandCenterInboxToolbar, type InboxFilter } from './CommandCenterInboxToolbar'
import type { CommandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'
import { RepoIconGlyph } from '@/components/repo/repo-icon'
import { useTranslate } from '@/i18n/use-translate'
import { normalizeRepoBadgeColor } from '../../../../shared/repository/appearance/repo-badge-color'
import { markdownPlainText } from '../../../../shared/markdown/markdown-plain-text'
import { commandCenterProjectKey } from './command-center-layout'
import { commandCenterStatus, CommandCenterStatusMark } from './command-center-status'
import type { CommandCenterTile } from './CommandCenterView'

const rank = { 'needs-input': 0, unread: 0, running: 1, waiting: 2, done: 3 }

function matches(session: CommandCenterTile, filter: InboxFilter) {
  const status = commandCenterStatus(session)
  return filter === 'all' || (filter === 'attention' ? rank[status] === 0 : status === filter)
}

export function CommandCenterTriageInbox({
  sessions,
  height,
  availableWidth,
  savedWidth,
  detail,
  groupByProject,
  onGroupChange,
  onWidthChange,
  onDetailChange,
  renderTile
}: {
  sessions: CommandCenterTile[]
  height: number
  availableWidth: number
  savedWidth: number
  detail: CommandCenterPresentation['triageInboxDetail']
  groupByProject: boolean
  onGroupChange: (groupByProject: boolean) => void
  onWidthChange: (width: number) => void
  onDetailChange: (detail: CommandCenterPresentation['triageInboxDetail']) => void
  renderTile: (session: CommandCenterTile, height: number) => React.ReactNode
}) {
  const t = useTranslate()
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [selection, setSelection] = useState<string>()
  const pane = useRef<HTMLDivElement>(null)
  const id = useId()
  const minWidth = Math.min(220, Math.max(80, Math.floor(availableWidth / 4)))
  const maxWidth = Math.max(
    minWidth,
    Math.min(
      1600,
      Math.floor(availableWidth * 0.7),
      Math.floor(availableWidth - Math.min(280, availableWidth * 0.45) - 12)
    )
  )
  const width = clampSidebarResizeWidth(savedWidth, minWidth, maxWidth)
  const { containerRef, isResizing, onResizeStart } = useSidebarResize<HTMLDivElement>({
    isOpen: true,
    width,
    minWidth,
    maxWidth,
    deltaSign: 1,
    setWidth: (nextWidth) => onWidthChange(Math.round(nextWidth))
  })
  const ordered = sessions
    .filter((session) => matches(session, filter))
    .sort(
      (a, b) =>
        rank[commandCenterStatus(a)] - rank[commandCenterStatus(b)] ||
        (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
    )
  const groups = new Map<string, CommandCenterTile[]>()
  for (const session of ordered) {
    const key = groupByProject ? commandCenterProjectKey(session) : ''
    const group = groups.get(key)
    if (group) {
      group.push(session)
    } else {
      groups.set(key, [session])
    }
  }
  const rows = [...groups.values()].flat()
  const selected = sessions.find((session) => session.id === selection) ?? rows[0]
  const selectedId = selected?.id
  if (selection !== selectedId) {
    // Retain the initial session even when incoming status updates reorder the list.
    setSelection(selectedId)
  }
  const selectedIndex = rows.findIndex((session) => session.id === selectedId)
  const counts = {
    all: sessions.length,
    attention: sessions.filter((session) => matches(session, 'attention')).length,
    running: sessions.filter((session) => matches(session, 'running')).length,
    waiting: sessions.filter((session) => matches(session, 'waiting')).length,
    done: sessions.filter((session) => matches(session, 'done')).length
  }
  return (
    <div className="flex min-w-0" style={{ height }}>
      <div ref={containerRef} className="@container/inbox flex min-w-0 shrink-0 flex-col">
        <CommandCenterInboxToolbar
          filter={filter}
          counts={counts}
          onFilterChange={(next) => {
            setFilter(next)
            if (selected && !matches(selected, next)) {
              setSelection(undefined)
            }
          }}
          groupByProject={groupByProject}
          onGroupChange={onGroupChange}
          detail={detail}
          onDetailChange={onDetailChange}
        />
        <div
          role="listbox"
          aria-label={t('commandCenter.triageInbox', 'Triage Inbox')}
          tabIndex={0}
          aria-activedescendant={selectedIndex !== -1 ? `${id}-${selectedIndex}` : undefined}
          className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto rounded-md focus-visible:ring-1 focus-visible:ring-ring"
          onKeyDown={(event) => {
            const index = selectedIndex
            if ((event.metaKey || event.ctrlKey) && /^[1-9]$/.test(event.key)) {
              const next = rows[Number(event.key) - 1]
              if (next) {
                event.preventDefault()
                setSelection(next.id)
                document
                  .getElementById(`${id}-${Number(event.key) - 1}`)
                  ?.scrollIntoView({ block: 'nearest' })
              }
            } else if (event.key === 'Enter') {
              event.preventDefault()
              pane.current
                ?.querySelector<HTMLElement>(
                  '[data-native-chat-prompt-editor], textarea, [contenteditable="true"]'
                )
                ?.focus()
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const next = Math.min(
                rows.length - 1,
                Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1))
              )
              if (rows[next]) {
                setSelection(rows[next].id)
                document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
              }
            }
          }}
        >
          {[...groups].map(([key, group]) => {
            const first = group[0]
            const label =
              first.repo?.displayName ??
              first.projectName ??
              first.repoId ??
              t('commandCenter.project', 'Project')
            return (
              <div
                key={key}
                role={groupByProject ? 'group' : 'presentation'}
                aria-label={groupByProject ? label : undefined}
              >
                {groupByProject && (
                  <div
                    aria-hidden
                    className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground"
                  >
                    <span className="min-w-0 truncate">{label}</span>
                    <span className="shrink-0 tabular-nums">{group.length}</span>
                  </div>
                )}
                {group.map((session) => {
                  const index = rows.indexOf(session)
                  const color = normalizeRepoBadgeColor(
                    session.repo?.badgeColor ?? session.projectColor
                  )
                  const title =
                    session.kind === 'chat'
                      ? session.title
                      : (session.terminal.paneTitle ?? session.terminal.title)
                  return (
                    <div
                      key={session.id}
                      id={`${id}-${index}`}
                      role="option"
                      aria-selected={selected?.id === session.id}
                      className={cn(
                        'cursor-pointer border-b border-l-4 border-border px-3 hover:bg-accent',
                        detail === 'compact' ? 'py-1' : 'py-2',
                        selected?.id === session.id ? 'bg-accent' : 'bg-card'
                      )}
                      style={color ? { borderLeftColor: color } : undefined}
                      onClick={(event) => {
                        setSelection(session.id)
                        event.currentTarget.closest<HTMLElement>('[role="listbox"]')?.focus()
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <RepoIconGlyph
                          repoIcon={session.repo?.repoIcon ?? session.projectIcon}
                          color={color ?? undefined}
                          className="size-5"
                          iconClassName="size-5"
                        />
                        <span
                          className={cn(
                            'min-w-0 flex-1 text-sm font-semibold',
                            detail === 'detailed' ? 'line-clamp-2 break-words' : 'truncate'
                          )}
                        >
                          {title}
                        </span>
                        <CommandCenterStatusMark session={session} />
                      </div>
                      {detail !== 'compact' && session.lastMessage && (
                        <p
                          className={cn(
                            'mt-1 text-xs text-foreground',
                            detail === 'detailed' ? 'line-clamp-3 break-words' : 'truncate'
                          )}
                        >
                          {markdownPlainText(session.lastMessage)}
                        </p>
                      )}
                      {detail !== 'compact' && (
                        <p
                          className={cn(
                            'mt-1 text-xs text-muted-foreground',
                            detail === 'detailed' ? 'break-words' : 'truncate'
                          )}
                        >
                          {session.repo?.displayName ?? session.projectName ?? session.repoId}
                          {session.backgroundCommands
                            ? ` · ${t('commandCenter.backgroundCommands', '{{count}} background commands', { count: session.backgroundCommands, defaultValue_one: '{{count}} background command' })}`
                            : session.branch
                              ? ` · ${session.branch}`
                              : ''}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
          {rows.length === 0 && (
            <p className="p-4 text-center text-xs text-muted-foreground">
              {t('commandCenter.empty', 'No sessions match this view.')}
            </p>
          )}
        </div>
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t('commandCenter.resizeInbox', 'Resize inbox pane')}
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        aria-valuenow={width}
        tabIndex={0}
        className={cn(
          'group flex w-3 shrink-0 cursor-col-resize justify-center outline-none focus-visible:bg-ring/10',
          isResizing && 'bg-ring/10'
        )}
        onMouseDown={(event) => {
          if (event.button === 0) {
            onResizeStart(event)
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
            return
          }
          event.preventDefault()
          onWidthChange(
            clampSidebarResizeWidth(
              width + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 40 : 10),
              minWidth,
              maxWidth
            )
          )
        }}
      >
        <div
          className={cn(
            'w-px bg-border transition-colors group-hover:bg-ring/50 group-focus-visible:bg-ring',
            isResizing && 'bg-ring'
          )}
        />
      </div>
      <div ref={pane} className="min-w-0 flex-1">
        {selected && renderTile(selected, height)}
      </div>
    </div>
  )
}
