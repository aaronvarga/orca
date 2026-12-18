import { z } from 'zod'
import type { Fact, Reason, Review } from '../../shared/attention/model'
import type { authorizedReader } from '../azure-devops/boards-client'

export async function azurePullRequests({
  read,
  project,
  repo,
  base,
  api,
  previous,
  mine,
  groups
}: {
  read: Awaited<ReturnType<typeof authorizedReader>>
  project: string
  repo?: string
  base: string
  api: string
  previous: Fact[]
  mine: (id: string) => boolean
  groups: ReadonlySet<string>
}) {
  const facts: Fact[] = []
  const identity = z.object({ id: z.string(), displayName: z.string().optional() })
  const tracked = new Map(
    previous.filter((f) => f.reasons.includes('Review requested')).map((f) => [f.url, f])
  )
  const pr = z.object({
    pullRequestId: z.number(),
    title: z.string(),
    creationDate: z.string(),
    isDraft: z.boolean().optional(),
    repository: z.object({ name: z.string(), project: z.object({ id: z.string() }) }),
    createdBy: identity,
    reviewers: z.array(
      identity.extend({
        vote: z.number(),
        isRequired: z.boolean().optional(),
        hasDeclined: z.boolean().optional()
      })
    ),
    lastMergeSourceCommit: z.object({ commitId: z.string() }).optional(),
    targetRefName: z.string(),
    mergeStatus: z.string().optional()
  })
  const path = `${api}git/${repo ? `repositories/${encodeURIComponent(repo)}/` : ''}pullrequests`
  for (let skip = 0; ; skip += 100) {
    const { value } = await read(path, z.object({ value: z.array(pr) }), {
      searchParams: { 'searchCriteria.status': 'active', $top: 100, $skip: skip }
    })
    for (const p of value) {
      const own = mine(p.createdBy.id)
      const reasons: Reason[] = []
      const number = p.pullRequestId
      const url = `${base}/_git/${encodeURIComponent(p.repository.name)}/pullrequest/${number}`
      const prev = tracked.get(url)
      const reviewer = p.reviewers.find((r) => mine(r.id))
      const requested = reviewer
        ? !reviewer.hasDeclined && reviewer.vote === 0
        : p.reviewers.some((r) => !r.vote && !r.hasDeclined && groups.has(r.id))
      if (
        (!own && !prev && !requested && (!reviewer?.vote || reviewer.hasDeclined)) ||
        (p.isDraft && !prev && !reviewer?.vote)
      ) {
        continue
      }
      const head = p.lastMergeSourceCommit?.commitId
      let review: Review | undefined
      let comments: string[] = []
      const artifactId = `vstfs:///CodeReview/CodeReviewId/${p.repository.project.id}/${number}`
      const policies = await read(
        `${api}policy/evaluations`,
        z.object({
          value: z.array(
            z.object({
              status: z.string(),
              configuration: z.object({
                isBlocking: z.boolean(),
                type: z.object({ displayName: z.string() })
              })
            })
          )
        }),
        { searchParams: { artifactId } }
      )
      const threads = await read(
        `${api}git/repositories/${encodeURIComponent(p.repository.name)}/pullRequests/${
          number
        }/threads`,
        z.object({
          value: z.array(
            z.object({
              id: z.number().optional(),
              status: z.string().optional(),
              comments: z.array(
                z.object({
                  author: identity,
                  publishedDate: z.string(),
                  commentType: z.string()
                })
              )
            })
          )
        })
      )
      const builds = policies.value.filter((e) => /build/i.test(e.configuration.type.displayName))
      const failed = builds.some((e) => ['rejected', 'broken'].includes(e.status))
      if (own) {
        comments = threads.value
          .filter((t) => t.status === 'active')
          .flatMap((t) =>
            t.comments
              .slice(-1)
              .filter((m) => m.commentType === 'text' && !mine(m.author.id))
              .map((m) => m.publishedDate)
          )
        if (failed) {
          reasons.push('Checks failing')
        }
        if (comments.length || p.reviewers.some((r) => r.vote < 0)) {
          reasons.push('Feedback')
        }
        if (!reasons.length) {
          reasons.push(
            p.mergeStatus === 'succeeded' &&
              p.reviewers.some((r) => r.vote > 0 && !mine(r.id)) &&
              p.reviewers.every((r) => !r.isRequired || r.vote > 0) &&
              policies.value.every(
                (e) =>
                  !e.configuration.isBlocking || ['approved', 'notApplicable'].includes(e.status)
              )
              ? 'Ready to merge'
              : 'Waiting'
          )
        }
      } else {
        const watched = threads.value.filter((t) =>
          t.comments.some((c) => c.commentType === 'text' && mine(c.author.id))
        )
        const messages = watched.flatMap((t) => t.comments).filter((c) => c.commentType === 'text')
        const latest = (by: (id: string) => boolean) =>
          messages
            .filter((c) => by(c.author.id))
            .map((c) => c.publishedDate)
            .sort()
            .at(-1)
        const submitted = latest(mine)
        const prior = prev?.review
        const vote = reviewer?.vote ?? 0
        const state =
          vote > 0
            ? 'approved'
            : vote < 0
              ? 'feedback'
              : (prior?.state === 'approved' || prior?.state === 'invalidated') &&
                  (!submitted || submitted === prior.submitted)
                ? 'invalidated'
                : submitted || prior?.state === 'feedback'
                  ? 'feedback'
                  : 'requested'
        if (!requested && state === 'requested') {
          continue
        }
        const same = prior?.state === state && prior.submitted === submitted
        let reviewedHead = same
          ? (prior.head ?? head)
          : state === 'invalidated'
            ? (prior?.head ?? prev?.head)
            : head
        const prPath = `${api}git/repositories/${encodeURIComponent(p.repository.name)}/pullRequests/${number}`
        if (!same && state === 'feedback' && submitted) {
          const iterations = await read(
            `${prPath}/iterations`,
            z.object({
              value: z.array(
                z.object({
                  createdDate: z.string(),
                  sourceRefCommit: z.object({ commitId: z.string() })
                })
              )
            })
          )
          reviewedHead =
            iterations.value.findLast((i) => Date.parse(i.createdDate) <= Date.parse(submitted))
              ?.sourceRefCommit.commitId ?? head
        }
        const open = watched.filter(
          (t) => !t.status || t.status === 'active' || t.status === 'pending'
        ).length
        const reply = latest((id) => id.toLowerCase() === p.createdBy.id.toLowerCase())
        review = {
          state,
          feedbackId: watched.find((t) => t.status === 'active')?.id ?? watched.at(-1)?.id,
          requested,
          submitted,
          head: reviewedHead,
          reply,
          open,
          resolved: watched.length - open,
          draft: !!p.isDraft,
          outstanding: threads.value.filter(
            (t) =>
              (!t.status || t.status === 'active' || t.status === 'pending') &&
              t.comments.some((c) => c.commentType === 'text')
          ).length,
          conflict: p.mergeStatus === 'conflicts',
          ci: failed
            ? 'FAILURE'
            : builds.length
              ? builds.every((e) => e.status === 'approved')
                ? 'SUCCESS'
                : 'PENDING'
              : 'NONE'
        }
        if (reviewedHead && head !== reviewedHead) {
          if (same && prev?.head === head) {
            review.newCommits = prior?.newCommits
          } else {
            const commits = await read(
              `${prPath}/commits`,
              z.object({ value: z.array(z.object({ commitId: z.string() })) }),
              { searchParams: { $top: 100 } }
            )
            const idx = commits.value.findIndex((c) => c.commitId === reviewedHead)
            if (idx > 0) {
              review.newCommits = idx
            }
          }
        }
        reasons.push('Review requested')
      }
      facts.push({
        repo: `${project}/${p.repository.name}`,
        url,
        review,
        title: `#${number} ${p.title}`,
        updated:
          [p.creationDate, review?.submitted, review?.reply]
            .filter((v): v is string => !!v)
            .sort()
            .at(-1) ?? p.creationDate,
        head,
        base: p.targetRefName,
        author: p.createdBy.displayName,
        reasons,
        revision: JSON.stringify([head, reasons, comments])
      })
    }
    if (value.length < 100) {
      break
    }
  }

  return facts
}
