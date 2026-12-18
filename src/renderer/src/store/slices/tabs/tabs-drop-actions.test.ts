import { expect, it } from 'vitest'
import { useAppStore } from '../../index'
import { splitGroupEntries } from './tabs-group-actions'
import { makeTabGroup, makeUnifiedTab } from './tab-group.test-fixture'

const WT = 'wt-drop-focus'

// Layout g1 | (g2 / g3); dropping g1's only tab empties g1, whose layout sibling is g2.
it.each([
  { case: 'onto a group that is not the sibling', splitDirection: undefined },
  { case: 'onto a new split', splitDirection: 'right' as const }
])('dropUnifiedTab emptying its source focuses the drop target: $case', ({ splitDirection }) => {
  useAppStore.setState({
    activeWorktreeId: WT,
    unifiedTabsByWorktree: {
      [WT]: ['1', '2', '3'].map((n) =>
        makeUnifiedTab({ id: `t${n}`, worktreeId: WT, groupId: `g${n}` })
      )
    },
    groupsByWorktree: {
      [WT]: ['1', '2', '3'].map((n) =>
        makeTabGroup({ id: `g${n}`, worktreeId: WT, tabOrder: [`t${n}`], activeTabId: `t${n}` })
      )
    },
    layoutByWorktree: {
      [WT]: {
        type: 'split',
        direction: 'horizontal',
        first: { type: 'leaf', groupId: 'g1' },
        second: {
          type: 'split',
          direction: 'vertical',
          first: { type: 'leaf', groupId: 'g2' },
          second: { type: 'leaf', groupId: 'g3' }
        }
      }
    },
    activeGroupIdByWorktree: { [WT]: 'g1' }
  })

  const { dropUnifiedTab } = useAppStore.getState()
  expect(dropUnifiedTab('t1', { worktreeId: 'other', groupId: 'g3' })).toBe(false)
  expect(dropUnifiedTab('t1', { groupId: 'g3', splitDirection })).toBe(true)

  const state = useAppStore.getState()
  const targetGroupId = state.unifiedTabsByWorktree[WT].find((tab) => tab.id === 't1')?.groupId
  expect(state.groupsByWorktree[WT].map((group) => group.id)).not.toContain('g1')
  expect(state.activeGroupIdByWorktree[WT]).toBe(targetGroupId)
  expect(state.activeTabId).toBe('t1')
})

it('adds a review pane beside the entire workspace without changing the existing panes', () => {
  const layout = {
    type: 'split',
    direction: 'vertical',
    first: { type: 'leaf', groupId: 'top' },
    second: { type: 'leaf', groupId: 'bottom' },
    ratio: 0.4
  } as const
  const groups = ['top', 'bottom'].map((id) =>
    makeTabGroup({ id, worktreeId: WT, tabOrder: [`${id}-tab`], activeTabId: `${id}-tab` })
  )
  const review = makeTabGroup({ id: 'review', worktreeId: WT })
  const split = splitGroupEntries(
    {
      groupsByWorktree: { [WT]: groups },
      layoutByWorktree: { [WT]: layout },
      activeGroupIdByWorktree: { [WT]: 'bottom' }
    },
    WT,
    { sourceGroupId: 'bottom', splitDirection: 'right', atWorkspaceEdge: true, activate: false },
    review
  )
  expect(split.groups).toEqual([...groups, review])
  expect(split.layout).toEqual({
    type: 'split',
    direction: 'horizontal',
    first: layout,
    second: { type: 'leaf', groupId: 'review' },
    ratio: 0.5
  })
  expect(split.activeGroupId).toBeNull()
})
