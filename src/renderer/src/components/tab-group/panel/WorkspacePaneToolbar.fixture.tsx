import { useState, type CSSProperties } from 'react'
import { RetainedPaneHost } from '../retained-pane/RetainedPaneHost'
import { tabGroupBodyAnchorName } from '../retained-pane/tab-group-body-anchor'
import { registerTabGroupBody } from '../retained-pane/tab-group-body-geometry'
import { useAppStore } from '@/store'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { WorkspacePaneToolbar } from './WorkspacePaneToolbar'
import { usePanePresentationStyle } from './use-workspace-pane-presentation'
import { MessageSquarePlus, SquareTerminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NativeChatSettingsButton } from '@/components/native-chat/appearance/NativeChatSettingsButton'
import { useDocumentDarkTheme } from '@/hooks/theme/use-document-dark-theme'

const groups = [
  { id: 'left', worktreeId: 'toolbar-workspace', activeTabId: 'chat', tabOrder: ['chat'] },
  { id: 'right', worktreeId: 'toolbar-workspace', activeTabId: 'terminal', tabOrder: ['terminal'] }
]
function Pane({ groupId, visible }: { groupId: string; visible: boolean }) {
  const { setElement, floating, style } = usePanePresentationStyle(
    'toolbar-workspace',
    groupId,
    visible
  )
  const bodyStyle: CSSProperties & { anchorName: string } = {
    anchorName: tabGroupBodyAnchorName(groupId)
  }
  return (
    <div
      role="region"
      ref={setElement}
      style={style}
      aria-label={`${groupId} pane`}
      data-pane-floating={floating || undefined}
      className={`flex min-h-64 min-w-0 flex-1 flex-col overflow-hidden border border-border bg-card text-card-foreground ${floating ? 'rounded-md shadow-floating max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-4rem)]' : ''}`}
    >
      <div className="h-8 shrink-0 border-b border-border px-2 text-sm">{groupId} tab</div>
      <div
        ref={(node) => (node ? registerTabGroupBody(groupId, node) : undefined)}
        className="min-h-0 flex-1"
        style={bodyStyle}
      />
    </div>
  )
}
function Session({
  groupId,
  visible,
  withTabSplits = false
}: {
  groupId: string
  visible: boolean
  withTabSplits?: boolean
}) {
  const dark = useDocumentDarkTheme()
  return (
    <RetainedPaneHost worktreeId="toolbar-workspace" groupId={groupId} isVisible={visible}>
      <section
        role="region"
        aria-label={`${groupId} session`}
        className="flex min-h-0 flex-1 flex-col bg-card text-card-foreground"
      >
        <header
          className="pane-title-bar flex h-8 shrink-0 justify-end bg-muted"
          data-active-pane
          data-chromeless
          data-pane-title-surface={dark ? 'dark' : 'light'}
          style={{ position: 'relative' }}
        >
          <div className="pane-title-actions flex items-center gap-0">
            <Button variant="pane-title" size="icon-xs" aria-label="Hand off to another agent">
              <MessageSquarePlus className="size-3.5" />
            </Button>
            <Button variant="pane-title" size="icon-xs" aria-label="Show terminal">
              <SquareTerminal className="size-3" />
            </Button>
            <WorkspacePaneToolbar
              worktreeId="toolbar-workspace"
              groupId={groupId}
              onSplit={withTabSplits ? () => {} : undefined}
              onEqualize={withTabSplits ? () => {} : undefined}
              onClose={() => useAppStore.getState().closeEmptyGroup('toolbar-workspace', groupId)}
            />
            <NativeChatSettingsButton />
          </div>
        </header>
        <article className="p-4 text-sm">
          {groupId === 'left'
            ? 'Existing chat session'
            : groupId === 'right'
              ? 'Existing terminal session'
              : 'Choose a session'}
        </article>
      </section>
    </RetainedPaneHost>
  )
}
function Panes({ withTabSplits = false }: { withTabSplits?: boolean }) {
  const rows = useAppStore((state) => state.groupsByWorktree['toolbar-workspace'])
  const [visible, setVisible] = useState(true)
  return (
    <div className="relative flex h-[640px] flex-col bg-background p-3">
      <button className="mb-2 self-start text-xs" onClick={() => setVisible(!visible)}>
        {visible ? 'Hide workspace' : 'Show workspace'}
      </button>
      <div className="relative min-h-0 flex-1" style={{ display: visible ? 'flex' : 'none' }}>
        <div className="flex min-h-0 flex-1 gap-3">
          {rows.map((group) => (
            <Pane key={group.id} groupId={group.id} visible={visible} />
          ))}
        </div>
        {rows.map((group) => (
          <Session
            key={group.id}
            groupId={group.id}
            visible={visible}
            withTabSplits={withTabSplits}
          />
        ))}
      </div>
    </div>
  )
}
export const desktop = defineFixture({
  width: 1200,
  store: {
    groupsByWorktree: { 'toolbar-workspace': groups },
    activeGroupIdByWorktree: { 'toolbar-workspace': 'left' },
    layoutByWorktree: {
      'toolbar-workspace': {
        type: 'split',
        direction: 'horizontal',
        first: { type: 'leaf', groupId: 'left' },
        second: { type: 'leaf', groupId: 'right' },
        ratio: 0.7
      }
    },
    unifiedTabsByWorktree: {
      'toolbar-workspace': [
        {
          id: 'chat',
          entityId: 'chat-session',
          groupId: 'left',
          worktreeId: 'toolbar-workspace',
          contentType: 'agent-session',
          agentSessionAgent: 'codex',
          label: 'Codex Chat',
          customLabel: null,
          color: null,
          sortOrder: 0,
          createdAt: 1
        },
        {
          id: 'terminal',
          entityId: 'terminal-session',
          groupId: 'right',
          worktreeId: 'toolbar-workspace',
          contentType: 'terminal',
          label: 'Terminal',
          customLabel: null,
          color: null,
          sortOrder: 1,
          createdAt: 1
        }
      ]
    }
  },
  render: () => <Panes />
})

export const floating = defineFixture({
  ...desktop,
  interact: async (frame) => {
    const session = frame.querySelector<HTMLElement>('[aria-label="left session"]')
    const pane = frame.querySelector<HTMLElement>('[aria-label="left pane"]')
    const float = session?.querySelector<HTMLButtonElement>('[aria-label="Float Pane"]')
    if (!session || !pane || !float) {
      throw new Error('Floating pane fixture did not mount')
    }
    float.click()
    const settle = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
    await settle()
    const before = pane.getBoundingClientRect()
    const toggle = frame.querySelector<HTMLButtonElement>('button')
    toggle?.click()
    await settle()
    toggle?.click()
    await settle()
    const after = pane.getBoundingClientRect()
    const rect = session.getBoundingClientRect()
    if (
      Math.abs(before.width - after.width) > 1 ||
      Math.abs(before.height - after.height) > 1 ||
      !session.contains(
        document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
      )
    ) {
      throw new Error('Floating session disappeared after hiding its workspace')
    }
  }
})

export const focused = defineFixture({
  ...desktop,
  interact: (frame) => frame.querySelector<HTMLButtonElement>('[aria-label="Split Right"]')?.focus()
})

export const equalizeAcrossTabs = defineFixture({
  ...desktop,
  render: () => <Panes withTabSplits />,
  interact: (frame) => {
    const button = frame.querySelector<HTMLButtonElement>('button[aria-label="Equalize Splits"]')
    if (!button || button.disabled) {
      throw new Error('Equalize must be available across the open tab panes')
    }
    button.click()
    const layout = useAppStore.getState().layoutByWorktree['toolbar-workspace']
    if (layout?.type !== 'split' || layout.ratio !== 0.5) {
      throw new Error('Tab split controls must also equalize the workspace panes')
    }
    const state = useAppStore.getState()
    const tabs = state.unifiedTabsByWorktree['toolbar-workspace']
    const terminal = tabs.find((tab) => tab.contentType === 'terminal')!
    useAppStore.setState({
      unifiedTabsByWorktree: {
        'toolbar-workspace': [...tabs, { ...terminal, id: 'extra', groupId: 'left' }]
      },
      groupsByWorktree: {
        'toolbar-workspace': groups.map((group) =>
          group.id === 'left' ? { ...group, tabOrder: [...group.tabOrder, 'extra'] } : group
        )
      },
      layoutByWorktree: { 'toolbar-workspace': { ...layout, ratio: 0.7 } }
    })
    state.closeUnifiedTab('extra', { terminalRetirementHandled: true })
    const afterTabClose = useAppStore.getState().layoutByWorktree['toolbar-workspace']
    if (afterTabClose?.type !== 'split' || afterTabClose.ratio !== 0.5) {
      throw new Error('Closing a tab must immediately equalize the remaining panes')
    }
    const empty = state.createEmptySplitGroup('toolbar-workspace', 'right', 'right')
    if (!empty) {
      throw new Error('The empty split pane must open before closing')
    }
    state.closeEmptyGroup('toolbar-workspace', empty)
    const afterPaneClose = useAppStore.getState().layoutByWorktree['toolbar-workspace']
    if (afterPaneClose?.type !== 'split' || afterPaneClose.ratio !== 0.5) {
      throw new Error('Closing an empty pane must immediately equalize the remaining panes')
    }
  }
})
