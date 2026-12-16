import { expect, it } from 'vitest'
import { useAppStore } from '@/store'
import { showWorkspaceSessionChooser } from './workspace-session-chooser'
import { shouldSeedDefaultSurface } from './initial-surface/automatic-default-surface'
import { workspaceLayoutFrameBuildPatch } from '@/runtime/workspace-layout/frames/workspace-layout-frame-builds'
import { NO_HELD_TABS } from '@/store/workspace-layout/frames/workspace-layout-frame-held-tabs'
import { findFocusedSplitLandingGroup } from '@/store/slices/tabs/split-landing-groups'

it('keeps the empty workspace chooser when the first host layout arrives', () => {
  const workspace = 'empty-project'
  useAppStore.setState({
    tabsByWorktree: {},
    unifiedTabsByWorktree: {},
    groupsByWorktree: {},
    layoutByWorktree: {},
    activeGroupIdByWorktree: {},
    splitLandingGroupIds: {},
    browserTabsByWorktree: {},
    openFiles: []
  })
  showWorkspaceSessionChooser(workspace)
  const state = useAppStore.getState()
  const groupId = state.activeGroupIdByWorktree[workspace]
  useAppStore.setState(
    workspaceLayoutFrameBuildPatch(
      state,
      {
        [workspace]: {
          worktreeId: workspace,
          tabs: [],
          groups: [],
          editorFiles: [],
          browserTabs: []
        }
      },
      [workspace],
      {
        keepsTerminalLayout: () => false,
        newRowFields: () => null,
        held: NO_HELD_TABS,
        hidesHosted: 'desktopOnly'
      }
    )
  )
  expect(useAppStore.getState().layoutByWorktree[workspace]).toEqual({ type: 'leaf', groupId })
  expect(findFocusedSplitLandingGroup(useAppStore.getState(), workspace)?.id).toBe(groupId)
  expect(shouldSeedDefaultSurface(workspace, 0)).toBe(false)
  expect(useAppStore.getState().tabsByWorktree[workspace] ?? []).toEqual([])
  expect(useAppStore.getState().unifiedTabsByWorktree[workspace] ?? []).toEqual([])
})
