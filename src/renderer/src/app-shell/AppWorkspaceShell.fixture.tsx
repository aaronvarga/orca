import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { defineFixture } from '../component-fixtures/component-fixture'
import { ConfirmationDialogProvider } from '../components/dismiss/confirmation/confirmation-dialog'
import { useFloatingWorkspacePanel } from '../components/floating-terminal/workspace/use-floating-workspace-panel'
import { useAppChromeLayout } from './chrome/use-app-chrome-layout'
import { AppWorkspaceShell } from './AppWorkspaceShell'
import { useAppStore } from '@/store'
import { TabGroupHeaderStrip } from '../components/tab-group/panel/TabGroupHeaderStrip'

const workspace = 'preview::/preview'

function PreviewContent() {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col tab-group-canvas">
      <TabGroupHeaderStrip
        groupId="preview-group"
        worktreeId={workspace}
        isFocused
        hasSplitGroups={false}
        isShellTopStrip
        reserveClosedExplorerToggleSpace
        reserveCollapsedSidebarHeaderSpace
        hoveredTabInsertion={null}
      />
      <div
        className="flex flex-1 items-center justify-center bg-background text-muted-foreground"
        data-retained-pane-host=""
        data-edge-top=""
        data-edge-left=""
        data-edge-right=""
        data-edge-bottom=""
      >
        Workspace
      </div>
    </div>
  )
}

function ShellPreview() {
  const layout = useAppChromeLayout()
  const floatingWorkspace = useFloatingWorkspacePanel()
  const ref = useRef<HTMLDivElement>(null)
  const [column, setColumn] = useState<Element | null>(null)
  useLayoutEffect(() => {
    setColumn(ref.current?.querySelector('[data-app-page-column]') ?? null)
  }, [])
  const style: CSSProperties & { '--collapsed-sidebar-header-width': string } = {
    '--collapsed-sidebar-header-width': `${layout.collapsedSidebarHeaderWidth}px`
  }
  return (
    <ConfirmationDialogProvider>
      <div
        ref={ref}
        style={style}
        className="relative flex h-[480px] flex-col overflow-hidden rounded-xl bg-shell-frame"
      >
        <AppWorkspaceShell
          layout={{ ...layout, shouldMountTerminalWorkbench: false }}
          floatingWorkspace={floatingWorkspace}
        />
        {column && layout.terminalWorkbenchVisible && createPortal(<PreviewContent />, column)}
        <div
          aria-hidden
          data-fixture-traffic-lights
          className="pointer-events-none absolute left-4 top-2.75 flex gap-2"
        >
          <span className="size-3.5 rounded-full bg-muted-foreground" />
          <span className="size-3.5 rounded-full bg-muted-foreground" />
          <span className="size-3.5 rounded-full bg-muted-foreground" />
        </div>
      </div>
    </ConfirmationDialogProvider>
  )
}

function checkHeaderCenters(frame: HTMLElement): void {
  const left = frame.querySelector('.titlebar-left') ?? frame.querySelector('.titlebar')
  if (!left) {
    throw new Error('Missing titlebar')
  }
  const origin = left.getBoundingClientRect()
  const center = origin.top + origin.height / 2
  const lights = frame.querySelector<HTMLElement>('[data-fixture-traffic-lights] span')
  if (lights) {
    const rect = lights.getBoundingClientRect()
    if (Math.abs(rect.top + rect.height / 2 - center) > 0.01) {
      throw new Error('Native traffic lights and web controls must share the header center')
    }
  }
  const controls = frame.querySelectorAll<HTMLElement>(
    '.titlebar-left button, .titlebar button, [data-tab-group-strip-id] [data-tab-id], [data-tab-group-strip-id] button, .titlebar-app-name'
  )
  for (const control of controls) {
    const rect = control.getBoundingClientRect()
    if (
      rect.height > 0 &&
      control.checkVisibility() &&
      Math.abs(rect.top + rect.height / 2 - center) > 0.01
    ) {
      throw new Error(
        `Header control off center: ${control.getAttribute('aria-label') ?? control.textContent}: ${rect.top + rect.height / 2} vs ${center}`
      )
    }
  }
}

function shellFixture(sidebarOpen = false, appRail = false, rightSidebarOpen = false) {
  return defineFixture({
    width: 1000,
    store: {
      activeView: 'terminal',
      activeWorktreeId: workspace,
      sidebarOpen,
      sidebarWidth: 260,
      rightSidebarOpen,
      rightSidebarTab: 'vault',
      repos: [
        { id: 'preview', path: '/preview', displayName: 'Preview', badgeColor: '', addedAt: 1 }
      ],
      groupsByWorktree: {
        [workspace]: [
          {
            id: 'preview-group',
            worktreeId: workspace,
            activeTabId: 'preview-chat',
            tabOrder: ['preview-chat']
          }
        ]
      },
      unifiedTabsByWorktree: {
        [workspace]: [
          {
            id: 'preview-chat',
            entityId: 'preview-chat',
            groupId: 'preview-group',
            worktreeId: workspace,
            executionHostId: 'local',
            contentType: 'agent-session',
            agentSessionAgent: 'codex',
            label: 'Preview conversation',
            customLabel: null,
            color: null,
            sortOrder: 0,
            createdAt: 1
          }
        ]
      }
    },
    setup: () => {
      document.documentElement.style.setProperty('--window-controls-width', '0px')
      const call = async ({ method }: { method: string }) => {
        if (method === 'bots.list') {
          return { ok: true, result: { bots: [] } }
        }
        if (method === 'bots.groups.list') {
          return { ok: true, result: { groups: [] } }
        }
        return { ok: false, error: { code: 'runtime_unavailable', message: method } }
      }
      Reflect.set(window.api, 'runtime', { ...window.api.runtime, call })
      Reflect.set(window.api, 'attention', undefined)
      useAppStore.setState((state) => ({
        settings: state.settings
          ? { ...state.settings, experimentalAppRail: appRail, activityBarPosition: 'top' }
          : state.settings
      }))
    },
    render: () => <ShellPreview />,
    interact: async (frame) => {
      const header = frame.querySelector('.titlebar-left > div > div')
      if (header && !header.querySelector('.titlebar-traffic-light-pad')) {
        const nativeInset = document.createElement('div')
        nativeInset.className = 'titlebar-traffic-light-pad'
        header.prepend(nativeInset)
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      checkHeaderCenters(frame)
      const shell = frame.querySelector<HTMLElement>('[data-shell-card]')
      const content = frame.querySelector<HTMLElement>('[data-workspace-shell-content]')
      if (!shell || !content || getComputedStyle(shell).paddingRight !== '0px') {
        throw new Error('Workspace chrome must not reserve an outer right gutter')
      }
      const rightEdge = rightSidebarOpen
        ? frame.querySelector<HTMLElement>('[data-right-sidebar-open]')
        : content
      if (
        !rightEdge ||
        Math.abs(rightEdge.getBoundingClientRect().right - shell.getBoundingClientRect().right) > 1
      ) {
        throw new Error('The workspace or open sidebar must reach the window edge')
      }
      if (!sidebarOpen && !useAppStore.getState().commandCenterProject) {
        const chrome = frame.querySelector('.titlebar-left')
        const spacer = frame.querySelector('[data-tab-group-strip-id] > div')
        if (
          !chrome ||
          !spacer ||
          Math.abs(chrome.getBoundingClientRect().right - spacer.getBoundingClientRect().right) > 1
        ) {
          throw new Error('The tab strip must reserve only the titlebar overhang past the rails')
        }
        const rail = frame.querySelector<HTMLElement>('nav[aria-label="Projects"]')
        if (
          !rail ||
          Math.abs(rail.getBoundingClientRect().right - content.getBoundingClientRect().left) > 1
        ) {
          throw new Error('The collapsed project rail must meet the workspace without an inset')
        }
        if (
          getComputedStyle(rail).borderRightWidth !== '0px' ||
          getComputedStyle(content, '::after').top !== '36px'
        ) {
          throw new Error('The pane border must start below the native titlebar')
        }
      }
    }
  })
}

export const collapsed = shellFixture()
export const expanded = shellFixture(true)
export const appRailCollapsed = shellFixture(false, true)
export const rightSidebar = shellFixture(false, false, true)

export const projectCommandCenter = defineFixture({
  ...collapsed,
  store: {
    ...collapsed.store,
    activeRepoId: 'preview',
    commandCenterProject: { repoId: 'preview', hostId: 'local' }
  }
})

export const commandCenter = defineFixture({
  ...collapsed,
  store: {
    ...collapsed.store,
    activeView: 'command-center',
    worktreeNavHistory: ['tasks', 'command-center'],
    worktreeNavHistoryIndex: 1
  },
  interact: async (frame) => {
    for (
      let i = 0;
      i < 100 && !frame.querySelector('.titlebar [aria-label="Refresh sessions"]');
      i++
    ) {
      await new Promise(requestAnimationFrame)
    }
    checkHeaderCenters(frame)
    const titlebar = frame.querySelector('.titlebar')!
    const back = titlebar.querySelector<HTMLButtonElement>('[aria-label="Go back"]')
    if (!back || back.disabled || !titlebar.querySelector('[aria-label="Refresh sessions"]')) {
      throw new Error('Command Center must use the app titlebar and shared history controls')
    }
    if (frame.querySelector('[data-app-page-column] header')) {
      throw new Error('Command Center must not render a second header')
    }
  }
})

export const commandCenterRailAlignment = defineFixture({
  ...collapsed,
  interact: async (frame) => {
    const labels = ['Command Center', 'Preview · local']
    const positions = () =>
      labels.map((label) => {
        const button = frame.querySelector<HTMLButtonElement>(
          `nav[aria-label="Projects"] [aria-label="${label}"]`
        )
        if (!button) {
          throw new Error(`Missing rail button: ${label}`)
        }
        return button.getBoundingClientRect().top
      })
    const before = positions()
    frame.querySelector<HTMLButtonElement>('[aria-label="Command Center"]')!.click()
    for (let i = 0; i < 100 && !frame.querySelector('.titlebar h1'); i++) {
      await new Promise(requestAnimationFrame)
    }
    const after = positions()
    if (after.some((top, index) => Math.abs(top - before[index]) > 1)) {
      throw new Error(
        `Rail icons shifted when opening Command Center: ${before.join(',')} -> ${after.join(',')}`
      )
    }
  }
})

function dashboardPageFixture(sidebarOpen = false) {
  return defineFixture({
    ...collapsed,
    store: {
      ...collapsed.store,
      sidebarOpen,
      worktreeNavHistory: ['tasks'],
      worktreeNavHistoryIndex: 0
    },
    interact: async (frame) => {
      const state = useAppStore.getState()
      state.setAgentDashboardOpen(true)
      if (
        useAppStore.getState().activeView !== 'agent-dashboard' ||
        useAppStore.getState().sidebarOpen !== sidebarOpen
      ) {
        throw new Error(
          'Dashboard navigation must be immediate and preserve the saved sidebar state'
        )
      }
      await new Promise(requestAnimationFrame)
      const page = frame.querySelector<HTMLElement>('[data-agent-dashboard-page]')
      const column = frame.querySelector<HTMLElement>('[data-app-page-column]')
      if (
        !page ||
        !column ||
        page.getBoundingClientRect().width !== column.getBoundingClientRect().width ||
        page.getBoundingClientRect().height !== column.getBoundingClientRect().height
      ) {
        throw new Error('Dashboard must fill the main page on the first frame')
      }
      const back = frame.querySelector<HTMLButtonElement>('.titlebar [aria-label="Go back"]')
      if (
        !back ||
        back.disabled ||
        !frame.querySelector('.titlebar h1') ||
        document.querySelector('[data-agent-dashboard-sheet]')
      ) {
        throw new Error(
          `Dashboard chrome invalid: back=${back?.disabled}, title=${frame.querySelector('.titlebar h1')?.textContent}, drawer=${!!document.querySelector('[data-agent-dashboard-sheet]')}`
        )
      }
      checkHeaderCenters(frame)
      const rail = frame.querySelector<HTMLElement>('nav[aria-label="Projects"]')!
      const content = frame.querySelector<HTMLElement>('[data-workspace-shell-content]')!
      if (
        rail.getBoundingClientRect().width !== 40 ||
        Math.abs(rail.getBoundingClientRect().right - content.getBoundingClientRect().left) > 0.01
      ) {
        throw new Error('Dashboard must preserve the project rail width without an added gutter')
      }
      const header = frame.querySelector('.titlebar')!
      for (const label of ['Search agents', 'Agent Dashboard settings', 'Close dashboard']) {
        const button = header.querySelector<HTMLElement>(`[aria-label="${label}"]`)
        if (
          !button ||
          getComputedStyle(button).getPropertyValue('-webkit-app-region') !== 'no-drag'
        ) {
          throw new Error(`${label} must be excluded from native window dragging`)
        }
      }
      header.querySelector<HTMLButtonElement>('[aria-label="Search agents"]')!.click()
      await new Promise(requestAnimationFrame)
      if (!frame.querySelector('input[aria-label="Search agents"]')) {
        throw new Error('Header search must reveal the toolbar')
      }
      const settings = header.querySelector<HTMLButtonElement>(
        '[aria-label="Agent Dashboard settings"]'
      )!
      settings.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })
      )
      await new Promise(requestAnimationFrame)
      const menu = document.querySelector<HTMLElement>('[role="menu"]')
      if (!menu) {
        throw new Error('Header settings must open the board menu')
      }
      menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await new Promise(requestAnimationFrame)
      header.querySelector<HTMLButtonElement>('[aria-label="Close dashboard"]')!.click()
      if (
        useAppStore.getState().activeView !== 'terminal' ||
        useAppStore.getState().sidebarOpen !== sidebarOpen
      ) {
        throw new Error('Closing Dashboard must restore the workspace and saved sidebar state')
      }
      state.setAgentDashboardOpen(true)
    }
  })
}
export const agentDashboard = dashboardPageFixture()
export const agentDashboardExpandedSidebar = dashboardPageFixture(true)

export const quickCommandHeader = defineFixture({
  ...collapsed,
  setup: () => {
    collapsed.setup?.()
    useAppStore.setState((state) => ({
      settings: state.settings
        ? {
            ...state.settings,
            terminalQuickCommands: [
              {
                id: 'preview-command',
                label: 'Review changes',
                command: 'git status',
                appendEnter: true
              }
            ]
          }
        : state.settings
    }))
  },
  interact: async (frame) => {
    await collapsed.interact?.(frame)
    if (!frame.querySelector('[data-quick-commands-trigger]')) {
      throw new Error('Missing quick-command dropdown in header fixture')
    }
  }
})
