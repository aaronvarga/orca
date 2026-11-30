import type { AppState } from '@/store/types'
import { splitRatioIntentAt } from '../../../../../shared/workspace-layout/tab-groups/split-ratio-intents'
import { sendLayoutApply } from './layout-apply-send'

export function setTabGroupRatio(
  get: () => AppState,
  worktreeId: string,
  nodePath: string,
  ratio: number
): void {
  const state = get()
  state.setTabGroupSplitRatio(worktreeId, nodePath, ratio)
  const layout = get().layoutByWorktree[worktreeId]
  // Send split identity with the ratio so main refuses it if this path now names another split.
  const intent = layout && splitRatioIntentAt(layout, nodePath, ratio)
  if (intent && layout !== state.layoutByWorktree[worktreeId]) {
    const keep = (): void => {}
    sendLayoutApply(
      get(),
      worktreeId,
      { type: 'setGroupRatios', ratios: [intent] },
      { apply: keep, asToday: keep, drawn: true }
    )
  }
}
