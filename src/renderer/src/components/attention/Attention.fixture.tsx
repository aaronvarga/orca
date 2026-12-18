import { Settings } from './Settings'
import { useAttention } from './state'
import { defineFixture } from '../../component-fixtures/component-fixture'
import {
  defaultPolicy,
  defaults,
  empty,
  lanes,
  type Snapshot
} from '../../../../shared/attention/model'
import { AttentionView } from './Attention'
const data: Snapshot = {
  ...empty,
  health: { '0': { last: Date.now() } },
  sources: ['Northwind', 'Fabrikam', 'Atlas'].map((label, i) => ({
    label,
    id: String(i),
    project: String(i),
    scope: 'team/api',
    account: 'demo',
    provider: i === 1 ? 'Azure DevOps' : 'GitHub',
    prs: true,
    approvals: true,
    enabled: true,
    pipeline: '',
    stage: '',
    result: 'failure'
  })),
  entries: lanes.map((lane, i) => ({
    lane,
    owner: 'demo',
    id: String(i),
    project: '0',
    ...(i >= 2 && i <= 6
      ? {
          review: {
            account: 'demo',
            identity: 'demo',
            outstanding: 0,
            state: i === 6 ? ('approved' as const) : ('feedback' as const),
            head: 'a',
            open: i === 2 ? 1 : 0,
            resolved: i === 3 ? 1 : 0,
            ci: 'SUCCESS',
            requested: false,
            draft: false,
            newCommits: i === 3 ? 2 : 0
          },
          head: i >= 3 ? 'b' : 'a'
        }
      : {}),
    sourceId: '0',
    session: i === 5 ? { workspace: 'demo', id: 'chat', head: 'b' } : undefined,
    assessment:
      i === 5
        ? {
            id: 'demo',
            started: Date.now() - 240000,
            completed: Date.now() - 60000,
            head: 'b',
            result: 'approve'
          }
        : undefined,
    followUp: i >= 3 && i <= 5 ? 'New commits' : undefined,
    provider: i % 3 === 1 ? 'Azure DevOps' : 'GitHub',
    url: 'https://example.org',
    title: [
      '#482 Add multi-project estimation support',
      'Production deployment',
      '#92 Refresh the design tokens',
      '#16 Report generation timeout',
      '#203 Fix title spacing',
      '#421 Improve filters',
      '#322 Add CSV export',
      '#82 Update email layout',
      '#73 Refresh checkout',
      '#301 Batch updates'
    ][i],
    repo: 'team/api',
    revision: 'a',
    updated: new Date().toISOString(),
    changed: i,
    reasons: [i === 1 ? 'Approval needed' : i === 7 ? 'Waiting' : 'Review requested']
  }))
}
export const board = defineFixture({
  width: 1280,
  render: () => (
    <div className="h-[800px]">
      <AttentionView data={data} project="0" label="Northwind" board />
    </div>
  )
})
export const panel = defineFixture({
  width: 320,
  render: () => (
    <div className="h-[560px]">
      <AttentionView data={data} project="0" label="Northwind" board={false} />
    </div>
  )
})

const reviewAction = defaults.find((action) => action.id === 'review')!
const settingsData: Snapshot = {
  ...data,
  recipes: [
    { project: '', action: { ...reviewAction, agent: 'claude', prompt: '/review' } },
    { project: '0', action: { ...reviewAction, agent: 'claude', prompt: '/project-pr-review' } }
  ]
}

function settingsControl<T extends HTMLElement>(selector: string, label: string) {
  const control = [...document.querySelectorAll<T>(selector)].find(
    (element) =>
      (element.getAttribute('aria-label') ??
        element.closest('label')?.textContent?.trim() ??
        element.textContent?.trim()) === label
  )
  if (!control) {
    throw new Error(`Missing settings fixture control: ${label}`)
  }
  return control
}

const settingsButton = (label: string) => settingsControl<HTMLButtonElement>('button', label)
const settled = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

export const settings = defineFixture({
  width: 816,
  setup() {
    window.api.attention = {
      accounts: async () => [{ id: 'demo', label: 'Demo account', provider: 'GitHub' }],
      snapshot: async () => settingsData,
      command: async () => {},
      subscribe: () => () => {},
      sound: () => () => {}
    }
    useAttention.setState({ data: settingsData })
  },
  render: () => (
    <div className="h-[1000px]">
      <Settings target={{ project: '0', label: 'Northwind' }} />
    </div>
  )
})

export const reviewSettings = defineFixture({
  ...settings,
  async interact() {
    useAttention.setState({
      data: { ...settingsData, policies: [{ project: '0', policy: defaultPolicy }] }
    })
    settingsButton('Review policy').click()
    await settled()
    settingsButton('Automatically review new PR requests').click()
    await settled()
    settingsButton('Notify me when ready to approve').click()
  }
})

export const reviewActionEditor = defineFixture({
  ...settings,
  interact() {
    settingsButton('Edit action').click()
  }
})

export const globalSettings = defineFixture({
  ...settings,
  interact() {
    settingsButton('Global').click()
  }
})

export const discardSettings = defineFixture({
  ...reviewSettings,
  async interact(frame) {
    await reviewSettings.interact?.(frame)
    await settled()
    settingsButton('Edit action').click()
  }
})

export const addSource = defineFixture({
  ...settings,
  interact() {
    settingsButton('Add source').click()
  }
})

export const override = defineFixture({
  ...settings,
  interact() {
    settingsButton('Override').click()
  }
})

const reviewRows = [
  {
    id: '68',
    lane: 'In progress',
    title: 'Give each background scan its own temporary folder',
    minutes: 4
  },
  {
    id: '61',
    lane: 'Waiting on author',
    title: 'Copy an onboarding email from the tenant row',
    minutes: 2880
  },
  {
    id: '60',
    lane: 'Approved',
    title: 'Show a readable page on every consent callback',
    minutes: 2880
  },
  {
    id: '49',
    lane: 'Approved',
    title: 'Run the SQL integration tests with the latest SDK',
    minutes: 8640
  },
  {
    id: '48',
    lane: 'Approved',
    title: 'Run Linux CI jobs on the shared build runner',
    minutes: 8640
  },
  { id: '41', lane: 'Done', title: 'Update the release checklist', minutes: 10080 },
  { id: '40', lane: 'Done', title: 'Refresh the installer copy', minutes: 10080 }
] as const

function ReviewPane() {
  const snapshot = useAttention((s) => s.data)
  return (
    <div className="h-[720px] bg-background">
      <AttentionView data={snapshot} project="0" label="Northwind" board={false} />
    </div>
  )
}

function reviewPane(open?: string) {
  return defineFixture({
    width: 432,
    setup() {
      const now = Date.now()
      useAttention.setState({
        collapsedCards: new Set(reviewRows.flatMap(({ id }) => (id === open ? [] : [id]))),
        data: {
          ...data,
          entries: reviewRows.map(({ id, lane, title, minutes }) => ({
            ...data.entries[0],
            id,
            lane,
            title: `#${id} ${title}`,
            updated: new Date(now - minutes * 60000).toISOString(),
            changed: now - minutes * 60000 + Number(id),
            author: id === '68' ? 'reviewer' : 'contributor',
            reasons: [id === '68' ? 'Review requested' : 'Feedback'],
            session: id === '68' ? { workspace: 'demo', id: 'review-session' } : undefined,
            review: {
              state: id === '68' ? 'requested' : id === '61' ? 'feedback' : 'approved',
              requested: id === '68',
              draft: false,
              open: id === '61' ? 5 : 0,
              resolved: 0,
              ci: id === '68' ? 'PENDING' : id === '61' ? 'FAILURE' : 'SUCCESS'
            }
          }))
        }
      })
      window.api.attention = {
        accounts: async () => [],
        snapshot: async () => useAttention.getState().data,
        command: async (command) => {
          if (command.type === 'move') {
            useAttention.setState(({ data: snapshot }) => ({
              data: {
                ...snapshot,
                entries: snapshot.entries.map((entry) =>
                  entry.id === command.id ? { ...entry, lane: command.lane } : entry
                )
              }
            }))
          }
        },
        subscribe: () => () => {},
        sound: () => () => {}
      }
    },
    render: () => <ReviewPane />
  })
}

function clickLane(frame: HTMLElement, name: string) {
  const header = [...frame.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')].find(
    (button) => button.textContent?.startsWith(name)
  )
  header?.click()
}

function openMenu(frame: ParentNode, label: string) {
  frame
    .querySelector(`button[aria-label="${label}"]`)
    ?.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })
    )
}

export const a2Default = defineFixture({
  ...reviewPane('68'),
  interact: (frame) => clickLane(frame, 'Approved')
})
export const a2Closed = defineFixture({
  ...reviewPane(),
  interact: (frame) => clickLane(frame, 'Approved')
})
export const a2StatusMenu = defineFixture({
  ...a2Default,
  interact: (frame) => {
    clickLane(frame, 'Approved')
    openMenu(frame, 'Change status in Orca only')
  }
})
export const a2ProjectMenu = defineFixture({
  ...a2Closed,
  interact: (frame) => {
    clickLane(frame, 'Approved')
    openMenu(frame, 'All projects')
  }
})
export const a2DoneOpen = defineFixture({
  ...reviewPane(),
  interact: (frame) => clickLane(frame, 'Done')
})
export const a2Feedback = defineFixture({
  ...reviewPane('61'),
  interact: (frame) => clickLane(frame, 'Approved')
})
export const a2Moved = defineFixture({
  ...a2Feedback,
  async interact(frame) {
    clickLane(frame, 'Approved')
    const row = [...frame.querySelectorAll('article')].find((item) =>
      item.textContent?.includes('#61')
    )
    if (!row) {
      throw new Error('The feedback row is missing')
    }
    openMenu(row, 'Change status in Orca only')
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const approved = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find(
      (item) => item.textContent?.trim() === 'Approved'
    )
    approved?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (!frame.textContent?.includes('Nothing here')) {
      throw new Error('Moving the last PR must leave its open lane visible and empty')
    }
  }
})
