import { useAppStoreKey } from '@/store/use-app-store-keys'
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
  const icon = useAppStoreKey('settings', (settings) =>
    page === 'agent-dashboard' ? settings?.agentDashboardIcon : settings?.commandCenterIcon
  )
  const color = useAppStoreKey('settings', (settings) =>
    page === 'agent-dashboard' ? settings?.agentDashboardColor : settings?.commandCenterColor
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
