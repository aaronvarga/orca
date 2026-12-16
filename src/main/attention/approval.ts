import { z } from 'zod'
import { canApprove, reviewBlocker } from '../../shared/attention/readiness'
import { policyFor, type Entry, type Snapshot, type Source } from '../../shared/attention/model'
import { mainSessionFetch } from '../network/main-session-fetch'
import { resolveGhAccountToken } from '../github/accounts/gh-account-token'
import { authorizedReader } from '../azure-devops/boards-client'
import { azureDevOpsConnections, withAzureDevOpsRead } from '../azure-devops/connection-store'
import { reconcile } from './reconcile'

const stale = 'The PR or review changed. Refresh and review the latest revision.'
type Check = () => void

async function githubVote(s: Source, n: number, head: string, signal: AbortSignal, check: Check) {
  const token = await resolveGhAccountToken({ host: 'github.com', user: s.account })
  const path = `https://api.github.com/repos/${s.scope}/pulls/${n}`
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json'
  }
  const options = { headers, signal, redirect: 'error' as const }
  const viewer = await mainSessionFetch('https://api.github.com/user', options)
  if (
    !viewer.ok ||
    z
      .object({ login: z.string() })
      .parse(await viewer.json())
      .login.toLowerCase() !== s.account.toLowerCase()
  ) {
    throw new Error('GitHub account changed.')
  }
  const response = await mainSessionFetch(path, options)
  if (!response.ok) {
    throw new Error(stale)
  }
  const pr = z
    .object({
      state: z.string(),
      draft: z.boolean(),
      head: z.object({ sha: z.string() }),
      user: z.object({ login: z.string() })
    })
    .parse(await response.json())
  if (
    pr.state !== 'open' ||
    pr.draft ||
    pr.head.sha !== head ||
    pr.user.login.toLowerCase() === s.account.toLowerCase()
  ) {
    throw new Error(stale)
  }
  check()
  const posted = await mainSessionFetch(`${path}/reviews`, {
    ...options,
    method: 'POST',
    body: JSON.stringify({ event: 'APPROVE', commit_id: head })
  })
  if (!posted.ok) {
    throw new Error(`GitHub approval failed (HTTP ${posted.status}). Check the PR before retrying.`)
  }
  const result = z
    .object({ state: z.string(), commit_id: z.string(), user: z.object({ login: z.string() }) })
    .parse(await posted.json())
  if (
    result.state !== 'APPROVED' ||
    result.commit_id !== head ||
    result.user.login.toLowerCase() !== s.account.toLowerCase()
  ) {
    throw new Error('Verify the review on GitHub.')
  }
}

async function azureVote(s: Source, e: Entry, n: number, signal: AbortSignal, check: Check) {
  const connection = (await azureDevOpsConnections()).find((c) => c.id === s.account)
  if (!connection) {
    throw new Error('Azure DevOps connection unavailable.')
  }
  await withAzureDevOpsRead(connection.id, connection.revision, signal, async (c, abort) => {
    const read = await authorizedReader(c, abort)
    const {
      authenticatedUser: { id }
    } = await read(
      '/_apis/connectionData',
      z.object({ authenticatedUser: z.object({ id: z.string().uuid() }) })
    )
    if (id.toLowerCase() !== e.review?.identity?.toLowerCase()) {
      throw new Error('Azure DevOps account changed.')
    }
    const [project, repo] = e.repo.split('/')
    if (!project || !repo || s.scope.split('/')[0] !== project) {
      throw new Error(stale)
    }
    const path = `/${encodeURIComponent(project)}/_apis/git/repositories/${encodeURIComponent(repo)}/pullRequests/${n}`
    const pr = await read(
      path,
      z.object({
        status: z.string(),
        isDraft: z.boolean().optional(),
        createdBy: z.object({ id: z.string() }),
        lastMergeSourceCommit: z.object({ commitId: z.string() })
      })
    )
    if (
      pr.status !== 'active' ||
      pr.isDraft ||
      pr.lastMergeSourceCommit.commitId !== e.head ||
      pr.createdBy.id.toLowerCase() === id.toLowerCase()
    ) {
      throw new Error(stale)
    }
    check()
    const vote = await read(
      `${path}/reviewers/${id}`,
      z.object({ vote: z.number(), id: z.string() }),
      { method: 'PUT', body: { id, vote: 10 } }
    )
    if (vote.vote !== 10 || vote.id.toLowerCase() !== id.toLowerCase()) {
      throw new Error('Verify the vote in Azure DevOps.')
    }
  })
}

export async function approve(data: Snapshot, e: Entry, run: string) {
  const source = data.sources.find((s) => s.id === e.sourceId)
  const n = Number(e.url.split('/').at(-1))
  if (
    !source?.enabled ||
    !source.prs ||
    !Number.isSafeInteger(n) ||
    n < 1 ||
    !e.head ||
    source.project !== e.project ||
    source.provider !== e.provider
  ) {
    throw new Error(stale)
  }
  const check = () => {
    const current = data.entries.find((x) => x.id === e.id)
    if (
      !data.sources.includes(source) ||
      !current ||
      current.revision !== e.revision ||
      current.assessment?.id !== run ||
      !canApprove(current, data)
    ) {
      throw new Error(stale)
    }
  }
  check()
  const signal = AbortSignal.timeout(60000)
  const fetcher =
    source.provider === 'GitHub'
      ? (await import('./github')).github
      : (await import('./azure')).azure
  const facts = await fetcher(source, 'prs', Date.now(), signal, [e])
  const { entries } = reconcile(
    [e],
    [{ source, kind: 'prs', facts, since: Date.now() }],
    new Set(),
    Date.now()
  )
  const latest = entries.find((x) => x.id === e.id)
  if (
    !latest ||
    latest.resolved ||
    latest.revision !== e.revision ||
    latest.head !== e.head ||
    latest.review?.identity !== e.review?.identity ||
    reviewBlocker(latest, policyFor(data, e.project))
  ) {
    throw new Error(stale)
  }
  return source.provider === 'GitHub'
    ? githubVote(source, n, e.head, signal, check)
    : azureVote(source, latest, n, signal, check)
}
