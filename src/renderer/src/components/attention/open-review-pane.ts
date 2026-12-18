import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { requestNativeChatComposerFocus } from '@/components/native-chat/composer/focus/native-chat-composer-focus-intent'
import { moveTabToGroup } from '@/components/tab-bar/pane-actions/tab-move-to-pane-column'
import {
  applyTabDropAsToday,
  dropTabThroughLayoutOwner
} from '@/runtime/workspace-layout/commands/tab-group-layout-owner-commands'
import { mainHoldsEmptyGroups } from '@/runtime/workspace-layout/server/empty-group-holders'
import { collectTabGroupLayoutGroupIds } from '../../../../shared/workspace-layout/tab-groups/tab-group-moves'
import { failed } from './state'

export function openReviewPane(
  worktreeId: string,
  tabId: string,
  previousTabs: ReadonlyMap<string, string | null>
) {
  const state = useAppStore.getState()
  if (state.activeWorktreeId !== worktreeId) {
    return
  }
  const tab = state.unifiedTabsByWorktree[worktreeId]?.find((item) => item.id === tabId)
  const groups = state.groupsByWorktree[worktreeId] ?? []
  const source = groups.find((group) => group.id === tab?.groupId)
  const layout = state.layoutByWorktree[worktreeId]
  if (
    !source ||
    !layout ||
    (source.tabOrder.length === 1 &&
      (groups.length === 1 ||
        (layout.type === 'split' &&
          layout.direction === 'horizontal' &&
          layout.second.type === 'leaf' &&
          layout.second.groupId === source.id)))
  ) {
    return
  }

  const oldTab = previousTabs.get(source.id)
  if (
    oldTab &&
    oldTab !== tabId &&
    source.tabOrder.includes(oldTab) &&
    source.activeTabId === tabId
  ) {
    state.activateTab(oldTab, { worktreeId })
  }
  const reportFailure = () =>
    failed(
      new Error(
        translate(
          'providerActivity.reviewSplitUnavailable',
          'Could not place the review in a right-hand pane.'
        )
      )
    )

  if (!mainHoldsEmptyGroups(state, worktreeId)) {
    // Older hosts can split beside a leaf, but cannot accept a tab move into a new empty group.
    const leaves = [...collectTabGroupLayoutGroupIds(layout)]
    const rightmost = leaves.findLast((id) => id !== source.id || source.tabOrder.length > 1)
    if (!rightmost) {
      return
    }
    const drop = { kind: 'split', tabId, groupId: rightmost, direction: 'right' } as const
    const moved =
      dropTabThroughLayoutOwner(worktreeId, drop, {
        selectWhenDrawn: true,
        refused: reportFailure,
        moveHere: (move) => move()
      }) || applyTabDropAsToday(worktreeId, drop)
    if (!moved) {
      reportFailure()
    }
    return
  }

  const newGroup = state.createEmptySplitGroup(worktreeId, source.id, 'right', {
    activate: false,
    atWorkspaceEdge: true,
    onCreated: (groupId, created) => {
      const refused = () => {
        useAppStore.getState().closeEmptyGroup(worktreeId, groupId)
        reportFailure()
      }
      if (!created) {
        refused()
        return
      }
      if (useAppStore.getState().activeWorktreeId !== worktreeId) {
        useAppStore.getState().closeEmptyGroup(worktreeId, groupId)
        return
      }
      const moved = moveTabToGroup({ worktreeId, unifiedTabId: tabId, groupId }, undefined, {
        selectWhenDrawn: true,
        refused,
        moveHere: (move) => {
          move()
          if (
            useAppStore
              .getState()
              .groupsByWorktree[worktreeId]?.find((group) => group.id === groupId)
              ?.tabOrder.includes(tabId)
          ) {
            requestNativeChatComposerFocus(tabId)
          } else {
            refused()
          }
        }
      })
      if (!moved) {
        refused()
      } else if (moved === 'moved') {
        requestNativeChatComposerFocus(tabId)
      }
    }
  })
  if (!newGroup) {
    reportFailure()
  }
}
