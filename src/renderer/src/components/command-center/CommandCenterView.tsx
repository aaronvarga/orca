import type { RepoIcon } from '../../../../shared/repository/appearance/repo-icon'
import type { NativeChatStructuredViewProps } from '@/components/native-chat/native-chat-view-types'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { Tab } from '../../../../shared/workspace-layout/tab-groups/tab-types'
import { CommandCenterViewMenu } from './CommandCenterViewMenu'
import { TerminalTile } from './TerminalTile'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, RefreshCw, Grid2X2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { CommandCenterProjectTabs } from './CommandCenterProjectTabs'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import type { CommandCenterSession } from '@/lib/terminal-inventory/terminal-inventory-state'
import type {
  CommandCenterPresentation,
  CommandCenterProjectScope
} from '../../../../shared/ui-chrome/command-center-presentation'
import type { Repo } from '../../../../shared/repository/repo-types'
import {
  commandCenterColumns,
  commandCenterProjectKey,
  orderCommandCenterSessions,
  moveCommandCenterSession
} from './command-center-layout'

import { rollupProjectRailStatuses, type ProjectRailStatus } from '../sidebar/project-rail-status'

type CommandCenterTileProject = {
  projectOwnerId?: ExecutionHostId
  activity?: ProjectRailStatus
  projectName?: string
  projectColor?: string | null
  projectIcon?: RepoIcon | null
  repo?: Repo
  hostLabel: string
  attention?: boolean
}

export type CommandCenterTerminalTile = CommandCenterSession &
  CommandCenterTileProject & { kind?: 'terminal' }
export type CommandCenterChatTile = CommandCenterTileProject & {
  kind: 'chat'
  id: string
  ownerId: ExecutionHostId
  repoId?: string
  available: boolean
  unavailableReason?: string
  title: string
  tab: Tab
  chat: NativeChatStructuredViewProps
}
export type CommandCenterTile = CommandCenterTerminalTile | CommandCenterChatTile

export function CommandCenterView({
  sessions,
  presentation,
  projectScope,
  projectName,
  onCloseProject,
  onChange,
  headerTarget,
  onRefresh,
  refreshing,
  onOpen,
  onRename,
  onEnd,
  renderTerminal,
  collapsed,
  onCollapse,
  error
}: {
  sessions: CommandCenterTile[]
  presentation: CommandCenterPresentation
  projectScope?: CommandCenterProjectScope
  projectName?: string
  onCloseProject?: () => void
  onChange: (value: CommandCenterPresentation) => void
  headerTarget: HTMLElement | null
  onRefresh: () => void
  refreshing: boolean
  onOpen: (session: CommandCenterTile) => void
  onRename: (session: CommandCenterTile, title: string) => void
  onEnd: (session: CommandCenterTile) => void
  renderTerminal: (session: CommandCenterTile) => React.ReactNode
  collapsed: ReadonlySet<string>
  onCollapse: (id: string) => void
  error?: string | null
}) {
  const t = useTranslate()
  const viewport = useRef<HTMLDivElement>(null)
  const dragged = useRef<string | null>(null)
  const [size, setSize] = useState({ width: 960, height: 640 })
  const { showCollapsed } = presentation
  const collapsedAction = showCollapsed
    ? t('commandCenter.hideCollapsed', 'Hide collapsed projects')
    : t('commandCenter.showCollapsed', 'Show collapsed projects')
  const [showHidden, setShowHidden] = useState(false)
  useEffect(() => {
    const el = viewport.current
    if (!el) {
      return
    }
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const update = (patch: Partial<CommandCenterPresentation>) =>
    onChange({ ...presentation, ...patch })
  const ordered = orderCommandCenterSessions(sessions, presentation.order)
  const projectTabs = !projectScope && presentation.projectTabs
  const tabs = new Map<string, CommandCenterTile[]>()
  if (projectTabs) {
    for (const session of sessions) {
      if (presentation.host !== 'all' && session.ownerId !== presentation.host) {
        continue
      }
      const key = commandCenterProjectKey(session)
      const group = tabs.get(key) ?? []
      group.push(session)
      tabs.set(key, group)
    }
  }
  const projectLabel = (s: CommandCenterTile) =>
    s.repo?.displayName ?? s.projectName ?? s.repoId ?? t('commandCenter.project', 'Project')
  const projectTabRows = [...tabs].map(([id, group]) => ({
    id,
    label: projectLabel(group[0]),
    host: group[0].hostLabel,
    count: group.length,
    status: rollupProjectRailStatuses(
      group.flatMap((session) => (session.available && session.activity ? [session.activity] : []))
    )
  }))
  projectTabRows.sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id))
  const activeProjectTab = tabs.has(presentation.projectTab)
    ? presentation.projectTab
    : (projectTabRows.find(({ id }) => tabs.get(id)?.[0].repoId === presentation.project)?.id ??
      projectTabRows[0]?.id ??
      'all')
  useEffect(() => {
    if (projectTabs && activeProjectTab !== 'all' && presentation.projectTab !== activeProjectTab) {
      onChange({ ...presentation, projectTab: activeProjectTab })
    }
  }, [activeProjectTab, onChange, presentation, projectTabs])
  const filtered = ordered.filter(
    (s) =>
      (projectScope
        ? s.repoId === projectScope.repoId &&
          (s.projectOwnerId ?? s.ownerId) === projectScope.hostId
        : (projectTabs
            ? commandCenterProjectKey(s) === activeProjectTab
            : presentation.project === 'all' || s.repoId === presentation.project) &&
          (presentation.host === 'all' || s.ownerId === presentation.host)) &&
      (showCollapsed || !collapsed.has(s.id)) &&
      (showHidden || !presentation.hidden.includes(s.id))
  )
  const ids = ordered.map((s) => s.id)
  const moveIds = projectTabs ? filtered.map((s) => s.id) : ids
  const groups = new Map<string, CommandCenterTile[]>()
  for (const session of filtered) {
    const key =
      !projectTabs && !projectScope && presentation.groupByProject
        ? JSON.stringify([session.ownerId, session.repoId])
        : 'all'
    const group = groups.get(key) ?? []
    group.push(session)
    groups.set(key, group)
  }
  const columns = commandCenterColumns(presentation, filtered.length, size.width)
  const layoutGroups: [string, CommandCenterTile[]][] =
    presentation.layout === 'manual' ? [...groups] : [['all', [...groups.values()].flat()]]
  const rows =
    presentation.layout === 'auto-columns'
      ? 1
      : presentation.layout === 'manual'
        ? presentation.rows
        : Math.max(
            1,
            Math.min(Math.ceil(filtered.length / columns), Math.floor((size.height + 12) / 232))
          )
  const tileHeight = Math.max(220, Math.floor((size.height - (rows - 1) * 12) / rows))
  const hosts = [...new Map(sessions.map((s) => [s.ownerId, s.hostLabel])).entries()]
  const projects = [...new Map(sessions.map((s) => [s.repoId ?? '', projectLabel(s)])).entries()]
  return (
    <Tabs
      value={activeProjectTab}
      onValueChange={(projectTab) => update({ projectTab })}
      variant="workspace"
      className="min-h-0 min-w-0 flex-1"
    >
      {headerTarget
        ? createPortal(
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2 px-3 [-webkit-app-region:no-drag]">
              {projectTabs && projectTabRows.length > 0 && (
                <CommandCenterProjectTabs projectTabRows={projectTabRows} />
              )}
              {projectScope && (
                <div className="mr-auto flex min-w-0 items-center gap-1.5">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={onCloseProject}
                        aria-label={t('commandCenter.showProjectTabs', 'Show Project Tabs')}
                      >
                        <ArrowLeft className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {t('commandCenter.showProjectTabs', 'Show Project Tabs')}
                    </TooltipContent>
                  </Tooltip>
                  <span className="truncate text-sm font-medium">
                    {projectName ?? t('commandCenter.projectCenter', 'Project Command Center')}
                  </span>
                </div>
              )}
              <div className="flex shrink-0 items-center gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={collapsedAction}
                      onClick={() => update({ showCollapsed: !showCollapsed })}
                    >
                      {showCollapsed ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{collapsedAction}</TooltipContent>
                </Tooltip>
                <CommandCenterViewMenu
                  presentation={presentation}
                  projectScoped={!!projectScope}
                  onChange={onChange}
                  projects={projects}
                  hosts={hosts}
                  showHidden={showHidden}
                  onShowHiddenChange={setShowHidden}
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={onRefresh}
                      disabled={refreshing}
                      aria-label={t('commandCenter.refresh', 'Refresh sessions')}
                    >
                      <RefreshCw
                        className={
                          refreshing ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'
                        }
                      />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('commandCenter.refresh', 'Refresh sessions')}</TooltipContent>
                </Tooltip>
              </div>
            </div>,
            headerTarget
          )
        : null}
      {error ? (
        <p role="alert" className="border-b border-border px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <TabsContent value={activeProjectTab} className="min-h-0 flex flex-1 flex-col">
        <div ref={viewport} className="scrollbar-sleek min-h-0 flex-1 overflow-auto p-3">
          {filtered.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-muted-foreground">
              <Grid2X2 className="size-6" />
              <p className="text-sm">{t('commandCenter.empty', 'No sessions match this view.')}</p>
              <Button variant="outline" size="sm" onClick={onRefresh}>
                {t('commandCenter.refresh', 'Refresh sessions')}
              </Button>
            </div>
          ) : null}
          <div data-command-center-tiles="" className="space-y-3">
            {layoutGroups.map(([key, group]) => {
              const buckets = Array.from({ length: columns }, (): CommandCenterTile[] => [])
              group.forEach((session, index) => buckets[index % buckets.length].push(session))
              const strips = buckets.map(
                (items) =>
                  presentation.layout === 'auto-columns' &&
                  items.length > 0 &&
                  items.every((s) => collapsed.has(s.id))
              )
              const columnOrder = buckets
                .map((_, column) => column)
                .sort((a, b) => Number(strips[b]) - Number(strips[a]))
              return (
                <section
                  key={key}
                  className="min-w-0"
                  aria-label={
                    !projectTabs &&
                    !projectScope &&
                    presentation.groupByProject &&
                    presentation.layout === 'manual'
                      ? (group[0].repo?.displayName ?? group[0].projectName)
                      : undefined
                  }
                >
                  <div
                    className="grid gap-3"
                    style={{
                      gridTemplateColumns: columnOrder
                        .map((column) =>
                          strips[column]
                            ? '48px'
                            : presentation.layout === 'manual' ||
                                presentation.layout === 'auto-columns'
                              ? 'minmax(320px, 1fr)'
                              : 'minmax(0, 1fr)'
                        )
                        .join(' ')
                    }}
                  >
                    {columnOrder.map((column) => (
                      <div key={column} className="flex min-w-0 flex-col gap-3">
                        {buckets[column].map((session) => (
                          <TerminalTile
                            key={session.id}
                            session={session}
                            collapsed={collapsed.has(session.id)}
                            onCollapse={() => onCollapse(session.id)}
                            onOpen={() => onOpen(session)}
                            onRename={(title) => onRename(session, title)}
                            onEnd={() => onEnd(session)}
                            hidden={presentation.hidden.includes(session.id)}
                            onHide={() =>
                              update({
                                hidden: presentation.hidden.includes(session.id)
                                  ? presentation.hidden.filter((id) => id !== session.id)
                                  : [...presentation.hidden, session.id]
                              })
                            }
                            onMove={(direction) => {
                              const index = moveIds.indexOf(session.id)
                              const target = moveIds[index + direction]
                              if (target) {
                                update({ order: moveCommandCenterSession(ids, session.id, target) })
                              }
                            }}
                            canMoveEarlier={moveIds.indexOf(session.id) > 0}
                            canMoveLater={moveIds.indexOf(session.id) < moveIds.length - 1}
                            renderTerminal={renderTerminal}
                            height={tileHeight}
                            strip={strips[column]}
                            onDragStart={() => {
                              dragged.current = session.id
                            }}
                            onDrop={() => {
                              if (dragged.current) {
                                update({
                                  order: moveCommandCenterSession(ids, dragged.current, session.id)
                                })
                              }
                              dragged.current = null
                            }}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      </TabsContent>
    </Tabs>
  )
}
