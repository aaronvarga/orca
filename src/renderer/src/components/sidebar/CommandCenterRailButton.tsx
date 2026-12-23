import { appStoreActions } from '@/store/actions'
import { useState } from 'react'
import { toast } from 'sonner'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { RailButton } from './ProjectRailButton'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useTranslate } from '@/i18n/use-translate'
import { toggleAgentDashboardFromShortcut } from '@/hooks/app-commands/agent-dashboard-command'
import type { CommandCenterProjectOption } from '../command-center/command-center-filter-options'
import { CommandCenterViewMenu } from '../command-center/CommandCenterViewMenu'
import { CommandCenterIcon } from './CommandCenterIcon'
import { Button } from '@/components/ui/button'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { RepositoryIconColorSection } from '../settings/repository/identity/RepositoryIconColorSection'
import { RepositoryIconTabs } from '../settings/repository/identity/RepositoryIconTabs'
import { sanitizeRepoIcon, type RepoIcon } from '../../../../shared/repository/appearance/repo-icon'

const EMPTY_HOSTS: [string, string][] = []
const EMPTY_PROJECTS: CommandCenterProjectOption[] = []

export function CommandCenterRailButton({
  page = 'command-center',
  projects = EMPTY_PROJECTS,
  hosts = EMPTY_HOSTS
}: {
  page?: 'command-center' | 'agent-dashboard'
  projects?: CommandCenterProjectOption[]
  hosts?: [string, string][]
}) {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const [pickerEpoch, setPickerEpoch] = useState(0)
  const dashboard = page === 'agent-dashboard'
  const iconKey = dashboard ? 'agentDashboardIcon' : 'commandCenterIcon'
  const colorKey = dashboard ? 'agentDashboardColor' : 'commandCenterColor'
  const title = dashboard
    ? t('dashboard.sidebar.dashboardLabel', 'Agent Dashboard')
    : t('commandCenter.title', 'Command Center')
  const active = useAppStoreKey('activeView', (view) => view === page)
  const disabled = useAppStoreKey('activeView', (view) => dashboard && view === 'settings')
  const icon = useAppStoreKey('settings', (settings) => settings?.[iconKey])
  const color = useAppStoreKey('settings', (settings) => settings?.[colorKey])
  const presentation = useAppStoreKey('commandCenterPresentation')
  const openCommandCenter = appStoreActions.openCommandCenter
  const updateSettings = appStoreActions.updateSettingsOrThrow
  const safeIcon = sanitizeRepoIcon(icon)
  const save = (
    updates: Partial<
      Pick<
        GlobalSettings,
        'commandCenterIcon' | 'commandCenterColor' | 'agentDashboardIcon' | 'agentDashboardColor'
      >
    >
  ) => {
    void updateSettings(updates).catch(() => {
      toast.error(
        dashboard
          ? t('dashboard.iconSaveFailed', 'Could not save Agent Dashboard appearance.')
          : t('commandCenter.iconSaveFailed', 'Could not save Command Center appearance.')
      )
    })
  }
  const setIcon = (commandCenterIcon: RepoIcon | null) => {
    save({ [iconKey]: commandCenterIcon })
  }
  const railButton = (
    <RailButton
      label={title}
      disabled={disabled}
      active={active}
      tooltipDisabled={!dashboard}
      onClick={() =>
        dashboard
          ? toggleAgentDashboardFromShortcut(useAppStore.getState(), () => {
              void window.api.dashboard.openPopout()
            })
          : openCommandCenter()
      }
    >
      <CommandCenterIcon page={page} />
    </RailButton>
  )
  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger>
          {dashboard ? (
            railButton
          ) : (
            <CommandCenterViewMenu
              presentation={presentation}
              projectScoped={false}
              onChange={appStoreActions.setCommandCenterPresentation}
              projects={projects}
              hosts={hosts}
              hoverTrigger={railButton}
            />
          )}
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={() => setOpen(true)}>
            {t('commandCenter.customizeIcon', 'Customize icon and color…')}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <RepositoryIconColorSection
            badgeColor={color}
            onBadgeColorChange={(commandCenterColor) => save({ [colorKey]: commandCenterColor })}
          />
          <RepositoryIconTabs
            key={pickerEpoch}
            initialTab={
              safeIcon?.type === 'emoji'
                ? 'emoji'
                : safeIcon?.type === 'image' && safeIcon.source !== 'symbol'
                  ? 'avatar'
                  : 'icon'
            }
            selectedLucideName={safeIcon?.type === 'lucide' ? safeIcon.name : null}
            selectedEmoji={safeIcon?.type === 'emoji' ? safeIcon.emoji : ''}
            selectedSymbolName={
              safeIcon?.type === 'image' && safeIcon.source === 'symbol' ? safeIcon.label : null
            }
            loadingGitHub={false}
            onSetIcon={setIcon}
          />
          <Button
            variant="ghost"
            onClick={() => {
              setPickerEpoch((current) => current + 1)
              save({ [iconKey]: null, [colorKey]: '' })
            }}
          >
            {t('auto.components.settings.RepositoryIconPicker.549d126081', 'Reset')}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
