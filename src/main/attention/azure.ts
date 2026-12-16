import { azurePullRequests } from './azure-pull-requests'
import { memberships } from './azure-memberships'
import { z } from 'zod'
import type { Source, Fact } from '../../shared/attention/model'
import { authorizedReader } from '../azure-devops/boards-client'
import { azureDevOpsConnections, withAzureDevOpsRead } from '../azure-devops/connection-store'
import type { Feed } from './reconcile'

export async function azure(
  s: Source,
  kind: Feed['kind'],
  since: number,
  signal: AbortSignal,
  previous: Fact[] = []
): Promise<Fact[]> {
  const connection = (await azureDevOpsConnections()).find((c) => c.id === s.account)
  if (!connection) {
    throw new Error('Azure DevOps connection unavailable')
  }
  return withAzureDevOpsRead(connection.id, connection.revision, signal, async (c, abort) => {
    const read = await authorizedReader(c, abort)
    const [project, repo] = s.scope.split('/')
    const prefix = `/${encodeURIComponent(project)}`
    const base = c.baseUrl.replace(/\/$/, '') + prefix
    const api = `${prefix}/_apis/`
    const facts: Fact[] = []
    const identity = z.object({ id: z.string(), displayName: z.string().optional() })
    const viewer = c.externallyManaged
      ? (await read('/_apis/connectionData', z.object({ authenticatedUser: identity })))
          .authenticatedUser
      : c.viewer
    const me = viewer.id
    const mine = (id: string) => id.toLowerCase() === me.toLowerCase()
    const groups = kind === 'pipeline' ? new Set<string>() : await memberships(c, me, abort)
    if (kind === 'approvals') {
      const approval = z.object({
        id: z.string(),
        createdOn: z.string(),
        status: z.string(),
        steps: z.array(z.object({ status: z.string(), assignedApprover: identity.nullish() })),
        pipeline: z
          .object({
            name: z.string().optional(),
            owner: z.object({ id: z.union([z.number(), z.string()]).optional() }).optional()
          })
          .optional()
      })
      const { value } = await read(
        `${api}pipelines/approvals`,
        z.object({ value: z.array(approval) }),
        { searchParams: { state: 'pending', $expand: 'steps', top: 1000 } }
      )
      for (const a of value) {
        if (
          a.status !== 'pending' ||
          !a.steps.some(
            (t) =>
              t.status === 'pending' &&
              t.assignedApprover &&
              (mine(t.assignedApprover.id) || groups.has(t.assignedApprover.id))
          )
        ) {
          continue
        }
        const build = a.pipeline?.owner?.id
        facts.push({
          repo: project,
          url: `${base}/_build${
            build ? `?buildId=${encodeURIComponent(build)}` : ''
          }#approval-${encodeURIComponent(a.id)}`,
          title: a.pipeline?.name || 'Pipeline approval',
          updated: a.createdOn,
          reasons: ['Approval needed'],
          revision: a.id
        })
      }
    } else if (kind === 'pipeline') {
      const build = z.object({
        id: z.number(),
        buildNumber: z.string(),
        result: z.string().nullish(),
        finishTime: z.string().nullish(),
        definition: z.object({ name: z.string() })
      })
      let continuation = ''
      do {
        let next = ''
        const { value } = await read(`${api}build/builds`, z.object({ value: z.array(build) }), {
          searchParams: {
            definitions: s.pipeline,
            $top: 100,
            ...(continuation ? { continuationToken: continuation } : {}),
            ...(s.stage
              ? {
                  queryOrder: 'queueTimeDescending',
                  minTime: new Date(since - 3 * 86400000).toISOString()
                }
              : { statusFilter: 'completed', minTime: new Date(since - 120000).toISOString() })
          },
          onResponse: (r) => {
            next = r.headers.get('x-ms-continuationtoken') ?? ''
          }
        })
        for (const b of value) {
          let result = b.result,
            updated = b.finishTime,
            attempt = 1
          if (s.stage) {
            const { records } = await read(
              `${api}build/builds/${b.id}/timeline`,
              z.object({
                records: z.array(
                  z.object({
                    type: z.string(),
                    name: z.string(),
                    result: z.string().nullish(),
                    finishTime: z.string().nullish(),
                    attempt: z.number().optional()
                  })
                )
              })
            )
            const stage = records.find((t) => t.type === 'Stage' && t.name === s.stage)
            result = stage?.result
            updated = stage?.finishTime
            attempt = stage?.attempt ?? 1
          }
          if (
            !updated ||
            !result ||
            Date.parse(updated) < since - 120000 ||
            (s.result !== 'any' && result !== (s.result === 'failure' ? 'failed' : 'succeeded'))
          ) {
            continue
          }
          facts.push({
            repo: project,
            url: `${base}/_build/results?buildId=${b.id}`,
            title: [s.stage, result, b.definition.name, b.buildNumber].filter(Boolean).join(' · '),
            reasons: ['Pipeline'],
            updated,
            revision: [b.id, s.stage, attempt].join('/')
          })
        }
        continuation = next
      } while (continuation)
    } else {
      const rows = await azurePullRequests({
        read,
        project,
        repo,
        base,
        api,
        previous,
        mine,
        groups
      })
      for (const row of rows) {
        if (row.review) {
          row.review.identity = me
          row.review.account = viewer.displayName || me
        }
      }
      return rows
    }
    return facts
  })
}
