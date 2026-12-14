import { useAppStore } from '@/store'
import { RepoIconGlyph } from '@/components/repo/repo-icon'
import { sanitizeRepoIcon } from '../../../../shared/repository/appearance/repo-icon'
import { normalizeRepoBadgeColor } from '../../../../shared/repository/appearance/repo-badge-color'

export function CommandCenterIcon({
  page = 'command-center',
  className = 'size-6 text-xl',
  iconClassName = 'size-6'
}: {
  page?: 'command-center' | 'agent-dashboard'
  className?: string
  iconClassName?: string
}) {
  const icon = useAppStore((state) =>
    page === 'agent-dashboard'
      ? state.settings?.agentDashboardIcon
      : state.settings?.commandCenterIcon
  )
  const color = useAppStore((state) =>
    page === 'agent-dashboard'
      ? state.settings?.agentDashboardColor
      : state.settings?.commandCenterColor
  )
  return (
    <RepoIconGlyph
      centerArtwork
      repoIcon={
        sanitizeRepoIcon(icon) ?? {
          type: 'lucide',
          name: page === 'agent-dashboard' ? 'LayoutDashboard' : 'Grid2X2'
        }
      }
      color={normalizeRepoBadgeColor(color) ?? undefined}
      className={className}
      iconClassName={iconClassName}
    />
  )
}
