import { agentChatPermissionModes } from '../agent-launch/permissions/agent-chat-permission-support'
import type { Snapshot } from './model'

export const reviewPermissionModes = ['ask', 'auto', 'full-access'] as const
export type ReviewPermissionMode = (typeof reviewPermissionModes)[number]

export function supportedReviewPermissionModes(agent: string): ReviewPermissionMode[] {
  const modes = agentChatPermissionModes(agent)?.modes
  return reviewPermissionModes.filter((mode) => modes?.includes(mode))
}

export function reviewPermissionMode(
  agent: string,
  configured?: ReviewPermissionMode
): ReviewPermissionMode {
  const supported = supportedReviewPermissionModes(agent)
  return configured
    ? supported.includes(configured)
      ? configured
      : 'ask'
    : supported.includes('auto')
      ? 'auto'
      : 'ask'
}

export function automaticReviewPermissionMode(
  data: Pick<Snapshot, 'recipes'>,
  project: string,
  agent: string
): ReviewPermissionMode {
  const recipe = project
    ? data.recipes.find(
        (row) => row.project === project && row.action.id === 'review' && row.action.agent === agent
      )?.action
    : undefined
  return reviewPermissionMode(agent, recipe?.permissionMode)
}
