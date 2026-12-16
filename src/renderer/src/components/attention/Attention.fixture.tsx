import { Settings } from './Settings'
import { useAttention } from './state'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { empty, lanes, type Snapshot } from '../../../../shared/attention/model'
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

export const settings = defineFixture({
  width: 720,
  setup() {
    window.api.attention = {
      accounts: async () => [{ id: 'demo', label: 'Demo account', provider: 'GitHub' }],
      snapshot: async () => data,
      command: async () => {},
      subscribe: () => () => {},
      sound: () => () => {}
    }
    useAttention.setState({ data })
  },
  render: () => (
    <div className="h-[720px]">
      <Settings target={{ project: '0', label: 'Northwind' }} />
    </div>
  )
})
export const addSource = defineFixture({
  ...settings,
  interact() {
    const add = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Add source')
    )
    add?.click()
  }
})

export const override = defineFixture({
  ...settings,
  interact() {
    const edit = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Override')
    )
    edit?.click()
  }
})
