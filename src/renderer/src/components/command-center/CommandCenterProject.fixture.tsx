import { useState } from 'react'
import { checkCommandCenterHeaderDragRegions } from './command-center-view-preview-fixtures'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { commandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'
import { CommandCenterView, type CommandCenterTerminalTile } from './CommandCenterView'
import { TitlebarLeftControls } from '@/app-shell/chrome/TitlebarLeftControls'
import { useAppChromeLayout } from '@/app-shell/chrome/use-app-chrome-layout'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'

const baseTile: CommandCenterTerminalTile = {
  id: 'local',
  ownerId: 'local',
  route: { target: { kind: 'local' }, at: 'local' },
  previewPtyId: 'local',
  available: true,
  repoId: 'orca',
  projectName: 'Orca',
  hostLabel: 'Local Mac',
  terminal: {
    handle: 'terminal-1',
    ptyId: 'local',
    incarnationId: 'generation-1',
    worktreeId: 'workspace-1',
    worktreePath: '/projects/orca',
    branch: 'main',
    tabId: 'tab-1',
    leafId: 'leaf',
    title: 'Local project session',
    connected: true,
    writable: true,
    lastOutputAt: null,
    preview: ''
  }
}

function ProjectCenter() {
  const [header, setHeader] = useState<HTMLDivElement | null>(null)
  return (
    <div className="flex h-[420px] flex-col">
      <div ref={setHeader} className="titlebar" />
      <CommandCenterView
        headerTarget={header}
        sessions={[
          baseTile,
          {
            ...baseTile,
            id: 'routed',
            ownerId: 'ssh:bridge',
            projectOwnerId: 'local',
            terminal: { ...baseTile.terminal, title: 'Routed project session' }
          },
          { ...baseTile, id: 'other', repoId: 'other', projectName: 'Other project' },
          { ...baseTile, id: 'remote', ownerId: 'ssh:test', hostLabel: 'Remote' }
        ]}
        projectScope={{ repoId: 'orca', hostId: 'local' }}
        projectName="Orca"
        presentation={commandCenterPresentation({ project: 'other', host: 'ssh:test' })}
        onChange={() => {}}
        onRefresh={() => {}}
        refreshing={false}
        onOpen={() => {}}
        onRename={() => {}}
        onEnd={() => {}}
        collapsed={new Set()}
        onCollapse={() => {}}
        renderTerminal={() => <div className="flex-1 bg-background" />}
      />
    </div>
  )
}

export const scoped = defineFixture({
  width: 760,
  render: () => <ProjectCenter />,
  interact(frame) {
    checkCommandCenterHeaderDragRegions(frame)
    const tiles = [...frame.querySelectorAll('[data-command-center-tile]')]
    if (
      tiles.length !== 2 ||
      !tiles.some((tile) => tile.getAttribute('aria-label') === 'Orca · Local project session') ||
      !tiles.some((tile) => tile.getAttribute('aria-label') === 'Orca · Routed project session')
    ) {
      throw new Error('Project Command Center must follow the project and its catalog host')
    }
  }
})

function WorkspaceToolbar() {
  const layout = useAppChromeLayout()
  return (
    <ConfirmationDialogProvider>
      <div className="titlebar">
        <TitlebarLeftControls layout={layout} />
      </div>
    </ConfirmationDialogProvider>
  )
}

export const workspaceToolbar = defineFixture({
  width: 760,
  store: {
    activeView: 'terminal',
    activeRepoId: 'orca',
    activeWorktreeId: 'orca::/projects/orca',
    activeWorkspaceExecutionHostId: 'local',
    repos: [{ id: 'orca', path: '/projects/orca', displayName: 'Orca', badgeColor: '', addedAt: 1 }]
  },
  render: () => <WorkspaceToolbar />,
  interact(frame) {
    const buttons = [...frame.querySelectorAll('button')]
    const toggle = buttons.findIndex(
      (button) => button.getAttribute('aria-label') === 'Toggle sidebar'
    )
    const project = buttons.findIndex(
      (button) => button.getAttribute('aria-label') === 'Open Project Command Center'
    )
    const back = buttons.findIndex((button) => button.getAttribute('aria-label') === 'Go back')
    if (toggle === -1 || project !== toggle + 1 || back !== project + 1) {
      throw new Error('Project Command Center must sit between the sidebar toggle and Back')
    }
  }
})
