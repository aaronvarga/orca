import { WorkspaceTabLayoutMenu } from './WorkspaceTabLayoutMenu'
import { useAppStore } from '@/store'
import { defineFixture } from '../../../component-fixtures/component-fixture'

const worktreeId = 'layout-fixture'

const tabs = ['One', 'Two', 'Three', 'Four'].map((label, index) => ({
  id: `tab-${index}`,
  entityId: `tab-${index}`,
  label,
  worktreeId,
  groupId: 'root',
  contentType: 'agent-session' as const,
  customLabel: null,
  color: null,
  sortOrder: index,
  createdAt: 0
}))
export const menu = defineFixture({
  width: 720,
  store: {
    updateSettingsOrThrow: async (patch) => {
      useAppStore.setState((state) =>
        state.settings ? { settings: { ...state.settings, ...patch } } : {}
      )
    },
    activeView: 'terminal',
    activeWorktreeId: worktreeId,
    unifiedTabsByWorktree: { [worktreeId]: tabs },
    groupsByWorktree: {
      [worktreeId]: [
        { id: 'root', worktreeId, activeTabId: 'tab-0', tabOrder: tabs.map((tab) => tab.id) }
      ]
    },
    activeGroupIdByWorktree: { [worktreeId]: 'root' },
    layoutByWorktree: { [worktreeId]: { type: 'leaf', groupId: 'root' } }
  },
  render: () => (
    <div
      data-workspace-tab-layout={worktreeId}
      className="@container/tab-strip flex h-8 items-center justify-end gap-0.5 bg-card text-card-foreground"
    >
      <WorkspaceTabLayoutMenu worktreeId={worktreeId} />
    </div>
  ),
  interact: async (frame) => {
    frame.querySelector('[aria-label="Arrange open tabs"]')?.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        ctrlKey: false,
        pointerType: 'mouse'
      })
    )
  }
})

export const arrange = defineFixture({
  ...menu,
  interact: async (frame) => {
    await menu.interact?.(frame)
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const gridItem = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.trim() === 'Auto Grid'
    )
    gridItem?.click()
    const state = useAppStore.getState()
    const groups = state.groupsByWorktree[worktreeId]
    if (groups.length !== 4 || groups.some((group) => group.tabOrder.length !== 1)) {
      throw new Error('Auto Grid must arrange all four open tabs, including when already selected')
    }
    if (state.getActiveTab(worktreeId)?.id !== 'tab-0') {
      throw new Error('Arranging tabs must preserve the selected tab')
    }
  }
})

export const toolbar = defineFixture({ ...menu, interact: undefined })
export const narrowToolbar = defineFixture({ ...toolbar, width: 360 })

const chatSplits = {
  'tab-0': {
    executionHostId: 'local' as const,
    layout: {
      type: 'split' as const,
      direction: 'horizontal' as const,
      first: { type: 'leaf' as const, groupId: 'tab-0' },
      second: { type: 'leaf' as const, groupId: 'tab-1' }
    }
  },
  'tab-2': {
    executionHostId: 'local' as const,
    layout: {
      type: 'split' as const,
      direction: 'vertical' as const,
      first: { type: 'leaf' as const, groupId: 'tab-2' },
      second: { type: 'leaf' as const, groupId: 'tab-3' }
    }
  }
}
export const groupedSessions = defineFixture({
  ...menu,
  store: { ...menu.store, nativeChatTabSplits: chatSplits },
  interact: async (frame) => {
    await menu.interact?.(frame)
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const grid = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.trim() === 'Auto Grid'
    )
    grid?.click()
    const state = useAppStore.getState()
    if (
      JSON.stringify(state.groupsByWorktree[worktreeId].map((group) => group.tabOrder)) !==
      JSON.stringify([
        ['tab-0', 'tab-1'],
        ['tab-2', 'tab-3']
      ])
    ) {
      throw new Error('Grouped arrangement must retain both chat bundles')
    }
  }
})
export const individualSessions = defineFixture({
  ...groupedSessions,
  interact: async (frame) => {
    await menu.interact?.(frame)
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const separate = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.trim() === 'Tile every session separately'
    )
    separate?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const grid = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find(
      (item) => item.textContent?.trim() === 'Auto Grid'
    )
    grid?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const state = useAppStore.getState()
    if (
      state.groupsByWorktree[worktreeId].length !== 4 ||
      Object.keys(state.nativeChatTabSplits ?? {}).length
    ) {
      throw new Error('Individual arrangement must show all four sessions separately')
    }
  }
})
