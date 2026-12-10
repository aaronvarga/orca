import type { TabGroupLayoutNode } from './tab-types'

export type ProjectTabArrangement = {
  columns: number
  rows: number
  mode: 'auto-grid' | 'auto-columns' | 'manual'
  tabSets: string[][]
}

export function arrangeTabGroups(
  groups: readonly { id: string; tabOrder: string[] }[],
  tabIds: ReadonlySet<string>,
  columns: number,
  rows: number,
  mintId: () => string,
  tabSets: readonly string[][] = []
): { groups: { id: string; tabOrder: string[] }[]; layout: TabGroupLayoutNode } | null {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) {
    return null
  }
  const bundles = new Map<string, readonly string[]>()
  for (const ids of tabSets) {
    if (ids.some((id) => !tabIds.has(id) || bundles.has(id)) || new Set(ids).size !== ids.length) {
      return null
    }
    ids.forEach((id) => bundles.set(id, ids))
  }
  const order = groups.flatMap((group) => group.tabOrder).filter((id) => tabIds.has(id))
  if (!order.length) {
    return null
  }
  const placed = new Set<string>()
  const units = order.flatMap((id) => {
    if (placed.has(id)) {
      return []
    }
    const unit = bundles.get(id) ?? [id]
    unit.forEach((member) => placed.add(member))
    return [unit]
  })
  const hidden = groups
    .map((group) => ({ ...group, tabOrder: group.tabOrder.filter((id) => !tabIds.has(id)) }))
    .filter((group) => group.tabOrder.length > 0)
  const hiddenIds = new Set(hidden.map((group) => group.id))
  const reusable = groups.filter((group) => !hiddenIds.has(group.id))
  const arranged: { id: string; tabOrder: string[] }[] = Array.from(
    { length: Math.min(units.length, columns * rows) },
    (_, index) => ({
      id: reusable[index]?.id ?? mintId(),
      tabOrder: []
    })
  )
  units.forEach((ids, index) => arranged[index % arranged.length].tabOrder.push(...ids))
  const join = (
    nodes: TabGroupLayoutNode[],
    direction: 'horizontal' | 'vertical'
  ): TabGroupLayoutNode => {
    if (nodes.length === 1) {
      return nodes[0]
    }
    return {
      type: 'split',
      direction,
      ratio: 1 / nodes.length,
      first: nodes[0],
      second: join(nodes.slice(1), direction)
    }
  }
  const rowTrees: TabGroupLayoutNode[] = []
  for (let index = 0; index < arranged.length; index += columns) {
    rowTrees.push(
      join(
        arranged.slice(index, index + columns).map((group) => ({
          type: 'leaf',
          groupId: group.id
        })),
        'horizontal'
      )
    )
  }
  const visible = join(rowTrees, 'vertical')
  const layout = hidden.length
    ? join(
        [
          visible,
          ...hidden.map((group): TabGroupLayoutNode => ({
            type: 'leaf',
            groupId: group.id
          }))
        ],
        'horizontal'
      )
    : visible
  return { groups: [...arranged, ...hidden], layout }
}

export function arrangeGroupLeaves(
  ids: readonly string[],
  columns: number
): TabGroupLayoutNode | null {
  return (
    arrangeTabGroups(
      ids.map((id) => ({ id, tabOrder: [id] })),
      new Set(ids),
      columns,
      Math.ceil(ids.length / columns),
      () => ''
    )?.layout ?? null
  )
}
