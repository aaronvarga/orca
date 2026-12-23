import { defineFixture } from '../../component-fixtures/component-fixture'
import { CommandCenterRailButton } from './CommandCenterRailButton'
import { commandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'
import { useAppStore } from '@/store'

export const hover = defineFixture({
  width: 760,
  store: {
    commandCenterPresentation: commandCenterPresentation({ host: 'local' })
  },
  render: () => (
    <div className="flex h-[440px] items-start bg-background">
      <CommandCenterRailButton
        projects={[
          {
            id: 'orca',
            label: 'Emergent.CodeAnalyzer',
            count: 2,
            icon: { type: 'letters', text: 'CA' },
            color: '#ef4444'
          },
          {
            id: 'loadmanager',
            label: 'LoadManager2026',
            count: 2,
            icon: { type: 'letters', text: 'LM' },
            color: '#8b5cf6'
          }
        ]}
        hosts={[['local', 'Local Mac']]}
      />
    </div>
  ),
  interact: async (frame) => {
    frame
      .querySelector('[aria-label="Command Center"]')
      ?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
    await new Promise<void>((resolve) => setTimeout(resolve, 350))
  }
})

export const selectLayout = defineFixture({
  ...hover,
  interact: async (frame) => {
    await hover.interact?.(frame)
    const menu = document.querySelector('[data-slot="popover-content"]')
    const trigger = frame.querySelector('[aria-label="Command Center"]')
    trigger?.dispatchEvent(
      new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse', relatedTarget: menu })
    )
    menu?.dispatchEvent(
      new PointerEvent('pointerover', {
        bubbles: true,
        pointerType: 'mouse',
        relatedTarget: trigger
      })
    )
    await new Promise<void>((resolve) => setTimeout(resolve, 250))
    const triage = [
      ...(document
        .querySelector('[data-slot="popover-content"]')
        ?.querySelectorAll<HTMLElement>('button[aria-pressed]') ?? [])
    ].find((item) => item.textContent === 'Triage Inbox')
    if (!triage) {
      throw new Error('The rail flyout must expose the existing layouts')
    }
    triage.click()
    const project = [
      ...(document
        .querySelector('[data-slot="popover-content"]')
        ?.querySelectorAll<HTMLElement>('button[aria-pressed]') ?? [])
    ].find((item) => item.textContent?.includes('Emergent.CodeAnalyzer'))
    project?.click()
    const hidden = [...document.querySelectorAll<HTMLElement>('[role="switch"]')].find((item) =>
      item.parentElement?.textContent?.includes('Show hidden sessions')
    )
    hidden?.click()
    if (
      useAppStore.getState().commandCenterPresentation.project !== 'orca' ||
      !useAppStore.getState().commandCenterPresentation.showHidden
    ) {
      throw new Error('Project and hidden-session controls must update shared presentation state')
    }
    if (useAppStore.getState().commandCenterPresentation.layout !== 'triage-inbox') {
      throw new Error('The rail flyout must update the Command Center presentation')
    }
  }
})

export const narrow = defineFixture({ ...hover, width: 360 })

export const custom = defineFixture({
  ...hover,
  interact: async (frame) => {
    await hover.interact?.(frame)
    const menu = document.querySelector('[data-slot="popover-content"]')
    const custom = [...(menu?.querySelectorAll<HTMLElement>('button[aria-pressed]') ?? [])].find(
      (item) => item.textContent === 'Custom…'
    )
    custom?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    menu?.querySelector<HTMLElement>('button[aria-label="3 × 2"]')?.click()
    const { layout, columns, rows } = useAppStore.getState().commandCenterPresentation
    if (layout !== 'manual' || columns !== 3 || rows !== 2) {
      throw new Error('The custom layout must preserve all supported dimensions')
    }
  }
})
