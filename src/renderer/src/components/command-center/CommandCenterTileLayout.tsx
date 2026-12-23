import type { CommandCenterTile } from './CommandCenterView'
import { CommandCenterProjectBand } from './CommandCenterProjectBand'
import type { CommandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'

export function CommandCenterTileLayout({
  groups: layoutGroups,
  columns,
  groupedColumns,
  groupedManual,
  layout,
  collapsed,
  tileHeight,
  renderTile
}: {
  groups: [string, CommandCenterTile[]][]
  columns: number
  groupedColumns: boolean
  groupedManual: boolean
  layout: CommandCenterPresentation['layout']
  collapsed: ReadonlySet<string>
  tileHeight: number
  renderTile: (
    session: CommandCenterTile,
    height: number,
    strip: boolean,
    grouped: boolean
  ) => React.ReactNode
}) {
  return (
    <div data-command-center-tiles="" className={groupedColumns ? 'flex gap-3' : 'space-y-3'}>
      {layoutGroups.map(([key, group]) => {
        const buckets = Array.from(
          { length: groupedColumns ? Math.max(1, group.length) : columns },
          (): CommandCenterTile[] => []
        )
        group.forEach((session, index) => buckets[index % buckets.length].push(session))
        const strips = buckets.map(
          (items) =>
            layout === 'auto-columns' && items.length > 0 && items.every((s) => collapsed.has(s.id))
        )
        const expandedColumns = strips.filter((strip) => !strip).length
        const minimumGroupWidth =
          (strips.length - expandedColumns) * 48 +
          expandedColumns * 320 +
          Math.max(0, buckets.length - 1) * 8 +
          10
        const columnOrder = buckets
          .map((_, column) => column)
          .sort((a, b) => Number(strips[b]) - Number(strips[a]))
        return (
          <section
            key={key}
            className={
              groupedColumns
                ? 'min-w-0 shrink-0 rounded-lg border border-border bg-card/30'
                : 'min-w-0'
            }
            style={
              groupedColumns
                ? {
                    flexGrow: expandedColumns,
                    flexBasis: minimumGroupWidth,
                    minWidth: minimumGroupWidth
                  }
                : undefined
            }
            aria-label={
              groupedManual ? (group[0].repo?.displayName ?? group[0].projectName) : undefined
            }
          >
            {groupedColumns && group[0] && (
              <CommandCenterProjectBand sessions={group} compact={expandedColumns === 0} />
            )}
            <div
              className={groupedColumns ? 'grid gap-2 px-1 pb-1' : 'grid gap-3'}
              style={{
                gridTemplateColumns: columnOrder
                  .map((column) =>
                    strips[column]
                      ? '48px'
                      : layout === 'manual' || layout === 'auto-columns'
                        ? 'minmax(320px, 1fr)'
                        : 'minmax(0, 1fr)'
                  )
                  .join(' ')
              }}
            >
              {columnOrder.map((column) => (
                <div key={column} className="flex min-w-0 flex-col gap-3">
                  {buckets[column].map((session) =>
                    renderTile(
                      session,
                      tileHeight - (groupedColumns ? 44 : 0),
                      strips[column],
                      groupedColumns
                    )
                  )}
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
