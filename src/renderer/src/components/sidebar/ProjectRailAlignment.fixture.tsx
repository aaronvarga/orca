import { defineFixture } from '../../component-fixtures/component-fixture'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'
import ProjectRail from './ProjectRail'
import { useAppStore } from '@/store'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'

export const centeredArtwork = defineFixture({
  width: 160,
  setup: () => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const context = canvas.getContext('2d')!
    context.fillStyle = 'white'
    context.beginPath()
    context.moveTo(13, 32)
    context.lineTo(31, 16)
    context.lineTo(50, 32)
    context.lineTo(45, 32)
    context.lineTo(45, 49)
    context.lineTo(18, 49)
    context.lineTo(18, 32)
    context.fill()
    context.fillRect(13, 30, 37, 2)
    useAppStore.setState({
      sidebarOpen: false,
      projectGroups: [],
      settings: {
        ...getDefaultSettings('/fixture'),
        experimentalAgentDashboardPopout: true,
        commandCenterIcon: { type: 'lucide', name: 'Rocket' },
        commandCenterColor: '#14b8a6',
        agentDashboardIcon: { type: 'lucide', name: 'Bot' }
      },
      repos: [
        {
          id: 'house',
          path: '/fixture/house',
          displayName: 'House',
          addedAt: 1,
          badgeColor: '',
          repoIcon: {
            type: 'image',
            source: 'symbol',
            label: 'house.fill',
            src: canvas.toDataURL()
          }
        }
      ]
    })
  },
  render: () => (
    <div className="flex h-[480px]">
      <ConfirmationDialogProvider>
        <ProjectRail />
      </ConfirmationDialogProvider>
    </div>
  ),
  interact: async (frame) => {
    const mask = frame.querySelector<HTMLElement>('[style*="mask-image"]')!
    for (let i = 0; i < 60 && !mask.style.transform; i++) {
      await new Promise(requestAnimationFrame)
    }
    const art = mask.getBoundingClientRect()
    const button = mask.closest('button')!.getBoundingClientRect()
    const center = art.x + ((13 + 49 + 1) / (2 * 64)) * art.width
    if (Math.abs(center - button.x - button.width / 2) > 0.01) {
      throw new Error('Symbol alpha bounds must share the same rail center')
    }
    const icons = frame.querySelectorAll<SVGSVGElement>('nav[aria-label="Projects"] button svg')
    for (const icon of Array.from(icons).slice(0, 2)) {
      const bounds = icon.getBBox()
      const ink = new DOMPoint(bounds.x + bounds.width / 2, bounds.y).matrixTransform(
        icon.getScreenCTM()!
      )
      const button = icon.closest('button')!.getBoundingClientRect()
      if (Math.abs(ink.x - button.x - button.width / 2) > 0.01) {
        throw new Error('The artwork must be centered, not only the SVG viewport')
      }
      if (icon.getBoundingClientRect().width !== 16) {
        throw new Error('Rail artwork must render at an integral 16 CSS pixels')
      }
    }
  }
})
