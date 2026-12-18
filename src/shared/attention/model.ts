import type { ReviewPermissionMode } from './review-permissions'
import type { TuiAgent } from '../agent-launch/catalog/tui-agent'
export const lanes = [
  'Needs attention',
  'In progress',
  'Waiting on author',
  'Ready for re-review',
  'Re-reviewing',
  'Ready to approve',
  'Approved',
  'Waiting',
  'Snoozed',
  'Done'
] as const
export const manualLanes = lanes.filter((l) => l !== 'Re-reviewing' && l !== 'Ready to approve')
export const reasons = [
  'Review requested',
  'Checks failing',
  'Feedback',
  'Ready to merge',
  'Waiting',
  'Approval needed',
  'Pipeline'
] as const
export type Reason = (typeof reasons)[number]
export type Provider = 'GitHub' | 'Azure DevOps'
export type Source = {
  id: string
  project: string
  label: string
  provider: Provider
  account: string
  scope: string
  prs: boolean
  approvals: boolean
  pipeline: string
  stage: string
  result: 'failure' | 'success' | 'any'
  enabled: boolean
}
export const operations = ['Start session', 'Open in provider', ...manualLanes] as const
export type Recipe = {
  operation?: (typeof operations)[number]
  permissionMode?: ReviewPermissionMode
  id: string
  label: string
  reason: Reason | 'All'
  agent: TuiAgent
  prompt: string
  disabled: boolean
}
export const defaults: Recipe[] = [
  {
    id: 'review',
    label: 'Review',
    reason: 'Review requested',
    agent: 'codex',
    disabled: false,
    prompt:
      'Review the linked PR diff at the specified revision. Report findings with file and line references. Do not change files, switch branches, post comments, approve or merge.'
  },
  {
    id: 'diagnose',
    label: 'Diagnose CI',
    reason: 'Checks failing',
    agent: 'codex',
    disabled: false,
    prompt:
      'Inspect the failing checks and explain the root cause and possible fixes. Do not modify the checkout or post externally.'
  }
]
export function needsAttention(lane: Entry['lane']) {
  return lane === 'Ready to approve' || lane === 'Needs attention' || lane === 'Ready for re-review'
}
export type ReviewPolicy = {
  poll: number
  delay: number
  automatic: boolean
  autoInitial?: boolean
  waitForCi: boolean
  notify: boolean
  resolved: boolean
}
export const defaultPolicy: ReviewPolicy = {
  poll: 2,
  delay: 5,
  automatic: true,
  waitForCi: true,
  notify: true,
  resolved: true
}
export function policyFor(data: Snapshot, project: string) {
  return (
    data.policies?.find((p) => p.project === project)?.policy ??
    data.policies?.find((p) => !p.project)?.policy ??
    defaultPolicy
  )
}
export const reviewResults = ['approve', 'approve-with-comments', 'issues', 'failed'] as const
export type Assessment = {
  id: string
  head: string
  started: number
  initial?: boolean
  completed?: number
  result?: (typeof reviewResults)[number]
}
export type Review = {
  account?: string
  identity?: string
  outstanding?: number
  conflict?: boolean
  state: 'requested' | 'feedback' | 'approved' | 'invalidated'
  requested: boolean
  submitted?: string
  head?: string
  reply?: string
  open: number
  resolved: number
  draft: boolean
  ci?: string
  feedbackId?: number
  newCommits?: number
}
export type Fact = {
  review?: Review
  url: string
  title: string
  repo: string
  reasons: Reason[]
  revision: string
  author?: string
  requestedAccount?: string
  approved?: boolean
  head?: string
  base?: string
  updated: string
}
export type Entry = Fact & {
  sourceId?: string
  assessment?: Assessment
  initialReviewAttempted?: boolean
  id: string
  project: string
  provider: Provider
  owner: string
  lane: (typeof lanes)[number]
  until?: number
  changed: number
  resolved?: boolean
  dismissed?: boolean
  followUp?:
    | 'New commits'
    | 'Author replied'
    | 'Feedback resolved'
    | 'Approval invalidated'
    | 'Review requested again'
  session?: { host?: string; workspace: string; id: string; head?: string; agent?: TuiAgent }
}
export type Snapshot = {
  policies?: { project: string; policy: ReviewPolicy }[]
  sources: Source[]
  recipes: { project: string; action: Recipe }[]
  muted: Provider[]
  entries: Entry[]
  health: Record<string, { error?: string; last?: number }>
  busy: boolean
}
export const empty: Snapshot = {
  sources: [],
  recipes: [],
  entries: [],
  muted: [],
  health: {},
  busy: false
}
export function actions(data: Snapshot, project: string) {
  const map = new Map(defaults.map((a) => [a.id, a]))
  for (const scope of new Set(['', project])) {
    for (const row of data.recipes) {
      if (row.project === scope) {
        map.set(row.action.id, row.action)
      }
    }
  }
  return [...map.values()]
}
export type Command =
  | { type: 'policy'; project: string; policy?: ReviewPolicy }
  | { type: 'approve'; id: string; revision: string; run: string }
  | {
      type: 'assess'
      id: string
      revision: string
      run: string
      automatic: boolean
      initial?: boolean
    }
  | {
      type: 'assessed'
      id: string
      revision: string
      run: string
      result: NonNullable<Assessment['result']>
    }
  | { type: 'save'; source: Source }
  | { type: 'remove'; id: string }
  | { type: 'action'; project: string; action: Recipe; reset: boolean }
  | { type: 'mute'; provider: Provider; muted: boolean }
  | { type: 'move'; id: string; lane: Entry['lane']; until?: number; dismiss?: boolean }
  | { type: 'claim'; id: string; revision: string }
  | {
      type: 'finish'
      run?: string
      id: string
      revision: string
      session?: Entry['session']
      delivered: boolean
    }
  | { type: 'refresh' }
export type AttentionApi = {
  snapshot: () => Promise<Snapshot>
  accounts: () => Promise<{ provider: Provider; id: string; label: string }[]>
  command: (cmd: Command) => Promise<void>
  sound: (fn: (id: string, volume: number) => void) => () => void
  subscribe: (fn: (data: Snapshot, open?: string) => void) => () => void
}
