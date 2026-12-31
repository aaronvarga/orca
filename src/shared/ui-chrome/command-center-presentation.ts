import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { z } from 'zod'
import type { CommandCenterProjectScope } from '../window-ownership/main-window-view-request'
export type { CommandCenterProjectScope } from '../window-ownership/main-window-view-request'

const CommandCenterViewPresentationSchema = lazyZodSchema(() =>
  z.object({
    layout: z.enum(['auto-grid', 'auto-columns', 'triage-inbox', 'manual']).default('auto-columns'),
    columns: z.number().int().min(1).max(10).default(2),
    rows: z.number().int().min(1).max(8).default(2),
    groupByProject: z.boolean().default(true),
    projectTabs: z.boolean().default(false),
    projectTab: z.string().default(''),
    triageInboxGroupByProject: z.boolean().default(false),
    triageInboxWidth: z.number().int().min(80).max(1600).catch(460).default(460),
    triageInboxDetail: z
      .enum(['compact', 'standard', 'detailed'])
      .catch('standard')
      .default('standard'),
    showCollapsed: z.boolean().default(true),
    showHidden: z.boolean().default(false),
    project: z.string().default('all'),
    host: z.string().default('all'),
    order: z.array(z.string()).max(10000).default([]),
    hidden: z.array(z.string()).max(10000).default([])
  })
)

export const CommandCenterPresentationSchema = lazyZodSchema(() =>
  CommandCenterViewPresentationSchema.extend({
    byProject: z.record(z.string(), CommandCenterViewPresentationSchema).optional()
  })
)

export function commandCenterProjectScopeKey(scope: CommandCenterProjectScope): string {
  return JSON.stringify([scope.hostId, scope.repoId])
}

export type CommandCenterPresentation = z.infer<typeof CommandCenterPresentationSchema>

export function commandCenterPresentation(value: unknown): CommandCenterPresentation {
  const parsed = CommandCenterPresentationSchema.safeParse(value)
  return parsed.success ? parsed.data : CommandCenterPresentationSchema.parse({})
}
