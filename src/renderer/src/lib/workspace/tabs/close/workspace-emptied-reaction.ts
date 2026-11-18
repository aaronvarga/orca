import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../../../../shared/workspace/identity/floating-workspace-id'
import { useAppStore } from '../../../../store/index'
import { armFloatingPanelReclaimIntent } from '@/store/workspaces/floating/floating-workspace-focus-reclaim'
import { isFloatingWorkspacePanelFocused } from '@/store/workspaces/floating/floating-workspace-terminal-actions'
import { selectFloatingVisibleTabCount } from '@/store/workspaces/floating/floating-workspace-panel-selector'
import { hasSplitLandingGroup } from '@/store/slices/tabs/split-landing-groups'
import { showWorkspaceSessionChooser } from '@/lib/workspace/activation/workspace-session-chooser'

/** Capture panel ownership before prompts/removal blur it; run the captured reaction only after the close lands. */
export function captureWorkspaceEmptiedReaction(worktreeId: string): () => void {
  // Emptying the floating panel retains keyboard ownership; workspaces show their chooser.
  if (worktreeId === FLOATING_TERMINAL_WORKTREE_ID) {
    // A focused floating browser page counts: its <webview> is the panel's activeElement.
    const panelOwned = isFloatingWorkspacePanelFocused()
    return () => {
      if (panelOwned && selectFloatingVisibleTabCount(useAppStore.getState()) === 0) {
        armFloatingPanelReclaimIntent()
      }
    }
  }
  return () => showChooserIfEmpty(worktreeId)
}

function showChooserIfEmpty(worktreeId: string): void {
  const state = useAppStore.getState()
  if (state.activeWorktreeId !== worktreeId) {
    return
  }
  if (
    state.reconcileWorktreeTabModel(worktreeId).renderableTabCount === 0 &&
    !hasSplitLandingGroup(state, worktreeId)
  ) {
    state.setActiveWorktree(null, undefined, { keepPendingCreation: true })
  }
}
