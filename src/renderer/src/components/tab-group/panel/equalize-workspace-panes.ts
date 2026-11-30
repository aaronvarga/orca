import { equalizedTabGroupSplitRatio } from '../../../../../shared/workspace-layout/tab-groups/tab-group-layout-tree'
import type { AppState } from '@/store/types'
import { ORCA_LAYOUT_OWNER_IS_MAIN } from '../../../../../shared/workspace-layout/layout-owner-switch'
import type { TabGroupLayoutNode } from '../../../../../shared/workspace-layout/tab-groups/tab-types'
import { setTabGroupRatio } from '@/runtime/workspace-layout/commands/tab-group-ratio-owner-command'

export function equalizeWorkspacePanes(worktreeId: string, get: () => AppState): void {
  const state = get()
  const layout = state.layoutByWorktree[worktreeId]
  if (!layout) {
    return
  }
  const visit = (node: TabGroupLayoutNode, path: string) => {
    if (node.type === 'leaf') {
      return
    }
    const ratio = equalizedTabGroupSplitRatio(node)
    if (ORCA_LAYOUT_OWNER_IS_MAIN) {
      setTabGroupRatio(get, worktreeId, path, ratio)
    } else {
      state.setTabGroupSplitRatio(worktreeId, path, ratio)
    }
    visit(node.first, path ? `${path}.first` : 'first')
    visit(node.second, path ? `${path}.second` : 'second')
  }
  visit(layout, '')
}
