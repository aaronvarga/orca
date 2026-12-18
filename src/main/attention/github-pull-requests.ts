import { z } from 'zod'
import type { Source, Fact, Reason, Review } from '../../shared/attention/model'

const threadFields = `pageInfo{hasNextPage endCursor} nodes{
  isResolved
  root:comments(first:1){nodes{author{login}}}
  comments(last:20){nodes{id author{login} createdAt}}
}`
const fields = `
  number title state isDraft updatedAt headRefOid baseRefName author{login} reviewDecision mergeStateStatus
  commits(last:30){ nodes{commit{oid}}}
  checks:commits(last:1){nodes{commit{statusCheckRollup{state}}}}
  reviews(author:$viewer,last:20){nodes{databaseId state submittedAt commit{oid}}}
  comments(last:20){nodes{author{login} createdAt}}
  reviewThreads(first:50){${threadFields}}`

export async function githubPullRequests(
  s: Source,
  read: (path: string, body: unknown) => Promise<unknown>,
  previous: Fact[]
) {
  const author = z.object({ login: z.string() }).nullable()
  const comment = z.object({ author, createdAt: z.string() })
  const commit = z.object({ oid: z.string() })
  const pageInfo = z.object({ endCursor: z.string().nullable(), hasNextPage: z.boolean() })
  const threadPage = z.object({
    pageInfo,
    nodes: z.array(
      z.object({
        isResolved: z.boolean(),
        root: z.object({ nodes: z.array(z.object({ author })) }),
        comments: z.object({ nodes: z.array(comment.extend({ id: z.string() })) })
      })
    )
  })
  const pr = z.object({
    number: z.number(),
    title: z.string(),
    state: z.string(),
    isDraft: z.boolean(),
    updatedAt: z.string(),
    headRefOid: z.string(),
    baseRefName: z.string(),
    author,
    reviewDecision: z.string().nullable(),
    mergeStateStatus: z.string(),
    commits: z.object({ nodes: z.array(z.object({ commit })) }),
    checks: z.object({
      nodes: z.array(
        z.object({
          commit: z.object({ statusCheckRollup: z.object({ state: z.string() }).nullable() })
        })
      )
    }),
    reviews: z.object({
      nodes: z.array(
        z.object({
          state: z.string(),
          submittedAt: z.string().nullable(),
          databaseId: z.number().nullable(),
          commit: commit.nullable()
        })
      )
    }),
    comments: z.object({ nodes: z.array(comment) }),
    reviewThreads: threadPage
  })
  const repo = s.scope
  const [owner, name] = repo.split('/')
  const base = `https://github.com/${repo}/pull/`
  const facts = new Map<number, Fact>()
  async function collect(p: z.infer<typeof pr>, requested: boolean, own: boolean) {
    if (p.state !== 'OPEN' || facts.has(p.number)) {
      return
    }
    const rollup = p.checks.nodes[0]?.commit.statusCheckRollup
    const status = rollup?.state
    const threads = p.reviewThreads.nodes
    let next = p.reviewThreads.pageInfo
    while (next.hasNextPage && next.endCursor) {
      const more = await query(
        `query($owner:String!,$name:String!,$number:Int!,$after:String!){
        viewer{login} result:repository(owner:$owner,name:$name){
          pr:pullRequest(number:$number){reviewThreads(first:50,after:$after){${threadFields}}}
        }}`,
        { owner, name, number: p.number, after: next.endCursor },
        z.object({ pr: z.object({ reviewThreads: threadPage }) })
      )
      threads.push(...more.pr.reviewThreads.nodes)
      next = more.pr.reviewThreads.pageInfo
    }
    const mine = (user: z.infer<typeof author>) =>
      user?.login.toLowerCase() === s.account.toLowerCase()
    const feedback = threads
      .filter((t) => !t.isResolved && !mine(t.comments.nodes.at(-1)?.author ?? null))
      .map((t) => t.comments.nodes.at(-1)?.id)
    const reasons: Reason[] = []
    let review: Review | undefined
    if (own) {
      if (status === 'FAILURE' || status === 'ERROR') {
        reasons.push('Checks failing')
      }
      if (feedback.length || p.reviewDecision === 'CHANGES_REQUESTED') {
        reasons.push('Feedback')
      }
      if (!reasons.length) {
        reasons.push(
          p.reviewDecision === 'APPROVED' &&
            p.mergeStateStatus === 'CLEAN' &&
            (!status || status === 'SUCCESS')
            ? 'Ready to merge'
            : 'Waiting'
        )
      }
    } else {
      if (mine(p.author)) {
        return
      }
      const last = p.reviews.nodes.findLast((r) => r.state !== 'PENDING')
      if (!last && (!requested || p.isDraft)) {
        return
      }
      const watched = threads.filter(
        (t) => mine(t.root.nodes[0]?.author ?? null) || t.comments.nodes.some((c) => mine(c.author))
      )
      const reply = [...watched.flatMap((t) => t.comments.nodes), ...p.comments.nodes]
        .filter((c) => c.author && c.author.login === p.author?.login)
        .map((c) => c.createdAt)
        .sort()
        .at(-1)
      const head = last?.commit?.oid
      const index = p.commits.nodes.findIndex((c) => c.commit.oid === head)
      const resolved = watched.filter((t) => t.isResolved).length
      review = {
        state: !last
          ? 'requested'
          : last.state === 'APPROVED'
            ? 'approved'
            : last.state === 'DISMISSED'
              ? 'invalidated'
              : 'feedback',
        submitted: last?.submittedAt ?? undefined,
        head,
        requested,
        reply,
        open: watched.length - resolved,
        resolved,
        draft: p.isDraft,
        account: s.account,
        identity: s.account,
        outstanding: threads.filter((t) => !t.isResolved).length,
        conflict: p.mergeStateStatus === 'DIRTY',
        ci:
          status ??
          (p.mergeStateStatus === 'CLEAN' || (!last && rollup === null) ? 'NONE' : undefined),
        feedbackId: last?.databaseId ?? undefined,
        newCommits: index !== -1 ? p.commits.nodes.length - index - 1 : undefined
      }
      reasons.push('Review requested')
    }
    facts.set(p.number, {
      repo,
      title: `#${p.number} ${p.title}`,
      url: base + p.number,
      reasons,
      review,
      revision: JSON.stringify([p.headRefOid, reasons, feedback]),
      head: p.headRefOid,
      base: p.baseRefName,
      author: p.author?.login,
      requestedAccount: requested ? s.account : undefined,
      approved: p.reviewDecision === 'APPROVED',
      updated: p.updatedAt
    })
  }
  async function query<T>(text: string, variables: Record<string, unknown>, shape: z.ZodType<T>) {
    const { data } = z
      .object({
        errors: z.never().optional(),
        data: z.object({ viewer: z.object({ login: z.string() }), result: shape })
      })
      .parse(await read('graphql', { query: text, variables }))
    if (data.viewer.login.toLowerCase() !== s.account.toLowerCase()) {
      throw new Error('GitHub account changed')
    }
    return data.result
  }
  const page = z.object({
    pageInfo,
    nodes: z.array(pr)
  })
  for (const filter of [
    'review-requested:@me',
    'reviewed-by:@me -author:@me',
    'author:@me draft:false'
  ]) {
    let cursor: string | null = null
    do {
      const result: z.infer<typeof page> = await query(
        `query($q:String!,$cursor:String,$viewer:String!){
        viewer{login} result:search(query:$q,type:ISSUE,first:25,after:$cursor){
          pageInfo{endCursor hasNextPage} nodes{... on PullRequest{${fields}}}
        }}`,
        { viewer: s.account, q: `repo:${repo} is:pr is:open ${filter}`, cursor },
        page
      )
      for (const p of result.nodes) {
        await collect(p, filter.startsWith('review-requested'), filter.startsWith('author:'))
      }
      cursor = result.pageInfo.hasNextPage ? result.pageInfo.endCursor : null
    } while (cursor)
  }
  // Search can drop a dismissed approval or lag a submitted review.
  const missing = previous
    .filter((f) => f.reasons.includes('Review requested') && f.url.startsWith(base))
    .map((f) => Number(f.url.slice(base.length)))
    .filter((n) => Number.isSafeInteger(n) && n > 0 && !facts.has(n))
  for (let i = 0; i < missing.length; i += 10) {
    const selection = missing
      .slice(i, i + 10)
      .map((n) => `pr${n}:pullRequest(number:${n}){${fields}}`)
      .join('\n')
    const rows = await query(
      `query($owner:String!,$name:String!,$viewer:String!){viewer{login} result:repository(owner:$owner,name:$name){${selection}}}`,
      { owner, name, viewer: s.account },
      z.record(z.string(), pr)
    )
    for (const p of Object.values(rows)) {
      await collect(p, false, false)
    }
  }
  return [...facts.values()]
}
