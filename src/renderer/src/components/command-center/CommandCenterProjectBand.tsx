import { cn } from '@/lib/class-names'
import { RepoIconGlyph } from '@/components/repo/repo-icon'
import { normalizeRepoBadgeColor } from '../../../../shared/repository/appearance/repo-badge-color'
import type { CommandCenterTile } from './CommandCenterView'

export function CommandCenterProjectBand({
  sessions,
  compact
}: {
  sessions: CommandCenterTile[]
  compact: boolean
}) {
  const session = sessions[0]
  const color = normalizeRepoBadgeColor(session.repo?.badgeColor ?? session.projectColor)
  const branches = [...new Set(sessions.map((item) => item.branch).filter(Boolean))]
  return (
    <div
      className={cn(
        'mb-2 flex h-[30px] min-w-0 items-center gap-2 rounded-t-md border-b-2 border-border bg-muted px-2 text-xs',
        compact && 'justify-center gap-0 px-1'
      )}
      style={
        color
          ? {
              backgroundColor: `color-mix(in srgb, ${color} 25%, var(--card))`,
              borderBottomColor: color
            }
          : undefined
      }
    >
      <RepoIconGlyph
        repoIcon={session.repo?.repoIcon ?? session.projectIcon}
        color={color ?? undefined}
        className="size-5"
        iconClassName="size-5"
      />
      <span className={compact ? 'sr-only' : 'truncate font-semibold'}>
        {session.repo?.displayName ?? session.projectName ?? session.repoId}
      </span>
      {!compact && <span className="truncate text-muted-foreground">{branches.join(' · ')}</span>}
    </div>
  )
}
