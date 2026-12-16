import { githubPullRequests } from './github-pull-requests'
import { z } from 'zod'
import type { Source, Fact } from '../../shared/attention/model'
import { mainSessionFetch } from '../network/main-session-fetch'
import { resolveGhAccountToken } from '../github/accounts/gh-account-token'
import type { Feed } from './reconcile'

const retryAt = new Map<string, number>()
export async function github(
  s: Source,
  kind: Feed['kind'],
  since: number,
  signal: AbortSignal,
  previous: Fact[] = []
): Promise<Fact[]> {
  if ((retryAt.get(s.account) ?? 0) > Date.now()) {
    throw new Error('GitHub HTTP 429')
  }
  const token = await resolveGhAccountToken({ host: 'github.com', user: s.account })
  async function read(path: string, body?: unknown): Promise<unknown> {
    const response = await mainSessionFetch(`https://api.github.com/${path}`, {
      signal,
      redirect: 'error',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json'
      },
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {})
    })
    if (!response.ok) {
      if (response.status === 429 || response.status === 403) {
        const retry = Number(response.headers.get('retry-after'))
        const reset =
          response.headers.get('x-ratelimit-remaining') === '0'
            ? Number(response.headers.get('x-ratelimit-reset'))
            : 0
        if (retry || reset || response.status === 429) {
          retryAt.set(s.account, Math.max(Date.now() + 1000 * (retry || 120), reset * 1000))
        }
      }
      await response.body?.cancel()
      throw new Error(`GitHub HTTP ${response.status}`)
    }
    return response.json()
  }
  const repo = s.scope
  const base = `https://github.com/${repo}`
  const facts: Fact[] = []
  if (kind === 'prs') {
    return githubPullRequests(s, read, previous)
  }
  const run = z.object({
    id: z.number(),
    run_attempt: z.number(),
    updated_at: z.string(),
    name: z.string().nullable(),
    conclusion: z.string().nullable(),
    display_title: z.string()
  })
  const root = `repos/${repo}/actions/`
  const path =
    kind === 'approvals'
      ? 'runs?status=waiting'
      : `workflows/${encodeURIComponent(s.pipeline)}/runs?${
          s.stage ? '' : 'status=completed&'
        }created=>=${encodeURIComponent(new Date(since - 3 * 86400000).toISOString())}`
  for (let page = 1; ; page++) {
    const runs = z
      .object({ workflow_runs: z.array(run) })
      .parse(await read(`${root + path}&per_page=100&page=${page}`)).workflow_runs
    for (const r of runs) {
      const url = `${base}/actions/runs/${r.id}`
      let title = `${r.name} · ${r.display_title}`
      let updated = r.updated_at
      if (kind === 'approvals') {
        const pending = z
          .array(
            z.object({
              current_user_can_approve: z.boolean(),
              environment: z.object({ name: z.string() })
            })
          )
          .parse(await read(`${root}runs/${r.id}/pending_deployments`))
        const names = pending
          .filter((x) => x.current_user_can_approve)
          .map((x) => x.environment.name)
        if (!names.length) {
          continue
        }
        title = `${names.join(', ')} · ${title}`
      } else {
        if (Date.parse(updated) < since - 120000) {
          continue
        }
        let result = r.conclusion
        if (s.stage) {
          const jobs = z
            .object({
              jobs: z.array(
                z.object({
                  name: z.string(),
                  conclusion: z.string().nullable(),
                  completed_at: z.string().nullable()
                })
              )
            })
            .parse(await read(`${root}runs/${r.id}/jobs?per_page=100`)).jobs
          const job = jobs.find((j) => j.name === s.stage)
          if (!job?.completed_at) {
            continue
          }
          updated = job.completed_at
          result = job.conclusion
        }
        if (
          !result ||
          Date.parse(updated) < since - 120000 ||
          (s.result !== 'any' && result !== s.result)
        ) {
          continue
        }
        title = [s.stage, result, title].filter(Boolean).join(' · ')
      }
      facts.push({
        repo,
        title,
        url,
        updated,
        reasons: [kind === 'approvals' ? 'Approval needed' : 'Pipeline'],
        revision: [r.id, r.run_attempt, s.stage, kind === 'approvals' ? title : ''].join('/')
      })
    }
    if (runs.length < 100) {
      break
    }
  }
  return facts
}
