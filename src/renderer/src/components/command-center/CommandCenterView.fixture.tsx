import { checkCollapsedDocking } from './command-center-column-layout.test-fixture'
import logoUrl from '../../../../../resources/build/icon.png?url'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { commandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'

import { CommandCenterView, Preview, sessions } from './command-center-view-preview-fixtures'

export const desktop = defineFixture({
  width: 1440,
  render: () => <Preview width={1440} height={900} />
})
export const projects = defineFixture({
  width: 1440,
  render: () => <Preview width={1440} height={900} projectTabs />
})
export const projectsPhone = defineFixture({
  width: 390,
  render: () => <Preview width={390} height={844} projectTabs />
})
export const projectStatuses = defineFixture({
  width: 1440,
  render: () => <Preview width={1440} height={900} projectTabs statusProjects />
})
export const tablet = defineFixture({
  width: 1024,
  render: () => <Preview width={1024} height={768} />
})
export const phone = defineFixture({
  width: 390,
  render: () => <Preview width={390} height={844} />
})
export const empty = defineFixture({
  width: 1024,
  render: () => <Preview width={1024} height={768} empty />
})
export const collapsedColumns = defineFixture({
  width: 1440,
  render: () => <Preview width={1440} height={900} columns />,
  interact: (frame) => {
    const expandButtons = frame.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Expand terminal"]'
    )
    if (!expandButtons.length) {
      throw new Error('Fixture must include collapsed columns')
    }
    for (const expand of expandButtons) {
      const tile = expand.closest('section')!
      const header = tile.querySelector('header')!
      const controls = header.nextElementSibling!
      if (!controls.querySelector('[aria-label="Open in Project"]')) {
        throw new Error('Collapsed tiles must include Open in Project')
      }
      const bounds = tile.getBoundingClientRect()
      const center = bounds.left + bounds.width / 2
      for (const icon of [expand.querySelector('svg')!, ...controls.children]) {
        const box = icon.getBoundingClientRect()
        if (Math.abs(box.left + box.width / 2 - center) > 0.5) {
          throw new Error('All collapsed tile icons must share the horizontal center')
        }
      }
      if (
        controls.firstElementChild!.getBoundingClientRect().top -
          header.getBoundingClientRect().bottom <
        12
      ) {
        throw new Error('Collapsed controls need padding below the header')
      }
    }
  }
})

export const balancedColumns = defineFixture({
  width: 1440,
  render: () => <Preview width={1440} height={900} columns balanced />
})

export const twoProjectsShortWindow = defineFixture({
  width: 1180,
  render: () => <Preview width={1180} height={380} balanced />,
  interact: async (frame) => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    )
    const tiles = Array.from(
      frame.querySelectorAll<HTMLElement>('section[aria-label] > header')
    ).map((header) => header.parentElement!.getBoundingClientRect())
    const bottom = frame.getBoundingClientRect().bottom
    if (tiles.length !== 2 || tiles.some((tile) => tile.bottom > bottom)) {
      throw new Error('Both project sessions must fit in the automatic grid')
    }
  }
})

export const mixedChatAndTerminal = defineFixture({
  width: 1440,
  render: () => <Preview width={1440} height={900} includeChat />
})

export const threeFullHeightColumns = defineFixture({
  width: 1200,
  render: () => <Preview width={1200} height={900} columns threeColumns />,
  interact: (frame) => {
    const tiles = [...frame.querySelectorAll<HTMLElement>('section[aria-label] > header')].map(
      (header) => header.parentElement!.getBoundingClientRect()
    )
    if (
      tiles.length !== 3 ||
      tiles.some((tile) => tile.height < 800) ||
      tiles.some((tile) => Math.abs(tile.top - tiles[0].top) > 1) ||
      tiles[1].left < tiles[0].right ||
      tiles[2].left < tiles[1].right
    ) {
      throw new Error('Auto Columns must show three separate full-height session columns.')
    }
  }
})

export const collapsedDocking = defineFixture({
  ...threeFullHeightColumns,
  interact: checkCollapsedDocking
})

export const projectColorsWithLogos = defineFixture({
  width: 1200,
  render: () => (
    <div className="flex h-[900px] w-[1200px]">
      <CommandCenterView
        sessions={[
          {
            ...sessions[0],
            repo: {
              ...sessions[0].repo!,
              badgeColor: '#ef4444',
              repoIcon: { type: 'image', source: 'upload', src: logoUrl }
            }
          },
          {
            ...sessions[4],
            repo: {
              ...sessions[4].repo!,
              badgeColor: '#14b8a6',
              repoIcon: { type: 'image', source: 'upload', src: logoUrl }
            }
          },
          {
            ...sessions[5],
            repo: undefined,
            projectName: 'Client folders',
            projectColor: '#8b5cf6'
          }
        ]}
        presentation={commandCenterPresentation({ layout: 'auto-columns' })}
        onChange={() => {}}
        onRefresh={() => {}}
        refreshing={false}
        onOpen={() => {}}
        onRename={() => {}}
        onEnd={() => {}}
        collapsed={new Set()}
        onCollapse={() => {}}
        renderTerminal={() => (
          <div className="min-h-0 flex-1 p-3 text-xs text-muted-foreground">Session preview</div>
        )}
      />
    </div>
  )
})

export const wideFourSessionGrid = defineFixture({
  width: 1200,
  render: () => <Preview width={1200} height={900} fourSessions />,
  interact: async (frame) => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    )
    const tiles = [...frame.querySelectorAll<HTMLElement>('section[aria-label] > header')]
      .map((header) => header.parentElement!.getBoundingClientRect())
      .sort((a, b) => a.top - b.top || a.left - b.left)
    if (
      tiles.length !== 4 ||
      Math.abs(tiles[0].top - tiles[1].top) > 1 ||
      Math.abs(tiles[2].top - tiles[3].top) > 1 ||
      tiles[2].top < tiles[0].bottom ||
      tiles[1].left < tiles[0].right ||
      tiles[3].left < tiles[2].right
    ) {
      throw new Error('Auto Grid must arrange four sessions in two rows and two columns.')
    }
  }
})

export const compactHeaderContainment = defineFixture({
  ...projectColorsWithLogos,
  interact: (frame) => {
    const header = frame.querySelector<HTMLElement>('section[aria-label] > header')
    const body = header?.nextElementSibling
    if (!header || !(body instanceof HTMLElement)) {
      throw new Error('Expected a session header and preview')
    }
    const chevron = header.querySelector('button svg')!.getBoundingClientRect()
    const logo = header.children[1].firstElementChild!.getBoundingClientRect()
    const title = header.children[2].firstElementChild!.getBoundingClientRect()
    if (
      header.getBoundingClientRect().height >= 40 ||
      Math.abs(logo.left - chevron.right - (title.left - logo.right)) > 1
    ) {
      throw new Error('Compact headers must keep even icon and text gaps')
    }
    const marker = document.createElement('div')
    Object.assign(marker.style, {
      position: 'absolute',
      top: '-20px',
      right: '8px',
      width: '8px',
      height: '8px',
      zIndex: '10'
    })
    body.appendChild(marker)
    const rect = marker.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.x + 4, rect.y + 4)
    marker.remove()
    if (hit === marker) {
      throw new Error('Preview overlays must not bleed into the session header')
    }
  }
})

export const sessionLocationMenu = defineFixture({
  ...projectColorsWithLogos,
  interact: async (frame) => {
    const header = frame.querySelector<HTMLElement>('section[aria-label] > header')
    if (
      !header ||
      header.textContent?.includes('Local Mac') ||
      !header.querySelector('[aria-label="Open in Project"]')
    ) {
      throw new Error('The session header must show project navigation instead of its host label')
    }
    header
      .querySelector('[aria-label="Session actions"]')
      ?.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })
      )
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (!document.querySelector('[role="menu"]')?.textContent?.includes('Local Mac')) {
      throw new Error('Session actions must retain the execution location')
    }
  }
})
