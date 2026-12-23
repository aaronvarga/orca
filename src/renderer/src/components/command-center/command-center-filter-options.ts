import type { RepoIcon } from '../../../../shared/repository/appearance/repo-icon'
import type { Repo } from '../../../../shared/repository/repo-types'

export type CommandCenterProjectOption = {
  id: string
  label: string
  count: number
  icon?: RepoIcon | null
  color?: string | null
}

export function commandCenterFilterOptions(
  sessions: readonly {
    repoId?: string
    repo?: Repo
    projectName?: string
    projectIcon?: RepoIcon | null
    projectColor?: string | null
    ownerId: string
    hostLabel: string
  }[],
  fallback: string
) {
  const projects = new Map<string, CommandCenterProjectOption>()
  const hosts = new Map<string, string>()
  for (const session of sessions) {
    const id = session.repoId ?? ''
    const existing = projects.get(id)
    projects.set(id, {
      id,
      label: session.repo?.displayName ?? session.projectName ?? session.repoId ?? fallback,
      count: (existing?.count ?? 0) + 1,
      icon: session.repo?.repoIcon ?? session.projectIcon,
      color: session.repo?.badgeColor ?? session.projectColor
    })
    hosts.set(session.ownerId, session.hostLabel)
  }
  return { projects: [...projects.values()], hosts: [...hosts.entries()] }
}
