import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import {
  resolveStructuredAgentSessionOwner,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { getStructuredAgentSessionStatusFeed } from '@/runtime/native-chat/status/structured-agent-session-status-feed'
import { failed, useAttention, workspaces } from '@/lib/attention/state'
import type { Entry } from '#shared/attention/model'

async function openReview(id: string) {
  const entry = useAttention.getState().data.entries.find((item) => item.id === id)
  const session = entry?.session
  const workspace =
    entry &&
    session &&
    workspaces(entry.project).find(
      (worktree) => worktree.id === session.workspace && worktree.hostId === session.host
    )
  if (!entry || !workspace) {
    throw new Error(
      translate(
        'providerActivity.reviewWorkspaceUnavailable',
        'Linked review workspace unavailable.'
      )
    )
  }
  const { run } = await import('./launch')
  await run(entry, undefined, workspace)
}

function observeReview(entry: Entry): (() => void) | undefined {
  const session = entry.session
  if (
    !session ||
    !entry.assessment ||
    entry.assessment.result ||
    session.head !== entry.assessment.head
  ) {
    return
  }
  const host =
    session.host ?? resolveStructuredAgentSessionOwner(useAppStore.getState(), session.workspace)
  const target = structuredAgentSessionTargetForHost(host)
  if (!target) {
    return
  }
  const { id: sessionId, workspace: workspaceId } = session
  const feed = getStructuredAgentSessionStatusFeed(target)
  const toastId = `attention-review-permission:${entry.id}`
  function update() {
    const summary = feed.getSnapshot().get(sessionId)
    const pending =
      summary?.workspaceId === workspaceId && summary.status === 'attention'
        ? summary.awaitsApproval
          ? 'permission'
          : summary.awaitsBlockingQuestion || summary.attentionAsksOnlyQuestions
            ? 'question'
            : undefined
        : undefined
    const { reviewPromptRequests } = useAttention.getState()
    if (reviewPromptRequests.get(entry.id) === pending) {
      return
    }
    const next = new Map(reviewPromptRequests)
    if (pending) {
      next.set(entry.id, pending)
      const label =
        pending === 'permission'
          ? translate('providerActivity.waitingForPermission', 'Waiting for permission')
          : translate('providerActivity.waitingForInput', 'Waiting for input')
      toast.warning(label, {
        id: toastId,
        description: entry.title,
        action: {
          label: translate('providerActivity.openSession', 'Open session'),
          onClick: () => void openReview(entry.id).catch(failed)
        }
      })
    } else {
      next.delete(entry.id)
      toast.dismiss(toastId)
    }
    useAttention.setState({ reviewPromptRequests: next })
  }
  const unsubscribe = feed.subscribeSession(sessionId, update)
  const release = feed.activate()
  update()
  return () => {
    unsubscribe()
    release()
    toast.dismiss(toastId)
    const next = new Map(useAttention.getState().reviewPromptRequests)
    if (next.delete(entry.id)) {
      useAttention.setState({ reviewPromptRequests: next })
    }
  }
}

export function watchReviewPermissions(): () => void {
  const watching = new Map<string, { key: string; stop: () => void }>()
  function reconcile(entries: readonly Entry[]) {
    const keys = new Map(
      entries
        .filter((entry) => entry.session && entry.assessment && !entry.assessment.result)
        .map((entry) => [entry.id, JSON.stringify([entry.assessment?.id, entry.session])])
    )
    for (const [id, watch] of watching) {
      if (keys.get(id) !== watch.key) {
        watching.delete(id)
        watch.stop()
      }
    }
    for (const entry of entries) {
      const key = keys.get(entry.id)
      if (key && !watching.has(entry.id)) {
        const stop = observeReview(entry)
        if (stop) {
          watching.set(entry.id, { key, stop })
        }
      }
    }
  }
  const unsubscribe = useAttention.subscribe((state, previous) => {
    if (state.data.entries !== previous.data.entries) {
      reconcile(state.data.entries)
    }
  })
  reconcile(useAttention.getState().data.entries)
  return () => {
    unsubscribe()
    for (const watch of watching.values()) {
      watch.stop()
    }
  }
}
