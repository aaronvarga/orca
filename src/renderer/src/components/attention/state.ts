import { useAppStoreFields } from '@/store/use-app-store-keys'
import { isWebClientLocation } from '@/app-shell/platform/web-client-location'
import { getProjectHostSetupProjectionFromState } from '@/store/projects/project-host-setup-selector'
import { translate } from '@/i18n/i18n'
import { create } from 'zustand'
import { toast } from 'sonner'
import { useAppStore } from '@/store/index'
import { useShallow } from '@/store/shallow'
import { canApprove } from '../../../../shared/attention/readiness'
import type { AppState } from '@/store/types'
import {
  selectFolderWorkspaces,
  selectWorktreesByRepo
} from '@/store/workspaces/catalog/workspace-record-fields'
import {
  getIndexedAllWorktrees,
  getIndexedWorktreeMap
} from '@/store/slices/worktrees/listing/worktree-catalog-index'
import { getKnownSidebarWorktreeById } from '../sidebar/worktree-list/navigation/folder-reveal'
import { getActiveSidebarWorkspaceId } from '../../../../shared/workspace/identity/workspace-scope'
import { getFolderWorkspaceWorktree } from '../../../../shared/folder-workspaces/folder-workspace-worktree'
import { projectMatchesRepo } from '../../../../shared/project/project-repo-match'
import type { Worktree } from '../../../../shared/worktree/types'
import {
  needsAttention,
  empty,
  type Snapshot,
  type Entry,
  type Command
} from '../../../../shared/attention/model'
export type Target = { project: string; label: string }
export const useAttention = create<{
  data: Snapshot
  starting: string[]
  board: boolean
  boardProjectFilter?: string
  collapsedCards: ReadonlySet<string>
  seenPrActivity: ReadonlyMap<string, string>
  reviewPromptRequests: ReadonlyMap<string, 'permission' | 'question'>
  focus?: string
  settings?: Target
}>(() => ({
  data: empty,
  board: false,
  starting: [],
  collapsedCards: new Set(),
  seenPrActivity: new Map(),
  reviewPromptRequests: new Map()
}))

function isPrNotification(entry: Entry): boolean {
  return (
    needsAttention(entry.lane) &&
    (Boolean(entry.review) || entry.reasons.includes('Review requested'))
  )
}

const prNotificationVersion = (entry: Entry) =>
  JSON.stringify([entry.revision, entry.lane, entry.changed])

export function usePrReviewActivity() {
  return useAttention(
    useShallow(({ data, seenPrActivity, reviewPromptRequests }) => {
      const activity = { blocked: 0, running: 0, ready: 0, unread: 0 }
      for (const entry of data.entries) {
        if (entry.dismissed || entry.resolved) {
          continue
        }
        if (reviewPromptRequests.has(entry.id) || entry.assessment?.result === 'failed') {
          activity.blocked++
        } else if (
          entry.assessment &&
          !entry.assessment.result &&
          (entry.lane === 'Re-reviewing' ||
            (entry.lane === 'In progress' && entry.assessment.initial))
        ) {
          activity.running++
        } else if (canApprove(entry, data)) {
          activity.ready++
        } else if (
          isPrNotification(entry) &&
          seenPrActivity.get(entry.id) !== prNotificationVersion(entry)
        ) {
          activity.unread++
        }
      }
      return activity
    })
  )
}

export function markPrActivitySeen(project?: string): void {
  useAttention.setState((state) => {
    const seenPrActivity = new Map(state.seenPrActivity)
    for (const entry of state.data.entries) {
      if ((project === undefined || entry.project === project) && isPrNotification(entry)) {
        seenPrActivity.set(entry.id, prNotificationVersion(entry))
      }
    }
    return { seenPrActivity }
  })
}
export function toggleAttentionCard(id: string): void {
  useAttention.setState((state) => {
    const collapsedCards = new Set(state.collapsedCards)
    if (!collapsedCards.delete(id)) {
      collapsedCards.add(id)
    }
    return { collapsedCards }
  })
}
export function desktopAttention() {
  return typeof window !== 'undefined' &&
    !isWebClientLocation() &&
    typeof window.api?.attention?.snapshot === 'function'
    ? window.api.attention
    : undefined
}
export function showBoard(focus?: string, boardProjectFilter?: string) {
  useAttention.setState({ board: true, focus, boardProjectFilter })
}
export function configure(settings?: Target) {
  useAttention.setState({ settings })
}
export function failed(e: unknown) {
  toast.error(
    e instanceof Error
      ? e.message
      : translate('providerActivity.attentionUnavailable', 'Attention unavailable')
  )
}
export function send(cmd: Command) {
  return window.api.attention!.command(cmd)
}
export function change(cmd: Command) {
  void send(cmd).catch(failed)
}
type AttentionCatalogState = Pick<
  AppState,
  | 'repos'
  | 'projects'
  | 'projectHostSetups'
  | 'activeRepoId'
  | 'activeWorkspaceKey'
  | 'activeWorktreeId'
  | 'activeWorkspaceExecutionHostId'
  | 'worktreesByRepo'
  | 'folderWorkspaces'
>
export const attentionCatalogKeys = [
  'repos',
  'projects',
  'projectHostSetups',
  'activeRepoId',
  'activeWorkspaceKey',
  'activeWorktreeId',
  'activeWorkspaceExecutionHostId',
  'worktreesByRepo',
  'folderWorkspaces'
] as const
export function workspaceProject(s: AttentionCatalogState, w: Worktree) {
  const catalog = getProjectHostSetupProjectionFromState(s)
  return (
    w.projectId ??
    catalog.setups.find((x) => x.repoId === w.repoId && x.hostId === w.hostId)?.projectId ??
    catalog.projects.find((p) => projectMatchesRepo(p, w.repoId))?.id ??
    w.repoId
  )
}
export function current(s: AttentionCatalogState) {
  const id = getActiveSidebarWorkspaceId(s.activeWorkspaceKey, s.activeWorktreeId)
  const byRepo = selectWorktreesByRepo(s)
  return id
    ? getKnownSidebarWorktreeById(
        id,
        getIndexedWorktreeMap(byRepo),
        selectFolderWorkspaces(s) ?? [],
        getIndexedAllWorktrees(byRepo),
        s.activeWorkspaceExecutionHostId
      )
    : null
}
export function currentProject(s: AttentionCatalogState) {
  const w = current(s)
  return w ? workspaceProject(s, w) : (s.activeRepoId ?? '')
}
export function workspaces(project: string) {
  const s = useAppStore.getState()
  return [
    ...getIndexedAllWorktrees(selectWorktreesByRepo(s)),
    ...(selectFolderWorkspaces(s) ?? []).map((f) => getFolderWorkspaceWorktree(f))
  ].filter((w) => !w.isArchived && workspaceProject(s, w) === project)
}
export function useCount() {
  const project = useAppStoreFields(attentionCatalogKeys, currentProject)
  return useAttention(
    (s) => s.data.entries.filter((e) => e.project === project && needsAttention(e.lane)).length
  )
}
