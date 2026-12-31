import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'
import { defineFixture } from '../../component-fixtures/component-fixture'
import ProjectRail from './ProjectRail'
import { RailButton } from './ProjectRailButton'
import { RepoIconGlyph } from '@/components/repo/repo-icon'
import type { ProjectRailStatus } from '@/lib/terminal-inventory/project-rail-status'
import type { Repo } from '#shared/repository/repo-types'
import { useAppStore } from '@/store'
import { getDefaultSettings } from '#shared/orca-profiles/constants'

const repos: Repo[] = [
  {
    id: 'orca',
    displayName: 'Orca',
    path: '/projects/orca',
    badgeColor: '',
    addedAt: 1,
    repoIcon: { type: 'lucide', name: 'Code2' }
  },
  {
    id: 'loadmanager',
    displayName: 'LoadManager',
    path: '/projects/loadmanager',
    badgeColor: '',
    addedAt: 2,
    repoIcon: { type: 'lucide', name: 'Package' }
  },
  {
    id: 'folder',
    displayName: 'Notes',
    path: '/projects/notes',
    kind: 'folder',
    badgeColor: '',
    addedAt: 3,
    repoIcon: { type: 'lucide', name: 'Folder' }
  }
]
export const collapsed = defineFixture({
  width: 96,
  store: { repos, sidebarOpen: false, activeView: 'terminal' },
  render: () => (
    <div className="flex h-[768px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  )
})
export const settings = defineFixture({
  width: 96,
  store: { repos, sidebarOpen: true, activeView: 'settings' },
  render: () => (
    <div className="flex h-[768px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  )
})

export const dashboard = defineFixture({
  ...collapsed,
  width: 1000,
  render: () => (
    <div className="flex h-[600px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  ),
  setup: () =>
    useAppStore.setState((state) => ({
      settings: {
        ...getDefaultSettings('/home/fixture'),
        ...state.settings,
        experimentalAgentDashboardPopout: true,
        experimentalAgentDashboardMode: 'in-window'
      }
    }))
})

export const dashboardOpen = defineFixture({
  ...dashboard,
  interact: async (frame) => {
    frame.querySelector<HTMLButtonElement>('[aria-label="Agent Dashboard"]')?.click()
    const state = useAppStore.getState()
    if (state.activeView !== 'agent-dashboard' || state.sidebarOpen) {
      throw new Error(
        'Opening Agent Dashboard must immediately navigate without expanding the list'
      )
    }
  }
})

export const commandCenterAppearance = defineFixture({
  ...dashboard,
  width: 480,
  setup: () => {
    useAppStore.setState((state) => ({
      settings: {
        ...getDefaultSettings('/home/fixture'),
        ...state.settings,
        experimentalAgentDashboardPopout: true,
        commandCenterIcon: { type: 'lucide', name: 'Rocket' },
        commandCenterColor: '#14b8a6',
        agentDashboardIcon: { type: 'lucide', name: 'Bot' }
      },
      updateSettingsOrThrow: async (updates) => {
        useAppStore.setState((state) => ({
          settings: { ...getDefaultSettings('/home/fixture'), ...state.settings, ...updates }
        }))
      }
    }))
  }
})

export const commandCenterAppearanceEditor = defineFixture({
  ...commandCenterAppearance,
  interact: async (frame) => {
    frame
      .querySelector('[aria-label="Command Center"]')
      ?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const customize = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
      (item) => item.textContent === 'Customize icon and color…'
    )
    if (!customize) {
      throw new Error('Command Center appearance action is missing')
    }
    customize.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (!document.querySelector('[role="dialog"]')) {
      throw new Error('Command Center must open its project-style icon and color editor')
    }
  }
})

export const commandCenterAppearanceChanged = defineFixture({
  ...commandCenterAppearance,
  interact: async (frame) => {
    Reflect.set(window.api.shell, 'getProjectSymbolCatalog', async () => null)
    await commandCenterAppearanceEditor.interact?.(frame)
    document.querySelector<HTMLButtonElement>('[aria-label="Use #8b5cf6 repo color"]')?.click()
    Array.from(document.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent === 'Choose icon…')
      ?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    document.querySelector<HTMLButtonElement>('[aria-label="Code"]')?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const settings = useAppStore.getState().settings
    if (
      settings?.commandCenterColor !== '#8b5cf6' ||
      settings.commandCenterIcon?.type !== 'lucide' ||
      settings.commandCenterIcon.name !== 'Code2'
    ) {
      throw new Error(
        'Command Center must apply changes from the shared project appearance controls'
      )
    }
  }
})
export const unavailableMenu = defineFixture({
  width: 420,
  store: { repos, sidebarOpen: false, activeView: 'terminal' },
  render: () => (
    <div className="flex h-[768px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  ),
  interact: async (frame) => {
    const button = frame.querySelector<HTMLButtonElement>('[aria-label="Orca · local"]')
    button?.click()
  }
})

const folderGroup = {
  id: 'clients',
  name: 'Clients',
  parentPath: '/clients',
  parentGroupId: null,
  createdFrom: 'manual' as const,
  tabOrder: 0,
  rootProjectOrder: 3,
  isCollapsed: false,
  color: null,
  createdAt: 1,
  updatedAt: 1
}
export const visibility = defineFixture({
  width: 440,
  store: {
    repos: [repos[0], { ...repos[1], hiddenAt: 1 }, repos[2]],
    projectGroups: [folderGroup],
    sidebarOpen: false
  },
  render: () => (
    <div className="flex h-[768px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  ),
  interact: (frame) => {
    frame
      .querySelector<HTMLButtonElement>('[aria-label="Project visibility"]')
      ?.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })
      )
  }
})
export const folderBrowser = defineFixture({
  width: 440,
  store: { repos, projectGroups: [folderGroup], sidebarOpen: false },
  setup: () => {
    window.api.fs.readDir = async () => [
      { name: 'Acme', isDirectory: true, isSymlink: false },
      { name: 'Tapestry', isDirectory: true, isSymlink: false }
    ]
  },
  render: () => (
    <div className="flex h-[768px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  ),
  interact: (frame) => {
    frame
      .querySelector<HTMLButtonElement>('[aria-label="Clients · local"]')
      ?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  }
})

const indicatorStates: [string, ProjectRailStatus][] = [
  ['Idle', { count: 0, unread: false }],
  ['Sessions', { count: 3, unread: false }],
  ['Working', { count: 2, unread: false, state: 'working' }],
  ['Progress', { count: 1, unread: false, state: 'working', progress: 42 }],
  ['Waiting', { count: 4, unread: false, state: 'waiting' }],
  ['Unread', { count: 1, unread: true, state: 'done' }],
  ['Mixed', { count: 12, unread: true, state: 'blocked' }],
  ['Overflow', { count: 105, unread: true, state: 'working' }]
]
export const indicators = defineFixture({
  width: 220,
  render: () => (
    <div className="flex bg-worktree-sidebar text-sidebar-foreground">
      <div className="flex w-10 shrink-0 flex-col items-center gap-1 py-2">
        {indicatorStates.map(([label, status]) => (
          <RailButton key={label} label={label} status={status} onClick={() => {}}>
            <RepoIconGlyph
              repoIcon={{ type: 'lucide', name: 'Code2' }}
              className="size-6 text-xl"
              iconClassName="size-6"
            />
          </RailButton>
        ))}
      </div>
      <div className="flex flex-col gap-1 px-4 py-2 text-2xs text-muted-foreground">
        {indicatorStates.map(([label]) => (
          <span key={label} className="flex h-8 items-center">
            {label}
          </span>
        ))}
      </div>
    </div>
  )
})

export const folderGroupMenu = defineFixture({
  width: 440,
  store: { repos, projectGroups: [folderGroup], sidebarOpen: false },
  render: () => (
    <div className="flex h-[768px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  ),
  interact: (frame) => {
    frame
      .querySelector<HTMLButtonElement>('[aria-label="Clients · local"]')
      ?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
  }
})

export const dashboardAppearanceChanged = defineFixture({
  ...commandCenterAppearance,
  interact: async (frame) => {
    const command = frame.querySelector<HTMLElement>('[aria-label="Command Center"]')!
    const dashboard = frame.querySelector<HTMLElement>('[aria-label="Agent Dashboard"]')!
    if (
      dashboard.getBoundingClientRect().top <= command.getBoundingClientRect().bottom ||
      dashboard.getBoundingClientRect().top > command.getBoundingClientRect().bottom + 12
    ) {
      throw new Error('Agent Dashboard must be directly below Command Center')
    }
    Reflect.set(window.api.shell, 'getProjectSymbolCatalog', async () => null)
    dashboard.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    await new Promise(requestAnimationFrame)
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
      .find((item) => item.textContent === 'Customize icon and color…')!
      .click()
    await new Promise(requestAnimationFrame)
    document.querySelector<HTMLButtonElement>('[aria-label="Use #8b5cf6 repo color"]')!.click()
    Array.from(document.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent === 'Choose icon…')!
      .click()
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    document.querySelector<HTMLButtonElement>('[aria-label="Code"]')!.click()
    await new Promise(requestAnimationFrame)
    const settings = useAppStore.getState().settings
    if (
      settings?.agentDashboardColor !== '#8b5cf6' ||
      settings.agentDashboardIcon?.type !== 'lucide' ||
      settings.agentDashboardIcon.name !== 'Code2' ||
      settings.commandCenterColor !== '#14b8a6' ||
      settings.commandCenterIcon?.type !== 'lucide' ||
      settings.commandCenterIcon.name !== 'Rocket'
    ) {
      throw new Error('Dashboard appearance must save independently of Command Center')
    }
  }
})
export const projectSettingsMenu = defineFixture({
  ...dashboard,
  interact: async (frame) => {
    frame
      .querySelector('[aria-label="Orca · local"]')!
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    await new Promise(requestAnimationFrame)
    for (
      let i = 0;
      i < 100 &&
      !Array.from(document.querySelectorAll('[role="menuitem"]')).some(
        (item) => item.textContent === 'Project Settings'
      );
      i++
    ) {
      await new Promise(requestAnimationFrame)
    }
    const items = Array.from(document.querySelectorAll('[role="menuitem"]')).filter(
      (item) => item.textContent === 'Project Settings'
    )
    if (items.length !== 1) {
      throw new Error(`Expected one Project Settings menu item, found ${items.length}`)
    }
  }
})

export const alignedIcons = defineFixture({
  ...commandCenterAppearance,
  width: 96,
  interact: (frame) => {
    const labels = ['Command Center', 'Agent Dashboard', 'Orca · local']
    const centers = labels.flatMap((label) => {
      const button = frame.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!
      const rect = button.getBoundingClientRect()
      const icon = button.firstElementChild!.getBoundingClientRect()
      return [rect.x + rect.width / 2, icon.x + icon.width / 2]
    })
    if (new Set(centers).size !== 1) {
      throw new Error(`Rail icons must share one horizontal center: ${centers.join(', ')}`)
    }
    frame.dataset.railIconCenter = String(centers[0])
  }
})
