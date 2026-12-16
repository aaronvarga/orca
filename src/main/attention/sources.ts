import { azureDevOpsConnections } from '../azure-devops/connection-store'
import { listGhAccountBindingInventory } from '../github/accounts/gh-account-binding-inventory'
import type { Command, Source, Snapshot } from '../../shared/attention/model'
import type { Feed } from './reconcile'
import { retire } from './alerts'
function scope(s: Source) {
  return JSON.stringify([
    s.project,
    s.provider,
    s.account,
    s.scope.toLowerCase(),
    s.prs,
    s.approvals,
    s.pipeline,
    s.stage,
    s.result
  ])
}
export function changeSources(
  data: Snapshot,
  feeds: Feed[],
  cmd: Extract<Command, { type: 'save' | 'remove' }>
) {
  const source = cmd.type === 'save' ? cmd.source : null
  const id = cmd.type === 'remove' ? cmd.id : cmd.source.id
  if (source && data.sources.some((s) => s.id !== id && scope(s) === scope(source))) {
    throw new Error('Source already configured')
  }
  const old = data.sources.find((s) => s.id === id)
  data.sources = data.sources.filter((s) => s.id !== id)
  if (source) {
    data.sources.push(source)
  }
  if (!source || !old || scope(source) !== scope(old) || !source.enabled) {
    const removed = feeds.filter((f) => f.source.id === id)
    feeds = feeds.filter((f) => f.source.id !== id)
    delete data.health[id]
    if (old) {
      const urls = new Set(removed.flatMap((f) => f.facts.map((fact) => fact.url)))
      data.entries = data.entries.filter((e) => {
        if (e.owner !== JSON.stringify([old.provider, old.account, old.project])) {
          return true
        }
        if (
          data.sources.some(
            (s) =>
              s.project === old.project &&
              s.account === old.account &&
              s.provider === old.provider &&
              s.enabled
          ) &&
          !urls.has(e.url)
        ) {
          return true
        }
        if (
          feeds.some(
            (f) =>
              f.source.project === old.project &&
              f.source.account === old.account &&
              f.facts.some((x) => x.url === e.url)
          )
        ) {
          return true
        }
        retire(e)
        return false
      })
    }
  }
  return feeds
}

export function restoreSources(
  data: Snapshot,
  feeds: Feed[],
  prefs: Pick<Snapshot, 'sources' | 'recipes' | 'muted' | 'policies'>,
  claims: Map<string, number>
) {
  if (
    data.busy ||
    [...claims.values()].some((expiry) => expiry > Date.now()) ||
    data.entries.some((e) => e.lane === 'Re-reviewing')
  ) {
    throw new Error('Attention is busy')
  }
  const next = { ...data, health: { ...data.health } }
  for (const source of data.sources) {
    if (!prefs.sources.some((s) => s.id === source.id && scope(s) === scope(source))) {
      feeds = changeSources(next, feeds, { type: 'remove', id: source.id })
    }
  }
  for (const source of prefs.sources) {
    feeds = changeSources(next, feeds, { type: 'save', source })
  }
  Object.assign(data, next, prefs)
  return feeds
}

export async function sourceAccounts() {
  const [gh, ado] = await Promise.all([
    listGhAccountBindingInventory({}, { requiredHost: 'github.com' }).catch(() => null),
    azureDevOpsConnections().catch(() => [])
  ])
  return [
    ...(gh?.accounts ?? []).map((a) => ({ provider: 'GitHub', id: a.user, label: a.user })),
    ...ado.map((a) => ({
      provider: 'Azure DevOps',
      id: a.id,
      label: `${a.label} · ${a.viewer.displayName}`
    }))
  ]
}
