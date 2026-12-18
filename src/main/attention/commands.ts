import { reviewPermissionModes } from '../../shared/attention/review-permissions'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import { z } from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { isTuiAgent } from '../../shared/agent-launch/catalog/tui-agent-config'
import {
  lanes,
  manualLanes,
  reasons,
  operations,
  reviewResults
} from '../../shared/attention/model'
function schemas() {
  const id = z.string().min(1).max(8192)
  const provider = z.enum(['GitHub', 'Azure DevOps'])
  const revision = z.string().max(65536)
  const segment = z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((v) => !['.', '..'].includes(v) && !/[\\/?#\p{Cc}]/u.test(v))
  const source = z
    .object({
      id: z.string().uuid(),
      project: id,
      label: id,
      provider,
      account: id,
      scope: z.string().trim().max(400),
      prs: z.boolean(),
      approvals: z.boolean(),
      pipeline: z.string().trim().max(150),
      stage: z.string().trim().max(150),
      result: z.enum(['failure', 'success', 'any']),
      enabled: z.boolean()
    })
    .refine((s) => {
      const parts = s.scope.split('/')
      if (!s.prs && !s.approvals && !s.pipeline) {
        return false
      }
      if (s.provider === 'GitHub') {
        return (
          /^[\w.-]+\/[\w.-]+$/.test(s.scope) &&
          parts.every((p) => segment.safeParse(p).success) &&
          /^[\w-]+$/.test(s.account) &&
          (!s.pipeline || (/^[\w.-]+$/.test(s.pipeline) && segment.safeParse(s.pipeline).success))
        )
      }
      return (
        parts.length <= 2 &&
        parts.every((p) => segment.safeParse(p).success) &&
        (!s.pipeline || /^\d+$/.test(s.pipeline))
      )
    }, 'Check source and pipeline identifiers')
  const action = z
    .object({
      operation: z.enum(operations).optional(),
      permissionMode: z.enum(reviewPermissionModes).optional(),
      id,
      label: z.string().trim().min(1).max(80),
      agent: z.custom<TuiAgent>(isTuiAgent),
      prompt: z.string().trim().max(12000),
      reason: z.union([z.enum(reasons), z.literal('All')]),
      disabled: z.boolean()
    })
    .refine((a) => (a.operation ?? 'Start session') !== 'Start session' || a.prompt.length > 0)
  const session = z
    .object({
      host: id.optional(),
      workspace: id,
      id,
      head: z.string().optional(),
      agent: z.custom<TuiAgent>(isTuiAgent).optional()
    })
    .optional()
  const policy = z.object({
    poll: z.number().int().min(1).max(60),
    delay: z.number().int().min(0).max(120),
    automatic: z.boolean(),
    autoInitial: z.boolean().optional(),
    waitForCi: z.boolean(),
    notify: z.boolean(),
    resolved: z.boolean()
  })
  const run = z.string().uuid()
  const result = z.enum(reviewResults)
  const command = z.discriminatedUnion('type', [
    z.object({
      type: z.literal('policy'),
      project: z.string().max(8192),
      policy: policy.optional()
    }),
    z.object({ type: z.literal('approve'), id, revision, run }),
    z.object({
      type: z.literal('assess'),
      id,
      revision,
      run,
      automatic: z.boolean(),
      initial: z.boolean().optional()
    }),
    z.object({ type: z.literal('assessed'), id, revision, run, result }),
    z.object({
      type: z.literal('save'),
      source
    }),
    z.object({ type: z.literal('remove'), id }),
    z.object({
      type: z.literal('action'),
      project: z.string().max(8192),
      reset: z.boolean(),
      action
    }),
    z.object({
      type: z.literal('move'),
      id,
      lane: z.enum(manualLanes),
      until: z.number().positive().optional(),
      dismiss: z.boolean().optional()
    }),
    z.object({ type: z.literal('mute'), provider, muted: z.boolean() }),
    z.object({ type: z.literal('claim'), id, revision }),
    z.object({
      type: z.literal('finish'),
      run: run.optional(),
      id,
      revision,
      delivered: z.boolean(),
      session
    }),
    z.object({ type: z.literal('refresh') })
  ])

  const fact = z.object({
    review: z
      .object({
        state: z.enum(['requested', 'feedback', 'approved', 'invalidated']),
        account: id.optional(),
        identity: id.optional(),
        outstanding: z.number().optional(),
        conflict: z.boolean().optional(),
        requested: z.boolean(),
        submitted: z.string().optional(),
        head: z.string().optional(),
        reply: z.string().optional(),
        open: z.number(),
        resolved: z.number(),
        draft: z.boolean(),
        ci: z.string().optional(),
        feedbackId: z.number().int().positive().optional(),
        newCommits: z.number().optional()
      })
      .optional(),
    url: z.url({ protocol: /^https?$/ }),
    title: z.string(),
    repo: id,
    reasons: z.array(z.enum(reasons)).min(1),
    revision,
    author: z.string().optional(),
    requestedAccount: id.optional(),
    approved: z.boolean().optional(),
    head: z.string().optional(),
    base: z.string().optional(),
    updated: z.string()
  })
  const entry = fact.extend({
    sourceId: id.optional(),
    initialReviewAttempted: z.boolean().optional(),
    assessment: z
      .object({
        id: run,
        head: id,
        started: z.number(),
        initial: z.boolean().optional(),
        completed: z.number().optional(),
        result: result.optional()
      })
      .optional(),
    id,
    owner: id,
    project: id,
    provider,
    lane: z.enum(lanes),
    changed: z.number(),
    until: z.number().optional(),
    resolved: z.boolean().optional(),
    dismissed: z.boolean().optional(),
    followUp: z
      .enum([
        'New commits',
        'Author replied',
        'Feedback resolved',
        'Approval invalidated',
        'Review requested again'
      ])
      .optional(),
    session
  })
  const data = z.object({
    policies: z.array(z.object({ project: z.string(), policy })).optional(),
    sources: z.array(source),
    recipes: z.array(z.object({ project: z.string(), action })),
    entries: z.array(entry),
    muted: z.array(provider),
    health: z.record(
      z.string(),
      z.object({ error: z.string().optional(), last: z.number().optional() })
    ),
    busy: z.boolean()
  })
  const saved = z.object({
    data,
    feeds: z.array(
      z.object({
        source,
        kind: z.enum(['prs', 'approvals', 'pipeline']),
        facts: z.array(fact),
        baseline: z.number().optional(),
        since: z.number()
      })
    )
  })
  return {
    saved,
    command,
    preferences: data.pick({ sources: true, recipes: true, muted: true, policies: true })
  }
}
export const commandSchema = lazyZodSchema(() => schemas().command)
export const savedSchema = lazyZodSchema(() => schemas().saved)
export const attentionPreferences = lazyZodSchema(() => schemas().preferences)
