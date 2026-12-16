import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { readFile } from 'node:fs/promises'
import { z } from 'zod'
import { attentionPreferences } from '../attention/commands'
import type { Store } from '../persistence/loading-store/store'
import { appearance, preferences, agents, notifications, agent } from './preferences'
import { AutomationCreate } from '../../shared/rpc-contract/automations/automation-params'
import type { Snapshot } from '../../shared/attention/model'
import { withoutByteOrderMark } from '../../shared/text/byte-order-mark'

import { sanitizeRepoIcon } from '../../shared/repository/appearance/repo-icon'
const text = lazyZodSchema(() => z.string())

const bindings = lazyZodSchema(() =>
  z.record(text, z.union([text, z.array(text), z.null(), z.literal(false)]))
)

const shortcuts = lazyZodSchema(() =>
  z
    .object({
      version: z.literal(1).optional(),
      keybindings: bindings.optional(),
      platforms: z
        .object({
          darwin: bindings.optional(),
          linux: bindings.optional(),
          win32: bindings.optional()
        })
        .optional(),
      migrations: z.record(text, z.json()).optional()
    })
    .passthrough()
)

const repo = lazyZodSchema(() =>
  z.object({
    id: text,
    path: text,
    executionHostId: text.nullish(),
    connectionId: text.nullish(),
    displayName: text,
    repoIcon: z.unknown().transform(sanitizeRepoIcon).optional(),
    badgeColor: text,
    worktreeBaseRef: text.optional(),
    worktreeBasePath: text.optional(),
    issueSourcePreference: z.enum(['auto', 'origin', 'upstream']).optional(),
    forkSyncMode: z.enum(['ask', 'off', 'safe-auto']).optional(),
    dictationTerms: z
      .array(z.object({ term: text, heardAs: text.optional(), hint: z.literal(true).optional() }))
      .optional()
  })
)

const project = lazyZodSchema(() =>
  z.object({
    id: text,
    displayName: text,
    repoIcon: z.unknown().transform(sanitizeRepoIcon).optional(),
    badgeColor: text.optional(),
    shortCode: text.nullish(),
    config: z
      .object({
        disabledSkills: z.record(text, z.boolean()).optional(),
        agentDefaults: z
          .object({ agent: text.optional(), model: text.optional(), effort: text.optional() })
          .optional(),
        instructionsPath: text.optional()
      })
      .optional()
  })
)

const automation = lazyZodSchema(() =>
  z
    .object({
      id: text.min(1),
      name: text.min(1),
      prompt: text.min(1),
      agentId: agent,
      projectId: text,
      workspaceMode: z.enum(['existing', 'new_per_run']),
      workspaceId: text.nullable(),
      baseBranch: text.nullable(),
      timezone: text,
      rrule: text,
      dtstart: z.number(),
      missedRunGraceMinutes: z.number(),
      reuseSession: z.boolean(),
      timezoneExplicit: z.boolean().optional(),
      surface: z.enum(['chat', 'terminal']).optional(),
      launchPreferences: z
        .object({ model: text.nullish(), options: z.record(text, text.nullable()).optional() })
        .optional()
    })
    .refine(
      (a) =>
        AutomationCreate.safeParse({
          ...a,
          baseBranch: a.baseBranch ?? undefined,
          repo: a.projectId,
          workspace: a.workspaceId ?? undefined
        }).success
    )
)

export const snapshot = lazyZodSchema(() =>
  z.object({
    version: z.literal(1),
    created: z.iso.datetime(),
    appearance,
    preferences,
    agents,
    notifications,
    shortcuts: z.object({
      editorKeybindings: z.enum(['default', 'vim']).optional(),
      terminalShortcutPolicy: z.enum(['terminal-first', 'orca-first']).optional(),
      file: shortcuts.nullable()
    }),
    projects: z.object({
      repos: z.array(repo),
      projects: z.array(project),
      setups: z.array(z.object({ projectId: text, repoId: text, hostId: text, path: text }))
    }),
    attention: attentionPreferences,
    automations: z.array(automation),
    skipped: z.array(text)
  })
)

export type Backup = z.infer<typeof snapshot>
export type AttentionAccess = {
  read: () => Promise<Snapshot>
  write: (value: Backup['attention']) => Promise<void>
}

async function keys(path: string): Promise<unknown> {
  try {
    return JSON.parse(withoutByteOrderMark(await readFile(path, 'utf8')))
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return null
    }
    throw error
  }
}
export async function capture(store: Store, access: AttentionAccess, path: string) {
  const file = await keys(path)
  const attention = await access.read()
  const settings = store.getSettings()
  const skipped: string[] = []
  const automations = store.listAutomations().flatMap((a) => {
    const parsed = automation.safeParse({
      ...a,
      surface: a.launchSetup?.surface ?? a.surface,
      launchPreferences: a.launchSetup?.launchPreferences ?? a.launchPreferences
    })
    if (
      !parsed.success ||
      a.bot ||
      a.once ||
      a.on?.length ||
      a.executionTargetType !== 'local' ||
      a.precheck ||
      a.extraAgentArgs ||
      a.agentArgs ||
      a.launchSetup?.extraAgentArgs ||
      a.launchSetup?.agentArgs
    ) {
      skipped.push(a.name)
      return []
    }
    return [parsed.data]
  })
  const result = snapshot.parse({
    version: 1,
    created: new Date().toISOString(),
    appearance: { nativeChatReportView: false, ...settings },
    preferences: settings,
    agents: settings,
    notifications: settings.notifications,
    shortcuts: { ...settings, file },
    projects: {
      repos: store.getRepos(),
      projects: store.getProjects(),
      setups: store.getProjectHostSetups()
    },
    attention,
    automations,
    skipped
  })
  // A saved file drops optional undefined keys. Compare the same representation in previews.
  return snapshot.parse(JSON.parse(JSON.stringify(result)))
}
