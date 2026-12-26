import { isDeepStrictEqual as same } from 'node:util'
import { mkdir, writeFile, rename, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { Section } from '../../shared/settings/backup'
import type { GlobalSettings } from '../../shared/settings/global-settings-types'
import type { Store } from '../persistence/loading-store/store'
import type { AttentionAccess, Backup } from './snapshot'

export async function atomic(path: string, content: string | Buffer) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const tmp = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(tmp, content, { flag: 'wx', mode: 0o600 })
    await rename(tmp, path)
  } finally {
    await rm(tmp, { force: true })
  }
}
export function plan(before: Backup, after: Backup) {
  const changes: Partial<Record<Section, string[]>> = {}
  const skipped = [...after.skipped]
  const ids = new Map<string, string>()
  const repos = after.projects.repos.flatMap(
    ({ id, executionHostId, connectionId, path, ...patch }) => {
      const current = before.projects.repos.find(
        (r) =>
          r.path === path &&
          (r.executionHostId ?? 'local') === (executionHostId ?? 'local') &&
          (r.connectionId ?? null) === (connectionId ?? null)
      )
      if (!current) {
        skipped.push(path)
        return []
      }
      ids.set(id, current.id)
      if (same(current, { ...current, ...patch })) {
        return []
      }
      return [{ current, patch }]
    }
  )
  const projects = after.projects.projects.flatMap(({ id, ...patch }) => {
    const matches = new Set(
      after.projects.setups
        .filter((s) => s.projectId === id)
        .flatMap((s) =>
          before.projects.setups
            .filter((t) => t.path === s.path && t.hostId === s.hostId)
            .map((t) => t.projectId)
        )
    )
    const current =
      before.projects.projects.find((p) => p.id === id) ??
      before.projects.projects.find((p) => matches.size === 1 && matches.has(p.id))
    if (!current) {
      skipped.push(patch.displayName)
      return []
    }
    ids.set(id, current.id)
    if (same(current, { ...current, ...patch })) {
      return []
    }
    return [{ current, patch }]
  })
  for (const part of [
    'appearance',
    'preferences',
    'agents',
    'notifications',
    'shortcuts'
  ] as const) {
    const original = new Map(Object.entries(before[part]))
    const changed = Object.entries(after[part])
      .filter(([key, v]) => !same(original.get(key), v))
      .map(([key, value]) => {
        const label = key
          .replace(/([a-z])([A-Z])/g, '$1 $2')
          .replace(/^./, (letter) => letter.toUpperCase())
        const old = original.get(key)
        return (typeof value === 'number' ||
          typeof value === 'boolean' ||
          typeof value === 'string') &&
          old != null &&
          String(value).length < 50 &&
          String(old).length < 50
          ? [label, old, '→', value].join(' ')
          : label
      })
    if (changed.length) {
      changes[part] = changed
    }
  }
  const labels = [...repos, ...projects].map((r) => r.patch.displayName)
  if (labels.length) {
    changes.projects = [...new Set(labels)]
  }
  function remap<T extends { project: string }>(rows: T[]) {
    return rows.flatMap((row) => {
      const project = row.project ? ids.get(row.project) : ''
      if (project === undefined) {
        skipped.push(row.project)
        return []
      }
      return [{ ...row, project }]
    })
  }
  const attention = {
    sources: remap(after.attention.sources),
    recipes: remap(after.attention.recipes),
    policies: remap(after.attention.policies ?? []),
    muted: after.attention.muted
  }
  const complete =
    attention.sources.length === after.attention.sources.length &&
    attention.recipes.length === after.attention.recipes.length &&
    attention.policies.length === (after.attention.policies?.length ?? 0)
  if (
    complete &&
    !same({ ...before.attention, policies: before.attention.policies ?? [] }, attention)
  ) {
    changes.attention = [
      ...attention.sources.map((s) => s.scope),
      ...attention.recipes.map((r) => r.action.label),
      'policies',
      'muted'
    ]
  }
  const automations = after.automations.flatMap((a) => {
    const projectId = ids.get(a.projectId)
    const old = before.automations.find((b) => b.id === a.id)
    if (
      !projectId ||
      (old && old.projectId !== projectId) ||
      (a.workspaceId && projectId !== a.projectId)
    ) {
      skipped.push(a.name)
      return []
    }
    if (same(old, { ...a, projectId })) {
      return []
    }
    return [{ ...a, projectId, exists: !!old }]
  })
  if (automations.length) {
    changes.automations = automations.map((a) => a.name)
  }
  return { changes, skipped: [...new Set(skipped)], repos, projects, attention, automations }
}

export async function apply(
  store: Store,
  access: AttentionAccess,
  path: string,
  before: Backup,
  after: Backup,
  selected: Section[]
) {
  const todo = plan(before, after)
  const has = (part: Section) => selected.includes(part) && !!todo.changes[part]
  const settings: Partial<GlobalSettings> = {}
  const current = store.getSettings()
  if (has('appearance')) {
    Object.assign(settings, after.appearance)
  }
  if (has('preferences')) {
    Object.assign(settings, after.preferences)
  }
  if (has('agents')) {
    const { sourceControlAi, commitMessageAi, ...other } = after.agents
    Object.assign(settings, other)
    if (sourceControlAi) {
      settings.sourceControlAi = {
        customAgentCommand: '',
        ...current.sourceControlAi,
        ...sourceControlAi
      }
    }
    if (commitMessageAi) {
      settings.commitMessageAi = {
        customAgentCommand: '',
        ...current.commitMessageAi,
        ...commitMessageAi
      }
    }
  }
  if (has('notifications')) {
    settings.notifications = { ...current.notifications, ...after.notifications }
  }
  if (has('shortcuts')) {
    const { file, ...other } = after.shortcuts
    if (!same(before.shortcuts.file, file)) {
      await (file ? atomic(path, JSON.stringify(file, null, 2)) : rm(path, { force: true }))
    }
    Object.assign(settings, other)
  }
  if (has('projects')) {
    for (const { current, patch } of todo.repos) {
      const repo = store
        .getRepos()
        .find(
          (r) =>
            r.id === current.id &&
            r.path === current.path &&
            (r.connectionId ?? null) === (current.connectionId ?? null) &&
            (r.executionHostId ?? null) === (current.executionHostId ?? null)
        )
      if (!repo || !store.updateRepo(repo, patch)) {
        throw new Error('Repository changed')
      }
    }
    for (const { current, patch } of todo.projects) {
      const project = store.getProjects().find((p) => p.id === current.id)
      if (!project) {
        throw new Error('Project changed')
      }
      const config = {
        ...project.config,
        ...patch.config,
        agentDefaults: { ...project.config?.agentDefaults, ...patch.config?.agentDefaults }
      }
      if (
        !store.updateProject(current.id, {
          ...patch,
          shortCode: patch.shortCode ?? undefined,
          config
        })
      ) {
        throw new Error('Project changed')
      }
    }
  }
  if (has('automations')) {
    for (const { id, exists, surface, launchPreferences, ...a } of todo.automations) {
      const input = {
        ...a,
        enabled: false,
        launchSetupPatch: { surface, choices: launchPreferences }
      }
      if (exists) {
        store.updateAutomation(id, input)
      } else {
        if (store.listAutomations().some((row) => row.id === id)) {
          throw new Error('Automation changed')
        }
        store.createAutomation({ ...input, setupDecision: 'skip' }, { id })
      }
    }
  }
  if (Object.keys(settings).length) {
    await store.updateSettingsAndFlush(settings, { notifyListeners: true })
  }
  await store.flushPendingOrThrowAsync()
  if (has('attention')) {
    await access.write(todo.attention)
  }
}
