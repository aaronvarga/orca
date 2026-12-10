import { arrangeGroupLeaves } from '../tab-groups/arrange-tab-groups'
import type { TabGroupLayoutNode } from '../tab-groups/tab-types'
import type { TerminalPaneLayoutNode } from '../terminal-tab-types'
import { collectLayoutLeafIdsInOrder } from './terminal-pane-tree'

export type PaneArrangement = 'auto-grid' | 'auto-columns' | 'manual'

export function paneArrangementColumns(
  mode: PaneArrangement,
  count: number,
  columns: number
): number {
  return mode === 'auto-columns'
    ? Math.max(1, count)
    : mode === 'auto-grid'
      ? Math.max(1, Math.ceil(Math.sqrt(count)))
      : columns
}

export function arrangeTerminalPanes(
  root: TerminalPaneLayoutNode,
  mode: PaneArrangement,
  columns: number
): TerminalPaneLayoutNode {
  const ids = collectLayoutLeafIdsInOrder(root)
  const layout = arrangeGroupLeaves(ids, paneArrangementColumns(mode, ids.length, columns))
  const convert = (node: TabGroupLayoutNode): TerminalPaneLayoutNode =>
    node.type === 'leaf'
      ? { type: 'leaf', leafId: node.groupId }
      : {
          type: 'split',
          direction: node.direction === 'horizontal' ? 'vertical' : 'horizontal',
          ratio: node.ratio,
          first: convert(node.first),
          second: convert(node.second)
        }
  return layout ? convert(layout) : root
}
