import { createAttentionPolling } from './polling'
import { applyAssessment, handleItem } from './review-actions'
import { changeSources, restoreSources, sourceAccounts } from './sources'
import { app, ipcMain, powerMonitor, type IpcMainInvokeEvent } from 'electron'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Store } from '../persistence/loading-store/store'
import {
  empty,
  type Entry,
  needsAttention,
  type Command,
  type Fact,
  type Snapshot,
  type Source
} from '#shared/attention/model'
import { sendToAllFullWindows } from '../window/app-window-routing'
import { isFullTrustWindowSender } from '../window/app-window-registry'
import { commandSchema, savedSchema } from './commands'
import { reconcile, type Feed } from './reconcile'

import { notify, retire } from './alerts'

const file = () => join(app.getPath('userData'), 'attention-v1.json')
function guard(event: IpcMainInvokeEvent) {
  if (!isFullTrustWindowSender(event.sender) || event.senderFrame !== event.sender.mainFrame) {
    throw new Error('Desktop only')
  }
}
let started = false
export function registerAttention(
  store: Store,
  registerBackup: (access: {
    read: () => Promise<Snapshot>
    write: (
      preferences: Pick<Snapshot, 'sources' | 'recipes' | 'muted' | 'policies'>
    ) => Promise<void>
  }) => void
) {
  if (started) {
    return
  }
  started = true
  let data: Snapshot = structuredClone(empty)
  let feeds: Feed[] = []
  const claims = new Map<string, number>()
  let writing = Promise.resolve()
  function publish() {
    sendToAllFullWindows('attention:updated', data)
  }
  function save() {
    const json = JSON.stringify({ data: { ...data, busy: false }, feeds })
    writing = writing
      .catch(() => {})
      .then(async () => {
        const tmp = `${file()}.tmp`
        await writeFile(tmp, json, { mode: 0o600 })
        await rename(tmp, file())
      })
    publish()
    return writing
  }
  function alertEntry(e: Entry) {
    void notify(e, () => data, store.getSettings().notifications).catch(() =>
      console.warn('Attention alert unavailable')
    )
  }
  function update(fresh = new Set<string>()) {
    const { entries, alerts } = reconcile(data.entries, feeds, fresh, Date.now())
    const current = new Map(entries.map((e) => [e.id, e]))
    for (const e of data.entries) {
      if (
        needsAttention(e.lane) &&
        (current.get(e.id)?.lane !== e.lane || current.get(e.id)?.revision !== e.revision)
      ) {
        retire(e)
      }
    }
    data.entries = entries
    for (const entry of entries) {
      if (applyAssessment(entry, data, Date.now())) {
        alerts.push(entry)
      }
    }
    for (const e of alerts) {
      alertEntry(e)
    }
  }
  function disconnect(s: Source) {
    const owner = JSON.stringify([s.provider, s.account, s.project])
    feeds = feeds.filter(
      (f) =>
        f.source.provider !== s.provider ||
        f.source.account !== s.account ||
        f.source.project !== s.project
    )
    data.entries = data.entries.filter((e) => {
      if (e.owner !== owner) {
        return true
      }
      retire(e)
      return false
    })
  }
  let repeat = false
  const polling = createAttentionPolling(
    () => data,
    () => refresh(true)
  )
  async function refresh(dueOnly = false) {
    if (data.busy) {
      repeat = true
      return
    }
    if (!data.sources.some((s) => s.enabled)) {
      polling.arm()
      return
    }
    data.busy = true
    polling.arm()
    publish()
    const fresh = new Set<string>()
    const requests = new Map<string, Promise<Fact[]>>()
    try {
      for (const s of data.sources) {
        if (!s.enabled) {
          continue
        }
        if (dueOnly && !polling.due(s)) {
          continue
        }
        polling.started(s)
        const errors: string[] = []
        for (const kind of ['prs', 'approvals', 'pipeline'] as const) {
          if (!s[kind] || !data.sources.includes(s)) {
            continue
          }
          const prev = feeds.find((f) => f.source.id === s.id && f.kind === kind)
          const now = Date.now()
          try {
            const fetcher =
              s.provider === 'GitHub'
                ? (await import('./github')).github
                : (await import('./azure')).azure
            const key = JSON.stringify([
              s.provider,
              s.account,
              s.scope,
              kind,
              kind === 'pipeline' ? s.id : null
            ])
            let request = requests.get(key)
            if (!request) {
              request = fetcher(
                s,
                kind,
                prev?.since ?? now,
                AbortSignal.timeout(60000),
                prev?.facts
              )
              requests.set(key, request)
            }
            let facts = await request
            if (!data.sources.includes(s)) {
              continue
            }
            if (kind === 'pipeline') {
              const events = new Map(prev?.facts.map((f) => [f.revision, f]))
              for (const f of facts) {
                if (Date.parse(f.updated) >= (prev?.baseline ?? now)) {
                  events.set(f.revision, f)
                }
              }
              facts = [...events.values()].filter(
                (f) => Date.parse(f.updated) > now - 30 * 86400000
              )
            }
            feeds = feeds.filter((f) => f !== prev)
            feeds.push({ source: s, kind, facts, baseline: prev?.baseline ?? now, since: now })
            if (prev) {
              fresh.add(s.id + kind)
            }
          } catch (error) {
            if (!data.sources.includes(s)) {
              continue
            }
            const message = error instanceof Error ? error.message : ''
            if (
              message === 'Azure DevOps connection unavailable' ||
              message === 'GitHub HTTP 401' ||
              message === 'GitHub account changed' ||
              (error instanceof Error &&
                'code' in error &&
                error.code === 'gh_bound_account_unavailable')
            ) {
              disconnect(s)
              errors.push('Account disconnected')
              break
            }
            errors.push(
              `${kind}: ${
                /^GitHub HTTP \d+$/.test(message)
                  ? message
                  : 'Check account, permissions and source'
              }`
            )
          }
        }
        if (data.sources.includes(s)) {
          polling.finished(s, errors.length > 0)
          data.health[s.id] = errors.length
            ? { last: data.health[s.id]?.last, error: errors.join(' · ') }
            : { last: Date.now() }
        }
      }
      update(fresh)
    } finally {
      data.busy = false
      try {
        await save()
      } finally {
        if (repeat) {
          repeat = false
          schedule()
        } else {
          polling.arm()
        }
      }
    }
  }
  function schedule() {
    void refresh().catch(() => console.warn('Attention refresh failed'))
  }
  const ready = readFile(file(), 'utf8').then(
    (raw) => {
      const restored = savedSchema.parse(JSON.parse(raw))
      data = restored.data
      feeds = restored.feeds
    },
    (e: NodeJS.ErrnoException) => {
      if (e.code !== 'ENOENT') {
        throw e
      }
    }
  )
  void ready
    .then(() => {
      schedule()
      powerMonitor.on('resume', schedule)
    })
    .catch(() => console.warn('Cannot restore Attention settings'))
  registerBackup({
    read: () => ready.then(() => data),
    write: async (preferences) => {
      feeds = restoreSources(data, feeds, preferences, claims)
      update()
      await save()
      schedule()
    }
  })
  ipcMain.handle('attention:snapshot', async (event) => {
    guard(event)
    await ready
    return data
  })
  ipcMain.handle('attention:accounts', async (event) => {
    guard(event)
    return sourceAccounts()
  })
  ipcMain.handle('attention:command', async (event, input: unknown) => {
    guard(event)
    await ready
    const cmd: Command = commandSchema.parse(input)
    if (cmd.type === 'refresh') {
      schedule()
      return
    }
    if (cmd.type === 'policy') {
      data.policies = (data.policies ?? []).filter((p) => p.project !== cmd.project)
      if (cmd.policy) {
        data.policies.push({ project: cmd.project, policy: cmd.policy })
      }
      update()
      polling.arm()
    } else if (cmd.type === 'save' || cmd.type === 'remove') {
      feeds = changeSources(data, feeds, cmd)
      schedule()
    } else if (cmd.type === 'action') {
      data.recipes = data.recipes.filter(
        (r) => r.project !== cmd.project || r.action.id !== cmd.action.id
      )
      if (!cmd.reset) {
        data.recipes.push({ project: cmd.project, action: cmd.action })
      }
    } else if (cmd.type === 'mute') {
      data.muted = data.muted.filter((p) => p !== cmd.provider)
      if (cmd.muted) {
        data.muted.push(cmd.provider)
      }
    } else {
      await handleItem(data, cmd, claims, alertEntry, schedule)
      if (cmd.type === 'claim') {
        return
      }
    }
    await save()
  })
}
