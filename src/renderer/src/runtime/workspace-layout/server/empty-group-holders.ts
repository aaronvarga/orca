// Which main holds a workspace's empty split groups: local main does, and a paired server only with
// LAYOUT_EMPTY_GROUPS_CAPABILITY. Against an older server they stay the window's own, as today.

import { runtimeEnvironmentIdUnlessTwin } from '@/lib/workspace/ownership/resolve-owner'
import type { WorktreeOperationRouteState } from '@/lib/workspace/ownership/worktree-operation-route'
import type { AppState } from '@/store/types'
import type { LayoutFrameSlices } from '@/store/workspace-layout/frames/workspace-layout-frame-slices'
import type { HeldDrawnTabs } from '@/store/workspace-layout/frames/workspace-layout-frame-held-tabs'
import { serverLayoutApplyRoute } from './server-layout-apply-routes'

export function mainHoldsEmptyGroups(
  state: WorktreeOperationRouteState,
  worktreeId: string
): boolean {
  const environmentId = runtimeEnvironmentIdUnlessTwin(state, worktreeId)
  return (
    !environmentId || serverLayoutApplyRoute(environmentId, worktreeId)?.holdsEmptyGroups === true
  )
}

/** Keep empty groups drawn by the window but absent from the host's layout. */
export function heldWithLocalEmptyGroups(
  state: WorktreeOperationRouteState & Pick<AppState, 'groupsByWorktree' | 'splitLandingGroupIds'>,
  frame: Pick<LayoutFrameSlices, 'groupsByWorktree' | 'unifiedTabsByWorktree'>,
  keys: readonly string[],
  held: HeldDrawnTabs
): HeldDrawnTabs {
  const local = new Map<string, ReadonlySet<string>>()
  for (const key of keys) {
    const groups = state.groupsByWorktree[key] ?? []
    const empty = groups.filter((group) => !group.tabOrder.length)
    // The sole chooser is window-owned even when the host supports empty split groups.
    const keepsRootChooser =
      groups.length === 1 &&
      empty.length === 1 &&
      state.splitLandingGroupIds[empty[0].id] === key &&
      !frame.groupsByWorktree[key]?.length &&
      !frame.unifiedTabsByWorktree[key]?.length
    if (empty.length > 0 && (keepsRootChooser || !mainHoldsEmptyGroups(state, key))) {
      local.set(key, new Set(empty.map((group) => group.id)))
    }
  }
  if (local.size === 0) {
    return held
  }
  return {
    ...held,
    // Only the groups: the frame's tree still draws, with them laid over it.
    isTabHeld: (workspace, id) =>
      held.isTabHeld(workspace, id) || local.get(workspace)?.has(id) === true
  }
}
