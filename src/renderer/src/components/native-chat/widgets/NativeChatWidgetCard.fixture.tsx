import { useState } from 'react'
import { CommandCenterChatChrome } from '../composer/command-center-chat-chrome'
import { NativeChatViewTabContext } from '../pane/ownership/native-chat-view-memory'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NativeChatWidgetCard } from './NativeChatWidgetCard'
import { NativeChatWidgetDock } from './NativeChatWidgetDock'
import type { NativeChatWidget } from '../../../../../shared/native-chat/native-chat-widgets'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'

const goal: NativeChatWidget = {
  kind: 'goal',
  id: 'goal',
  summary: 'Dev 100% verified and prod deploy planned',
  status: 'needs-you',
  detail: 'Keep going until dev is 100% done and verified, and the prod deploy is planned.',
  progress: { total: 7, done: 5, running: 1 },
  question: {
    title: 'Sandbox timeout: one review failed to start before the threshold',
    options: [
      'Investigate and fix before proceeding',
      'Record limitation and continue',
      'Pause for review'
    ]
  }
}
const task: NativeChatWidget = {
  kind: 'task',
  id: 'v6',
  title: 'Load test V6',
  summary: '48 / 50 posted · 2 failed',
  status: 'failed',
  detail: 'Azure sandbox quota exhausted. Two reviews did not post.',
  progress: { total: 50, done: 48, failed: 2 },
  output: 'Command failed: quota exhausted.'
}
const verification: NativeChatWidget = {
  kind: 'verification',
  id: 'verification',
  title: 'Dev verification',
  summary: '5 of 7 verified · 1 failed',
  status: 'failed',
  rows: [
    'Queue matches SQL demand',
    'Wait, busy and rerun behavior',
    'Graceful worker drain',
    'Customer cost visibility',
    'Scale to zero / cold start',
    '50-PR load test',
    'Actual billed sandbox cost'
  ].map((title, index) => ({
    id: `V${index + 1}`,
    title,
    status: index < 5 ? 'done' : index === 5 ? 'failed' : 'waiting',
    ...(index === 5
      ? {
          detail:
            '48/50 succeeded. Two sandboxes failed on quota; a concurrent deploy reset temporary limits.',
          evidence: 'Load-test run 3 · Dec 19 9:24'
        }
      : {})
  }))
}
const agents: NativeChatWidget = {
  kind: 'agents',
  id: 'agents',
  summary: '1 coordinator · 4 subagents · 1 background task',
  status: 'running',
  rows: [
    'Goal coordinator',
    'WP1 + WP3 · waits and drain',
    'WP2 + WP5 · scale to zero',
    'WP4 · sandbox cost tracking',
    'Review capacity and cost batch',
    'V6 load test rerun'
  ].map((title, index) => ({
    id: `agent-${index}`,
    title,
    status: index === 0 || index === 5 ? 'running' : 'done',
    meta:
      index === 0
        ? 'Current chat · Claude Opus'
        : index === 5
          ? 'Background command'
          : index === 4
            ? 'Independent reviewer · Codex'
            : 'Subagent · Claude'
  }))
}
const wait: NativeChatWidget = {
  kind: 'wait',
  id: 'wait',
  title: 'Billing reconciliation',
  summary: "Can't read Azure billing data",
  status: 'failed',
  detail: 'Last check Dec 19 06:00 UTC: authorization failed for the Cost Management API.'
}
const review: NativeChatWidget = {
  kind: 'review',
  id: 'review',
  summary: '6 findings · 5 resolved · 1 disputed',
  status: 'needs-you',
  rows: [
    'Sandbox cleanup path',
    'Demand queue counting',
    'Partial Azure cost',
    'Shutdown timeout',
    'ADO status ordering',
    'Status query'
  ].map((title, index) => ({
    id: `finding-${index}`,
    title,
    status: index === 0 ? 'needs-you' : 'done'
  }))
}
const findings: NativeChatWidget = {
  kind: 'project-findings',
  id: 'findings',
  summary: '2 actionable',
  status: 'needs-you',
  rows: [
    {
      id: 'cost',
      title: 'Warm session pool cost needs reconciliation',
      status: 'needs-you',
      severity: 'high',
      meta: 'Infrastructure · internal-app-infra-audit · Dec 17'
    },
    {
      id: 'visibility',
      title: 'Sandbox cost visibility',
      status: 'done',
      triage: 'verified',
      severity: 'medium',
      meta: 'Cost · Cost investigation · Dec 18'
    },
    { id: 'scale', title: 'Scale worker based on demand', status: 'waiting', severity: 'medium' },
    { id: 'names', title: 'Sandbox naming', status: 'done', triage: 'resolved', severity: 'low' }
  ]
}

function example(widget: NativeChatWidget, width = 720, expand = false) {
  return defineFixture({
    width,
    render: () => (
      <div className="native-chat-appearance bg-background p-3">
        <NativeChatWidgetCard widget={widget} onDraft={() => true} />
      </div>
    ),
    ...(expand
      ? {
          interact: (frame: HTMLElement) =>
            frame.querySelector<HTMLButtonElement>('[aria-expanded="false"]')?.click()
        }
      : {})
  })
}
export const goalNeedsInput = example(goal)
export const verificationFailure = example(verification)
export const backgroundFailure = example(task)
export const backgroundNarrow = example(task, 320)
export const agentActivity = example(agents, 720, true)
export const blockedWait = example(wait)
export const disputedReview = example(review)
export const projectFindings = example(findings)
export const persistentActivity = defineFixture({
  width: 720,
  render: () => {
    const messages: NativeChatMessage[] = [goal, task, verification, agents, wait, review].map(
      (widget, index) => ({
        id: String(index),
        role: 'assistant',
        timestamp: null,
        source: 'transcript',
        blocks: [{ type: 'text', text: `\`\`\`orca-widget\n${JSON.stringify(widget)}\n\`\`\`` }]
      })
    )
    return (
      <div className="native-chat-appearance bg-background p-3">
        <NativeChatWidgetDock messages={messages} sessionId="fixture" />
      </div>
    )
  }
})

const commandCenterChrome = { statusSlot: null, setStatusSlot: () => {}, detailsOpen: false }

export const commandCenterActivity = defineFixture({
  width: 420,
  render: () => (
    <CommandCenterChatChrome.Provider value={commandCenterChrome}>
      <div data-command-center-tile="">{persistentActivity.render()}</div>
    </CommandCenterChatChrome.Provider>
  ),
  interact: async (frame) => {
    const header = frame.querySelector<HTMLButtonElement>(
      '[data-native-chat-widget-dock] [data-native-chat-widget-header]'
    )
    if (!header) {
      throw new Error('Session activity must remain inline in the Command Center')
    }
    header.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (header.getAttribute('aria-expanded') !== 'true') {
      throw new Error('Session activity must expand inline')
    }
  }
})

const activityTab = { tabId: 'activity-tab', worktreeId: 'activity-workspace' }

function ActivityRemountFixture() {
  const [mounted, setMounted] = useState(true)
  return (
    <NativeChatViewTabContext value={activityTab}>
      <button type="button" onClick={() => setMounted((current) => !current)}>
        Switch project
      </button>
      {mounted ? persistentActivity.render() : null}
    </NativeChatViewTabContext>
  )
}

export const rememberedActivity = defineFixture({
  width: 720,
  store: {
    unifiedTabsByWorktree: {
      [activityTab.worktreeId]: [
        {
          id: activityTab.tabId,
          entityId: 'fixture',
          groupId: 'fixture-group',
          worktreeId: activityTab.worktreeId,
          contentType: 'agent-session',
          label: 'Fixture',
          customLabel: null,
          color: null,
          sortOrder: 0,
          createdAt: 1
        }
      ]
    }
  },
  render: () => <ActivityRemountFixture />,
  interact: async (frame) => {
    const toggle = () =>
      frame.querySelector<HTMLButtonElement>(
        '[data-native-chat-widget="session-activity:fixture"] > div > button'
      )!
    const settle = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
    const switchProject = frame.querySelector<HTMLButtonElement>('button')!
    toggle().click()
    await settle()
    switchProject.click()
    await settle()
    switchProject.click()
    await settle()
    if (toggle().getAttribute('aria-expanded') !== 'true') {
      throw new Error('Expanded activity was not retained after switching projects')
    }
    toggle().click()
    await settle()
    switchProject.click()
    await settle()
    switchProject.click()
    await settle()
    if (toggle().getAttribute('aria-expanded') !== 'false') {
      throw new Error('Collapsed activity was not retained after switching projects')
    }
  }
})

export const auditFindings = example({
  kind: 'audit-findings',
  id: 'audit',
  summary: 'One finding requires investigation',
  status: 'needs-you',
  rows: [
    {
      id: 'audit-1',
      title: 'Missing configuration',
      status: 'needs-you',
      evidence: 'Fixture audit result'
    }
  ]
})
export const handoff = example(
  {
    kind: 'handoff',
    id: 'handoff',
    summary: 'Previous context available',
    status: 'done',
    detail: 'The continuing session received the handoff.'
  },
  720,
  true
)
export const decisions = example(
  {
    kind: 'decisions',
    id: 'decisions',
    summary: 'Two decisions recorded',
    status: 'done',
    rows: [
      {
        id: 'd1',
        title: 'Use staged deployment',
        status: 'done',
        detail: 'Approved after review',
        evidence: 'Fixture decision source'
      },
      {
        id: 'd2',
        title: 'Replaced deployment timing',
        status: 'done',
        detail: 'Superseded by the staged deployment decision.'
      }
    ]
  },
  720,
  true
)
export const readyReview = example({
  kind: 'ready-review',
  id: 'review-ready',
  summary: 'Review the updated layout',
  status: 'needs-you',
  detail: 'The agent is waiting for feedback.'
})
export const projectAudits = example(
  {
    kind: 'project-audits',
    id: 'project-audit',
    summary: 'Audit running',
    status: 'running',
    rows: [{ id: 'a1', title: 'Review project configuration', status: 'running' }]
  },
  720,
  true
)
export const sparseTask = example(
  { kind: 'task', id: 'sparse', summary: 'Waiting for CI', status: 'running' },
  320,
  true
)
