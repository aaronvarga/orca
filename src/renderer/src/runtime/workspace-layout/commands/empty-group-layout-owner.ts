// Layout-owner builds: an empty split group the window drew is main's too, so main's frames keep it.

import type { AppState } from '@/store/types'
import { newGroupSplitOf } from './layout-owner-new-group-split'
import { sendLayoutApply, type WindowLayoutCommand } from './layout-apply-send'

const DRAWN = { apply: () => {}, asToday: () => {}, drawn: true } as const

function send(state: AppState, worktreeId: string, command: WindowLayoutCommand): void {
  sendLayoutApply(state, worktreeId, command, DRAWN)
}

/** After the window drew `groupId` empty; the workspace's only group needs no main copy. */
export function sendEmptyGroupCreated(
  state: AppState,
  worktreeId: string,
  groupId: string,
  onCreated?: (groupId: string, created: boolean) => void
): void {
  const placed = newGroupSplitOf(state, worktreeId, groupId, '')
  const show = () => onCreated?.(groupId, true)
  if (
    !placed ||
    !sendLayoutApply(
      state,
      worktreeId,
      { type: 'createEmptyGroup', groupId, split: placed.split },
      { drawn: true, apply: show, asToday: show, refused: () => onCreated?.(groupId, false) }
    )
  ) {
    show()
  }
}

export function sendEmptyGroupClosed(state: AppState, worktreeId: string, groupId: string): void {
  send(state, worktreeId, { type: 'closeEmptyGroup', groupId })
}
