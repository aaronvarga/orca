// The sidebar's project-group tree: which groups and projects show, in what order and depth.
// The desktop sidebar and the paired phone both list through this walk.
import type { ProjectGroup } from '../../project/groups/project-group-types'
import type { ProjectSectionEntry, ProjectSectionRepo } from './project-section-grouping'
import type { Repo } from '../../repository/repo-types'
import type { ProjectOrderBy } from '../../ui-chrome/ui-chrome-types'
import {
  getDistinctProjectGroups,
  getEffectiveProjectGroupManualRank
} from '../../project/groups/project-groups'
import {
  compareRecentRank,
  createRecentRankLookup,
  withRepoSectionDisplayLabels,
  type ActivityItem
} from './project-section-order'
import { compareRootProjectEntries } from './root-project-order'
import { compareCodePoints, compareSidebarText } from '../sorting/text-order'

type GroupedProjectEntry = ProjectSectionEntry<
  ActivityItem,
  ProjectSectionRepo & Partial<Pick<Repo, 'projectGroupId' | 'projectGroupOrder'>>
>

export type ProjectGroupTreeVisitor<V extends GroupedProjectEntry> = {
  /** Lists a group header; returns whether its contents follow (false when collapsed). */
  group: (group: ProjectGroup, depth: number, count: number) => boolean
  projects: (entries: [string, V][], depth: number) => void
}

export function walkProjectGroupTree<V extends GroupedProjectEntry>(
  args: {
    entries: readonly [string, V][]
    projectGroups: readonly ProjectGroup[]
    /** Folder workspaces per group; they count toward its header. */
    folderCountByGroupId: ReadonlyMap<string, number>
    hideEmptyGroups?: boolean
    projectOrderBy: ProjectOrderBy
    repoOrder: ReadonlyMap<string, number> | undefined
  },
  visit: ProjectGroupTreeVisitor<V>
): void {
  const {
    entries,
    projectGroups,
    folderCountByGroupId,
    hideEmptyGroups,
    projectOrderBy,
    repoOrder
  } = args

  const groupByProjectGroupId = new Map<string | null, [string, V][]>()
  for (const entry of entries) {
    const projectGroupId = entry[1].repo?.projectGroupId ?? null
    const list = groupByProjectGroupId.get(projectGroupId) ?? []
    list.push(entry)
    groupByProjectGroupId.set(projectGroupId, list)
  }

  const sortRepoEntriesWithinGroup = (list: [string, V][]): [string, V][] => {
    if (projectOrderBy === 'recent') {
      if (list.length < 2) {
        return [...list]
      }
      const getRecentRank = createRecentRankLookup<[string, V]>()
      return [...list].sort((left, right) =>
        compareRecentRank(getRecentRank(left), getRecentRank(right))
      )
    }
    // Use projectGroupOrder with repoOrder fallback so drag midpoint ranks match rendered order.
    return [...list].sort((left, right) => {
      const leftRank = getEffectiveProjectGroupManualRank(left[1].repo, repoOrder)
      const rightRank = getEffectiveProjectGroupManualRank(right[1].repo, repoOrder)
      return leftRank - rightRank
    })
  }

  const projectGroupsById = new Map(projectGroups.map((group) => [group.id, group]))
  const childGroupsByParentId = new Map<string | null, ProjectGroup[]>()
  // Why distinct: membership is id-keyed, so a same-id copy's header would sit empty (#30045).
  for (const group of getDistinctProjectGroups(projectGroups)) {
    const parentId =
      group.parentGroupId && projectGroupsById.has(group.parentGroupId) ? group.parentGroupId : null
    const children = childGroupsByParentId.get(parentId) ?? []
    children.push(group)
    childGroupsByParentId.set(parentId, children)
  }
  for (const groups of childGroupsByParentId.values()) {
    groups.sort(
      (left, right) =>
        left.tabOrder - right.tabOrder ||
        compareSidebarText(left.name, right.name) ||
        compareCodePoints(left.executionHostId ?? '', right.executionHostId ?? '') ||
        compareCodePoints(left.id, right.id)
    )
  }

  const subtreeCountByGroupId = new Map<string, number>()
  const getProjectGroupSubtreeCount = (groupId: string): number => {
    const cached = subtreeCountByGroupId.get(groupId)
    if (cached !== undefined) {
      return cached
    }
    // Seed before recursing so a malformed parent cycle cannot loop forever.
    subtreeCountByGroupId.set(groupId, 0)
    const directCount = groupByProjectGroupId.get(groupId)?.length ?? 0
    const folderWorkspaceCount = folderCountByGroupId.get(groupId) ?? 0
    const children = childGroupsByParentId.get(groupId) ?? []
    const total = children.reduce(
      (count, child) => count + getProjectGroupSubtreeCount(child.id),
      directCount + folderWorkspaceCount
    )
    subtreeCountByGroupId.set(groupId, total)
    return total
  }

  const walkProjectGroup = (projectGroup: ProjectGroup, depth: number): void => {
    const count = getProjectGroupSubtreeCount(projectGroup.id)
    if (projectGroup.hiddenAt || (hideEmptyGroups && count === 0)) {
