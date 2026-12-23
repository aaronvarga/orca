import { useAppStoreKey } from '@/store/use-app-store-keys'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'
import TabGroupSplitLayout from '../tab-group/TabGroupSplitLayout'
import ProjectRail from './ProjectRail'

const workspace = 'empty::/projects/empty'
function Preview() {
  const active = useAppStoreKey(
    'activeWorktreeId',
    (activeWorktreeId) => activeWorktreeId === workspace
  )
  const layout = useAppStoreKey(
    'layoutByWorktree',
    (layoutByWorktree) => layoutByWorktree[workspace]
  )
  const focused = useAppStoreKey(
    'activeGroupIdByWorktree',
    (activeGroupIdByWorktree) => activeGroupIdByWorktree[workspace]
  )
  return (
    <ConfirmationDialogProvider>
      <div className="flex h-[540px] bg-background">
        <ProjectRail />
        <div className="relative flex min-w-0 flex-1 flex-col">
          {active && layout ? (
            <TabGroupSplitLayout
              layout={layout}
              worktreeId={workspace}
              focusedGroupId={focused}
              isWorktreeActive
            />
          ) : null}
        </div>
      </div>
    </ConfirmationDialogProvider>
  )
}
export const firstClick = defineFixture({
  width: 800,
  store: {
    activeView: 'terminal',
    activeWorktreeId: null,
    activeRepoId: null,
    sidebarOpen: false,
    workspaceSessionReady: true,
    terminalStartupRestorationReady: true,
    repos: [
      {
        id: 'empty',
        displayName: 'Empty project',
        path: '/projects/empty',
        badgeColor: '',
        addedAt: 1
      }
    ],
    worktreesByRepo: {
      empty: [
        {
          id: workspace,
          repoId: 'empty',
          path: '/projects/empty',
          displayName: 'main',
          branch: 'main',
          head: 'abc',
          isBare: false,
          isUnread: false,
          isPinned: false,
          isMainWorktree: true,
          comment: '',
          linkedIssue: null,
          linkedPR: null,
          linkedLinearIssue: null,
          isArchived: false,
          sortOrder: 0,
          lastActivityAt: 0
        }
      ]
    },
    groupsByWorktree: {
      [workspace]: [{ id: 'root', worktreeId: workspace, activeTabId: null, tabOrder: [] }]
    },
    layoutByWorktree: { [workspace]: { type: 'leaf', groupId: 'root' } },
    activeGroupIdByWorktree: { [workspace]: 'removed-group' },
    unifiedTabsByWorktree: {},
    splitLandingGroupIds: {}
  },
  render: () => <Preview />,
  interact: async (frame) => {
    frame.querySelector<HTMLButtonElement>('[aria-label="Empty project · local"]')?.click()
    for (let i = 0; i < 60 && !frame.querySelector('[cmdk-input]'); i++) {
      await new Promise(requestAnimationFrame)
    }
    const input = frame.querySelector<HTMLElement>('[cmdk-input]')
    if (!input || input.getBoundingClientRect().height === 0) {
      throw new Error('The first project click must display the session picker')
    }
  }
})
