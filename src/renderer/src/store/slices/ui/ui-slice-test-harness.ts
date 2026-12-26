import { createStore, type StoreApi } from 'zustand/vanilla'
import { getDefaultUIState } from '../../../../../shared/orca-profiles/constants'
import type { PersistedUIState } from '../../../../../shared/orca-profiles/persisted-ui-state-types'
import type { AppState } from '../../types'
import { createUISlice } from './create-ui-slice'
import { createWorktreeNavHistorySlice } from './workspace-navigation-history'
import { createSettingsSearchState } from '../settings/settings-search-state'

export function createUIStore(): StoreApi<AppState> {
  // Only the UI slice, repo/worktree ids, and right sidebar width fallback are
  // needed for these tests. The worktree-nav-history slice is also included
  // because page opens record view visits.
  return createStore<AppState>()((...args) => ({
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: only the UI actions and dependencies below are exercised.
    ...({} as AppState),
    repos: [],
    worktreesByRepo: {},
    rightSidebarOpen: false,
    rightSidebarWidth: 280,
    markdownTocPanelWidth: 240,
    combinedDiffFileTreeWidth: 256,
    rightSidebarTab: 'explorer',
    rightSidebarExplorerView: 'files',
    // Why: acknowledgeAgents clears the agent-completion marker the terminal slice owns.
    unreadAgentCompletionPanes: {},
    ...createSettingsSearchState(args[0]),
    ...createWorktreeNavHistorySlice(...args),
    ...createUISlice(...args)
  }))
}

export function makePersistedUI(overrides: Partial<PersistedUIState> = {}): PersistedUIState {
  return {
    ...getDefaultUIState(),
    ...overrides
  }
}
