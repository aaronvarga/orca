import { useAppStoreKey } from '@/store/use-app-store-keys'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { useAppStore } from '@/store'
import { WorkspacePaneToolbar } from './WorkspacePaneToolbar'
import { NativeChatTabSplitLayout } from '@/components/native-chat/pane/routing/NativeChatTabSplitLayout'
import type { Tab } from '../../../../../shared/workspace-layout/tab-groups/tab-types'

const workspace = 'folder:equalize-fixture'
const tab = (id: string, groupId: string): Tab => ({
  id,
  entityId: id,
  groupId,
  worktreeId: workspace,
  executionHostId: 'local',
  contentType: 'agent-session',
  agentSessionAgent: 'claude',
  label: id,
  customLabel: null,
  color: null,
  sortOrder: 0,
  createdAt: 1
})

function Panes() {
  const layout = useAppStoreKey(
    'layoutByWorktree',
    (layoutByWorktree) => layoutByWorktree[workspace]
  )
  const split = useAppStoreKey(
    'nativeChatTabSplits',
    (nativeChatTabSplits) => nativeChatTabSplits?.first
  )
  const ratio = layout.type === 'split' ? (layout.ratio ?? 0.5) : 1
  return (
    <div className="bg-background text-foreground">
      <style>
        {
          '[data-chat-split-tab-id]::after { content: attr(data-chat-split-tab-id); padding: 16px; display: block; }'
        }
      </style>
      <div className="flex h-96">
        <section className="flex min-w-0 flex-col" style={{ flex: `${ratio} 1 0%` }}>
          <header className="flex h-8 shrink-0 items-center justify-between border-b border-border px-2 text-sm">
            Two sessions
            <WorkspacePaneToolbar worktreeId={workspace} groupId="left" onClose={() => {}} />
          </header>
          <div className="relative flex-1">
            {split && (
              <NativeChatTabSplitLayout
                layout={split.layout}
                splitKey="first"
                worktreeId={workspace}
              />
            )}
          </div>
        </section>
        <section
          className="flex min-w-0 flex-col border-l border-border"
          style={{ flex: `${1 - ratio} 1 0%` }}
        >
          <header className="flex h-8 shrink-0 items-center justify-between border-b border-border px-2 text-sm">
            One session
            <WorkspacePaneToolbar worktreeId={workspace} groupId="right" onClose={() => {}} />
          </header>
          <div data-single-session className="flex-1 p-4">
            third
          </div>
        </section>
      </div>
    </div>
  )
}

export const acrossTabs = defineFixture({
  width: 1200,
  store: {
    groupsByWorktree: {
      [workspace]: [
        {
          id: 'left',
          worktreeId: workspace,
          activeTabId: 'second',
          tabOrder: ['first', 'second', 'hidden-a', 'hidden-b']
        },
        { id: 'right', worktreeId: workspace, activeTabId: 'third', tabOrder: ['third'] }
      ]
    },
    unifiedTabsByWorktree: {
      [workspace]: [
        tab('first', 'left'),
        tab('second', 'left'),
        tab('third', 'right'),
        tab('hidden-a', 'left'),
        tab('hidden-b', 'left')
      ]
    },
    layoutByWorktree: {
      [workspace]: {
        type: 'split',
        direction: 'horizontal',
        ratio: 0.5,
        first: { type: 'leaf', groupId: 'left' },
        second: { type: 'leaf', groupId: 'right' }
      }
    },
    nativeChatTabSplits: {
      first: {
        executionHostId: 'local',
        layout: {
          type: 'split',
          direction: 'horizontal',
          ratio: 0.7,
          first: { type: 'leaf', groupId: 'first' },
          second: { type: 'leaf', groupId: 'second' }
        }
      },
      'hidden-a': {
        executionHostId: 'local',
        layout: {
          type: 'split',
          direction: 'horizontal',
          ratio: 0.8,
          first: { type: 'leaf', groupId: 'hidden-a' },
          second: { type: 'leaf', groupId: 'hidden-b' }
        }
      }
    }
  },
  render: () => <Panes />,
  interact: async (frame) => {
    const hidden = useAppStore.getState().nativeChatTabSplits?.['hidden-a']
    const buttons = frame.querySelectorAll<HTMLButtonElement>('[aria-label="Equalize Splits"]')
    for (const button of buttons) {
      useAppStore.getState().setTabGroupSplitRatio(workspace, '', 0.5)
      button.click()
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
      const widths = [
        ...frame.querySelectorAll('[data-chat-split-tab-id], [data-single-session]')
      ].map((pane) => pane.getBoundingClientRect().width)
      if (widths.length !== 3 || Math.max(...widths) - Math.min(...widths) > 2) {
        throw new Error(`Visible sessions must have equal widths: ${widths.join(', ')}`)
      }
      if (useAppStore.getState().nativeChatTabSplits?.['hidden-a'] !== hidden) {
        throw new Error('Hidden tab splits must keep their saved proportions')
      }
    }
  }
})
