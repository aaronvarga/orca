import type { AppState } from '@/store/types'
import type { CommandCenterSession } from '@/lib/terminal-inventory/terminal-inventory-state'
import { getRepoExecutionHostId } from '../../../../shared/execution-host/execution-host'

export function commandCenterTerminalProject(
  session: CommandCenterSession,
  repos: AppState['repos'],
  groups: AppState['projectGroups'],
  registry: AppState['runtimeEnvironments']
) {
  const projectGroup = groups.find(
    (group) =>
      group.id === session.projectGroupId &&
      getRepoExecutionHostId(group) === (session.projectOwnerId ?? session.ownerId)
  )
  return {
    repo: repos.find(
      (r) =>
        r.id === session.repoId &&
        getRepoExecutionHostId(r) === (session.projectOwnerId ?? session.ownerId)
    ),
    projectName: projectGroup?.name,
    projectColor: projectGroup?.color,
    projectIcon: projectGroup?.repoIcon,
    hostLabel:
      session.route.target.kind === 'environment'
        ? (registry.find(
            (r) =>
              session.route.target.kind === 'environment' &&
              r.id === session.route.target.environmentId
          )?.name ?? session.ownerId)
        : session.ownerId
  }
}
