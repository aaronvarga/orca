import { useState, type ComponentProps } from 'react'
import { commandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'
import { CommandCenterView as View, type CommandCenterTile } from './CommandCenterView'

export function CommandCenterView(props: Omit<ComponentProps<typeof View>, 'headerTarget'>) {
  const [headerTarget, setHeaderTarget] = useState<HTMLDivElement | null>(null)
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={setHeaderTarget} className="titlebar" />
      <View {...props} headerTarget={headerTarget} />
    </div>
  )
}

export const sessions: CommandCenterTile[] = Array.from({ length: 6 }, (_, index) => ({
  id: `local/pty-${index}/generation-1`,
  ownerId: 'local',
  route: { target: { kind: 'local' }, at: 'local' },
  previewPtyId: `pty-${index}`,
  available: true,
  repoId: index < 4 ? 'orca' : 'loadmanager',
  hostLabel: 'Local Mac',
  branch: 'main',
  updatedAt: 1000 + index,
  lastMessage: [
    'I am checking how navigation is wired.',
    'Waiting for the development server.',
    'The terminal inventory needs another check.',
    'The integration checks passed.',
    'Reviewing the receipts flow.',
    'Waiting for permission to run the API.'
  ][index],
  activity: {
    count: 1,
    unread: index === 3,
    state: (['working', 'waiting', 'failed', 'done', 'working', 'permission'] as const)[index],
    progress: index === 4 ? 42 : undefined
  },
  repo: {
    id: index < 4 ? 'orca' : 'loadmanager',
    displayName: index < 4 ? 'Orca' : 'LoadManager',
    path: '/projects',
    badgeColor: index < 4 ? '#7048a6' : '#2d8a64',
    addedAt: 1,
    repoIcon: { type: 'lucide', name: index < 4 ? 'Code2' : 'Package' }
  },
  terminal: {
    handle: `terminal-${index}`,
    ptyId: `pty-${index}`,
    incarnationId: 'generation-1',
    worktreeId: 'workspace-1',
    worktreePath: '/projects/orca',
    branch: 'main',
    tabId: `tab-${index}`,
    leafId: 'leaf',
    title: [
      'Codex · sidebar navigation',
      'Shell · development server',
      'Claude · terminal inventory',
      'Shell · integration checks',
      'Codex · receipts',
      'Shell · API'
    ][index],
    connected: true,
    writable: true,
    lastOutputAt: null,
    preview: ''
  }
}))

export function Preview({
  width,
  height,
  empty = false,
  columns = false,
  balanced = false,
  includeChat = false,
  threeColumns = false,
  fourSessions = false,
  projectTabs = false,
  statusProjects = false,
  triage = false,
  grouped = false
}: {
  width: number
  height: number
  empty?: boolean
  columns?: boolean
  balanced?: boolean
  includeChat?: boolean
  threeColumns?: boolean
  fourSessions?: boolean
  projectTabs?: boolean
  statusProjects?: boolean
  triage?: boolean
  grouped?: boolean
}) {
  const [titles, setTitles] = useState<Record<string, string>>({})
  const [presentation, setPresentation] = useState(
    commandCenterPresentation({
      layout: triage ? 'triage-inbox' : columns || grouped ? 'auto-columns' : 'auto-grid',
      projectTabs,
      groupByProject: grouped || !columns
    })
  )
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    columns && !balanced && !threeColumns
      ? new Set(sessions.slice(0, 2).map((s) => s.id))
      : new Set()
  )
  return (
    <div className="flex" style={{ width, height }}>
      <CommandCenterView
        sessions={(empty
          ? []
          : statusProjects
            ? sessions.map((session, index) => {
                const state = (
                  ['monitoring', 'done', 'working', 'waiting', 'failed', 'permission'] as const
                )[index]
                return {
                  ...session,
                  repoId: state,
                  repo: { ...session.repo!, id: state, displayName: state },
                  activity: { count: 1, unread: state === 'done', state }
                }
              })
            : fourSessions
              ? sessions.slice(0, 4)
              : threeColumns
                ? [sessions[0], sessions[4], sessions[5]]
                : includeChat
                  ? [
                      sessions[0],
                      {
                        kind: 'chat',
                        id: 'local/chat/session',
                        ownerId: 'local',
                        repoId: 'orca',
                        repo: sessions[0].repo,
                        hostLabel: 'Local Mac',
                        available: true,
                        title: 'Review receipts',
                        activity: { count: 1, unread: false, state: 'working' },
                        tab: {
                          id: 'chat',
                          entityId: 'chat-session',
                          worktreeId: 'workspace-1',
                          groupId: 'chat-group',
                          contentType: 'agent-session',
                          agentSessionAgent: 'codex',
                          executionHostId: 'local',
                          label: 'Codex Chat',
                          customLabel: 'Review receipts',
                          color: null,
                          sortOrder: 0,
                          createdAt: 1
                        },
                        chat: {
                          mode: 'structured',
                          tabId: 'chat',
                          sessionId: 'chat-session',
                          target: { kind: 'local' },
                          agent: 'codex',
                          isVisible: true,
                          isFocusedGroup: false
                        }
                      } satisfies CommandCenterTile
                    ]
                  : balanced
                    ? [sessions[0], sessions[4]]
                    : triage
                      ? sessions.map((session, index) =>
                          index === 3
                            ? {
                                ...session,
                                activity: { count: 1, unread: false, state: 'done' as const }
                              }
                            : session
                        )
                      : sessions
        ).map((session): CommandCenterTile =>
          session.kind === 'chat'
            ? { ...session, title: titles[session.id] ?? session.title }
            : { ...session, terminal: { ...session.terminal, paneTitle: titles[session.id] } }
        )}
        presentation={presentation}
        onChange={setPresentation}
        onRefresh={() => {}}
        refreshing={false}
        onOpen={() => {}}
        onRename={(session, title) => setTitles({ ...titles, [session.id]: title })}
        onEnd={() => {}}
        collapsed={collapsed}
        onCollapse={(id) =>
          setCollapsed((value) => {
            const next = new Set(value)
            if (next.has(id)) {
              next.delete(id)
            } else {
              next.add(id)
            }
            return next
          })
        }
        renderTerminal={(session) =>
          session.kind === 'chat' ? (
            <div className="min-h-0 flex-1 p-3 text-sm">Chat transcript preview</div>
          ) : (
            <div className="scrollbar-sleek min-h-0 flex-1 overflow-auto bg-background p-3 font-mono text-xs">
              <div className="text-muted-foreground">~/projects/{session.repoId} · main</div>
              <div className="mt-2">$ pnpm tc</div>
              <div className="mt-1">Checking project references…</div>
              <div className="mt-3 text-muted-foreground">Ready for the next command.</div>
              <div className="mt-2">$ ▋</div>
            </div>
          )
        }
      />
    </div>
  )
}

export function checkCommandCenterHeaderDragRegions(frame: HTMLElement): void {
  const titlebar = frame.querySelector<HTMLElement>('.titlebar')
  const header = titlebar?.firstElementChild
  const region = (element: Element) =>
    getComputedStyle(element).getPropertyValue('-webkit-app-region')
  if (!titlebar || !header || region(header) === 'no-drag' || region(titlebar) !== 'drag') {
    throw new Error('The blank Command Center header must allow native window dragging')
  }
  const controls = [...header.querySelectorAll('button')]
  if (!controls.length || controls.some((control) => region(control) !== 'no-drag')) {
    throw new Error('Command Center header buttons must remain clickable')
  }
}
