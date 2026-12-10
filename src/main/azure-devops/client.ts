import { savedAzureDevOpsConnections } from './connection-store'
import {
  deriveAzureDevOpsStatus,
  latestAzureDevOpsStatuses,
  summarizeAzureDevOpsStatuses,
  mapAzureDevOpsPullRequest,
  mapAzureDevOpsPullRequestState,
  type AzureDevOpsPullRequestInfo,
  type RawAzureDevOpsPullRequest,
  type RawAzureDevOpsStatus
} from './pull-request-mappers'
import { shouldHideNonOpenReviewOnDefaultBranch } from '../source-control/repo-default-branch'
import { getRepository, readPushRepositoryIds } from './repository-lookup'
import { getAzureDevOpsRepoRef, type AzureDevOpsRepoRef } from './repository-ref'
import * as hostedGit from '../source-control/hosted-review-git-options'
import {
  BRANCH_PULL_REQUEST_PAGE_SIZE,
  isStaleCompletedPullRequest,
  selectAzureDevOpsBranchPullRequest,
  type AzureDevOpsBranchLookupOptions,
  type PullRequestListStatus
} from './branch-pull-request-selection'
import {
  azureDevOpsTokenConfigured,
  getAzureDevOpsAuthConfig,
  normalizeAzureDevOpsApiBaseUrl,
  requestAzureDevOpsJson,
  requestAzureDevOpsJsonAtBase
} from './azure-devops-api-request'

type AzureDevOpsAuthStatus = {
  configured: boolean
  authenticated: boolean
  account: string | null
  baseUrl: string | null
  tokenConfigured: boolean
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value)
}

function readStatusList(
  raw: RawAzureDevOpsStatus[] | { value?: RawAzureDevOpsStatus[] } | null
): RawAzureDevOpsStatus[] {
  if (Array.isArray(raw)) {
    return raw
  }
  return raw?.value ?? []
}

async function getPullRequestStatuses(
  repo: AzureDevOpsRepoRef,
  repoIdOrName: string,
  pr: RawAzureDevOpsPullRequest
): Promise<{ statuses: RawAzureDevOpsStatus[]; complete: boolean; truncated: boolean }> {
  const read = async (path: string, searchParams?: Record<string, string>) => {
    let hasMore = false
    const raw = await api.requestAzureDevOpsJson<
      RawAzureDevOpsStatus[] | { value?: RawAzureDevOpsStatus[] }
    >(repo, path, {
      searchParams,
      onResponse: (response) => {
        hasMore = Boolean(response.headers.get('x-ms-continuationtoken'))
      }
    })
    return {
      statuses: readStatusList(raw),
      complete: raw !== null && !hasMore && (Array.isArray(raw) || Array.isArray(raw.value)),
      truncated: hasMore
    }
  }
  const root = `/_apis/git/repositories/${encodePathSegment(repoIdOrName)}`
  const prStatuses = await read(
    `${root}/pullRequests/${encodePathSegment(String(pr.pullRequestId))}/statuses`
  )
  if (prStatuses.statuses.length > 0) {
    return { ...prStatuses, statuses: latestAzureDevOpsStatuses(prStatuses.statuses) }
  }
  const commitId = pr.lastMergeSourceCommit?.commitId?.trim()
  if (!commitId) {
    return { statuses: pr.statuses ?? [], complete: false, truncated: prStatuses.truncated }
  }
  const commitStatuses = await read(`${root}/commits/${encodePathSegment(commitId)}/statuses`, {
    // Commit status history includes superseded attempts for the same check context.
    latestOnly: 'true'
  })
  return {
    statuses: commitStatuses.statuses,
    complete: prStatuses.complete && commitStatuses.complete,
    truncated: prStatuses.truncated || commitStatuses.truncated
  }
}

async function normalizePullRequest(
  repo: AzureDevOpsRepoRef,
  repoIdOrName: string,
  webBaseUrl: string,
  raw: RawAzureDevOpsPullRequest
): Promise<AzureDevOpsPullRequestInfo | null> {
  const { statuses, complete, truncated } = await getPullRequestStatuses(repo, repoIdOrName, raw)
  const status = deriveAzureDevOpsStatus(statuses)
  return mapAzureDevOpsPullRequest(
    raw,
    // Why: unread pages may hold a failing check, so a green prefix is not green. Failed reads
    // already fell back to commit statuses.
    truncated && status === 'success' ? 'neutral' : status,
    webBaseUrl,
    complete ? summarizeAzureDevOpsStatuses(statuses) : undefined
  )
}

export async function getAzureDevOpsAuthStatus(): Promise<AzureDevOpsAuthStatus> {
  const saved = await savedAzureDevOpsConnections()
  if (saved.length) {
    return {
      configured: true,
      authenticated: true,
      account: saved.map((entry) => entry.viewer.displayName).join(', '),
      baseUrl: saved[0].baseUrl,
      tokenConfigured: true
    }
  }
  const config = api.getAzureDevOpsAuthConfig()
  const baseUrl = config.apiBaseUrl ? api.normalizeAzureDevOpsApiBaseUrl(config.apiBaseUrl) : null
  const hasToken = api.azureDevOpsTokenConfigured(config)
  if (!baseUrl && !hasToken) {
    return {
      configured: false,
      authenticated: false,
      account: null,
      baseUrl: null,
      tokenConfigured: false
    }
  }
  if (!baseUrl) {
    return {
      configured: true,
      authenticated: false,
      account: null,
      baseUrl: null,
      tokenConfigured: hasToken
    }
  }

  const connection = await api.requestAzureDevOpsJsonAtBase<{
    authenticatedUser?: {
      providerDisplayName?: string | null
      customDisplayName?: string | null
      uniqueName?: string | null
    } | null
  }>(baseUrl, '/_apis/connectionData', { timeoutMs: 4000 })
  const user = connection?.authenticatedUser
  return {
    configured: hasToken || connection !== null,
    authenticated: connection !== null && (hasToken || user !== null),
    account: user?.providerDisplayName ?? user?.customDisplayName ?? user?.uniqueName ?? null,
    baseUrl,
    tokenConfigured: hasToken
  }
}

export async function getAzureDevOpsPullRequest(
  repoPath: string,
  prNumber: number,
  connectionId?: string | null,
  options: hostedGit.HostedReviewExecutionOptions = {}
): Promise<AzureDevOpsPullRequestInfo | null> {
  const repo = await getAzureDevOpsRepoRef(
    repoPath,
    connectionId,
    hostedGit.getHostedReviewLocalGitOptions(options)
  )
  const repository = repo ? await getRepository(repo) : null
  if (!repo || !repository) {
    return null
  }
  const raw = await api.requestAzureDevOpsJson<RawAzureDevOpsPullRequest>(
    repo,
    `/_apis/git/repositories/${encodePathSegment(repository.idOrName)}/pullRequests/${encodePathSegment(
      String(prNumber)
    )}`
  )
  return raw ? normalizePullRequest(repo, repository.idOrName, repository.webBaseUrl, raw) : null
}

export async function getAzureDevOpsPullRequestForBranch(
  repoPath: string,
  branch: string,
  linkedPRNumber?: number | null,
  connectionId?: string | null,
  options: AzureDevOpsBranchLookupOptions = {},
  throwOnFailure = false
): Promise<AzureDevOpsPullRequestInfo | null> {
  const branchName = branch.replace(/^refs\/heads\//, '')
  if (!branchName && linkedPRNumber == null) {
    return null
  }

  const repo = await getAzureDevOpsRepoRef(
    repoPath,
    connectionId,
    hostedGit.getHostedReviewLocalGitOptions(options)
  )
  const repository = repo ? await getRepository(repo) : null
  if (!repo || !repository) {
    return null
  }

  const pullRequestsPath = `/_apis/git/repositories/${encodePathSegment(repository.idOrName)}/pullRequests`
  let hasUnverifiedFork = false
  if (branchName) {
    const listBranchPullRequests = async (
      status: PullRequestListStatus,
      sourceRepositoryId?: string
    ): Promise<RawAzureDevOpsPullRequest[]> => {
      const list = await api.requestAzureDevOpsJson<{ value?: RawAzureDevOpsPullRequest[] }>(
        repo,
        pullRequestsPath,
        {
          searchParams: {
            'searchCriteria.sourceRefName': `refs/heads/${branchName}`,
            'searchCriteria.status': status,
            ...(sourceRepositoryId
              ? { 'searchCriteria.sourceRepositoryId': sourceRepositoryId }
              : {}),
            $top: BRANCH_PULL_REQUEST_PAGE_SIZE
          }
        },
        throwOnFailure
      )
      return list?.value ?? []
    }
    const localGitOptions = hostedGit.getHostedReviewLocalGitOptions(options)
    const raw = await selectAzureDevOpsBranchPullRequest(listBranchPullRequests, {
      repositoryId: repository.id,
      linkedPRNumber,
      readPushRepositoryIds: () =>
        readPushRepositoryIds(repo, { repoPath, branchName, connectionId, localGitOptions })
    })
    if (raw) {
      const hideOnDefaultBranch = await shouldHideNonOpenReviewOnDefaultBranch({
        state: mapAzureDevOpsPullRequestState(raw),
        reviewNumber: raw.pullRequestId ?? null,
        linkedReviewNumber: linkedPRNumber,
        branchName,
        repoPath,
        connectionId,
        localGitOptions
      })
      if (
        !hideOnDefaultBranch &&
        !(await isStaleCompletedPullRequest({
          raw,
          linkedPRNumber,
          repo,
          pullRequestsPath,
          repoPath,
          connectionId,
          localGitOptions,
          currentHeadOid: options.currentHeadOid,
          userRefresh: options.userRefresh
        }))
      ) {
        if (!raw.isUnverifiedFork) {
          return normalizePullRequest(repo, repository.idOrName, repository.webBaseUrl, raw)
        }
        hasUnverifiedFork = true
      }
    }
  }

  const linked =
    typeof linkedPRNumber === 'number'
      ? await requestAzureDevOpsJson<RawAzureDevOpsPullRequest>(
          repo,
          `${pullRequestsPath}/${encodePathSegment(String(linkedPRNumber))}`,
          { allowNotFound: true },
          throwOnFailure
        )
      : null
  if (linked) {
    return normalizePullRequest(repo, repository.idOrName, repository.webBaseUrl, linked)
  }
  if (hasUnverifiedFork && throwOnFailure) {
    throw new Error('Cannot establish the branch review source')
  }
  return null
}

/** Preserve lookup failures so creation preflight can report review state as unavailable. */
export function getAzureDevOpsPullRequestForBranchOrThrow(
  repoPath: string,
  branch: string,
  linkedPRNumber?: number | null,
  connectionId?: string | null,
  options: AzureDevOpsBranchLookupOptions = {}
): Promise<AzureDevOpsPullRequestInfo | null> {
  return getAzureDevOpsPullRequestForBranch(
    repoPath,
    branch,
    linkedPRNumber,
    connectionId,
    options,
    true
  )
}

export async function getAzureDevOpsRepoSlug(
  repoPath: string,
  connectionId?: string | null,
  options: hostedGit.HostedReviewExecutionOptions = {}
): Promise<AzureDevOpsRepoRef | null> {
  return getAzureDevOpsRepoRef(
    repoPath,
    connectionId,
    hostedGit.getHostedReviewLocalGitOptions(options)
  )
}
