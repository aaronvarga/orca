import { useRepoIconArtworkCenter } from './use-repo-icon-artwork-center'
import { resolveRepoIconColors } from '../../../../shared/repository/appearance/repo-icon-colors'
import React from 'react'
import {
  Bot,
  Box,
  Braces,
  Briefcase,
  Building2,
  Code2,
  Cpu,
  Database,
  Folder,
  Gauge,
  Globe,
  House,
  Grid2X2,
  LayoutDashboard,
  Layers,
  Package,
  Palette,
  Rocket,
  Server,
  // `Shapes` is lucide-react's own export name; exempted in config/oxlint-anti-slop.json.
  Shapes,
  Sparkles,
  SquareTerminal,
  Wrench,
  type LucideIcon
} from 'lucide-react'
import type { RepoIcon } from '../../../../shared/repository/appearance/repo-icon'
import { cn } from '@/lib/class-names'
import { monogramFontScale } from '../../../../shared/repository/appearance/repo-monogram'
import { translate } from '@/i18n/i18n'
import { createLocalizedCatalog } from '@/i18n/localized-catalog'

export const getRepoLucideIconOptions = createLocalizedCatalog(() => [
  {
    name: 'LayoutDashboard',
    label: translate('dashboard.sidebar.dashboardLabel', 'Agent Dashboard'),
    icon: LayoutDashboard
  },
  {
    name: 'Grid2X2',
    label: translate('commandCenter.title', 'Command Center'),
    icon: Grid2X2
  },
  {
    name: 'Folder',
    label: translate('auto.components.repo.repo.icon.bed2674f9d', 'Folder'),
    icon: Folder
  },
  {
    name: 'Code2',
    label: translate('auto.components.repo.repo.icon.65b437c381', 'Code'),
    icon: Code2
  },
  {
    name: 'SquareTerminal',
    label: translate('auto.components.repo.repo.icon.3eba7387ab', 'Terminal'),
    icon: SquareTerminal
  },
  {
    name: 'Bot',
    label: translate('auto.components.repo.repo.icon.07012dc113', 'Agent'),
    icon: Bot
  },
  {
    name: 'Package',
    label: translate('auto.components.repo.repo.icon.787490e9bd', 'Package'),
    icon: Package
  },
  {
    name: 'Database',
    label: translate('auto.components.repo.repo.icon.477b28c948', 'Database'),
    icon: Database
  },
  {
    name: 'Globe',
    label: translate('auto.components.repo.repo.icon.3c5a593bc8', 'Web'),
    icon: Globe
  },
  {
    name: 'Server',
    label: translate('auto.components.repo.repo.icon.d37b4e2641', 'Server'),
    icon: Server
  },
  {
    name: 'Cpu',
    label: translate('auto.components.repo.repo.icon.b5fac337aa', 'Compute'),
    icon: Cpu
  },
  {
    name: 'Layers',
    label: translate('auto.components.repo.repo.icon.70bef15d40', 'Layers'),
    icon: Layers
  },
  {
    name: 'Braces',
    label: translate('auto.components.repo.repo.icon.31826b712e', 'API'),
    icon: Braces
  },
  {
    name: 'Rocket',
    label: translate('auto.components.repo.repo.icon.ecf63ec3ef', 'Launch'),
    icon: Rocket
  },
  {
    name: 'Wrench',
    label: translate('auto.components.repo.repo.icon.febfbe0cd5', 'Tools'),
    icon: Wrench
  },
  {
    name: 'Briefcase',
    label: translate('auto.components.repo.repo.icon.4ab9433660', 'Work'),
    icon: Briefcase
  },
  {
    name: 'Building2',
    label: translate('auto.components.repo.repo.icon.c4fd14299d', 'Company'),
    icon: Building2
  },
  {
    name: 'Palette',
    label: translate('auto.components.repo.repo.icon.d202c659a3', 'Design'),
    icon: Palette
  },
  {
    name: 'Gauge',
    label: translate('auto.components.repo.repo.icon.137bdb1856', 'Metrics'),
    icon: Gauge
  },
  {
    name: 'Sparkles',
    label: translate('auto.components.repo.repo.icon.b1b8d99fc4', 'AI'),
    icon: Sparkles
  },
  {
    name: 'Shapes',
    label: translate('auto.components.repo.repo.icon.857977b901', 'Shapes'),
    icon: Shapes
  },
  { name: 'Box', label: translate('auto.components.repo.repo.icon.0ad395d475', 'Box'), icon: Box }
])

export function getRepoLucideIcon(name: string | null | undefined): LucideIcon {
  // The seeded home-folder mark is omitted from the picker.
  if (name === 'House') {
    return House
  }
  return getRepoLucideIconOptions().find((option) => option.name === name)?.icon ?? Folder
}

export function RepoIconGlyph({
  repoIcon,
  className,
  iconClassName,
  color,
  centerArtwork = false
}: {
  repoIcon: RepoIcon | null | undefined
  className?: string
  iconClassName?: string
  color?: string
  centerArtwork?: boolean
}): React.JSX.Element {
  const imageSrc = repoIcon?.type === 'image' && repoIcon.source !== 'symbol' ? repoIcon.src : null
  const symbolSrc = repoIcon?.type === 'image' && repoIcon.source === 'symbol' ? repoIcon.src : null
  const artwork = useRepoIconArtworkCenter(symbolSrc, centerArtwork)
  // shortcut: standard ICNS padding; trim alpha bounds if custom artwork needs a different inset.
  const paddedAppIcon =
    repoIcon?.type === 'image' &&
    repoIcon.source === 'upload' &&
    /\.icns$/i.test(repoIcon.label ?? '')
  const { background, foreground } = resolveRepoIconColors(color)
  const squareStyle = { backgroundColor: background, color: foreground }
  // Private GHES avatars may require cookies; track failed URLs without hiding later replacement icons.
  const [failedImageSrc, setFailedImageSrc] = React.useState<string | null>(null)

  if (imageSrc !== null && failedImageSrc !== imageSrc) {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center overflow-hidden rounded-[4px]',
          className
        )}
      >
        <img
          src={imageSrc}
          alt=""
          // Keep in step with MobileRepoIcon's radii.mark.
          className={cn(
            'size-full rounded-[4px] object-contain',
            paddedAppIcon && 'scale-120',
            iconClassName
          )}
          draggable={false}
          onError={() => setFailedImageSrc(imageSrc)}
        />
      </span>
    )
  }

  if (repoIcon?.type === 'letters') {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center overflow-hidden rounded-[22%] font-semibold leading-none [container-type:size]',
          className,
          iconClassName
        )}
        style={squareStyle}
        aria-hidden="true"
      >
        {/* Why: container units scale the letters with the mark, from 16px sidebar chips to 40px tiles. */}
        <span style={{ fontSize: `${(monogramFontScale(repoIcon.text) * 100).toFixed(1)}cqh` }}>
          {repoIcon.text}
        </span>
      </span>
    )
  }

  if (symbolSrc) {
    return (
      <span
        className={cn('inline-flex items-center justify-center rounded-[4px]', className)}
        style={squareStyle}
      >
        <span
          className={cn('size-full bg-current', iconClassName)}
          style={{
            maskImage: `url("${symbolSrc}")`,
            maskSize: 'contain',
            maskRepeat: 'no-repeat',
            maskPosition: 'center',
            transform: artwork.maskTransform
          }}
        />
      </span>
    )
  }
  if (repoIcon?.type === 'emoji') {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-[4px] leading-none',
          className
        )}
        style={squareStyle}
        aria-hidden="true"
      >
        <span className={cn('inline-flex items-center justify-center text-[0.9em]', iconClassName)}>
          {repoIcon.emoji}
        </span>
      </span>
    )
  }

  const Icon = getRepoLucideIcon(repoIcon?.type === 'lucide' ? repoIcon.name : 'Folder')
  return (
    <span
      className={cn('inline-flex items-center justify-center rounded-[4px]', className)}
      style={squareStyle}
    >
      {React.createElement(Icon, {
        ref: artwork.svgRef,
        className: iconClassName,
        style: {
          maxWidth: centerArtwork ? '66.666667%' : '65%',
          maxHeight: centerArtwork ? '66.666667%' : '65%'
        }
      })}
    </span>
  )
}
