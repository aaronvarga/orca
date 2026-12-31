import { create } from 'zustand'

const none: ReadonlySet<string> = new Set()
const hidden = create<ReadonlyMap<string, ReadonlySet<string>>>(() => new Map())

export function useHiddenReviewTabs(worktreeId: string | null) {
  return hidden((state) => (worktreeId && state.get(worktreeId)) || none)
}

export function hiddenReviewTabs(worktreeId: string) {
  return hidden.getState().get(worktreeId) ?? none
}

// Window-local presentation only. The host still owns the open tab and its running chat.
export function setReviewTabHidden(worktreeId: string, tabId: string, hide: boolean) {
  const current = hiddenReviewTabs(worktreeId)
  if (current.has(tabId) === hide) {
    return
  }
  const tabs = new Set(current)
  if (hide) {
    tabs.add(tabId)
  } else {
    tabs.delete(tabId)
  }
  const next = new Map(hidden.getState())
  if (tabs.size) {
    next.set(worktreeId, tabs)
  } else {
    next.delete(worktreeId)
  }
  hidden.setState(next, true)
}
