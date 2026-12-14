import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { RepositorySymbolPicker } from './RepositorySymbolPicker'
import sample from './project-symbols.fixture.json'
import type { RepoIcon } from '../../../../../../shared/repository/appearance/repo-icon'

export const catalog = defineFixture({
  width: 860,
  setup: () => {
    window.api.shell.getProjectSymbolCatalog = async () => sample.catalog
    const images: Record<string, string> = sample.images
    window.api.shell.renderProjectSymbols = async (names) =>
      Object.fromEntries(names.map((name) => [name, images[name] ?? '']))
  },
  render: () => (
    <div className="h-[720px]">
      <RepositorySymbolPicker selectedName="folder.fill" onSetIcon={() => {}} onClose={() => {}} />
    </div>
  )
})

function rocketFixture(nativeCatalog: boolean) {
  let selected: RepoIcon | null = null
  return defineFixture({
    ...catalog,
    setup: () => {
      catalog.setup?.()
      selected = null
      if (!nativeCatalog) {
        window.api.shell.getProjectSymbolCatalog = async () => null
      }
    },
    render: () => (
      <RepositorySymbolPicker
        onSetIcon={(icon) => {
          selected = icon
        }}
        onClose={() => {}}
      />
    ),
    interact: async () => {
      const input = document.querySelector<HTMLInputElement>('[aria-label="Search symbols…"]')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        input,
        'rocket'
      )
      input.dispatchEvent(new Event('input', { bubbles: true }))
      for (let i = 0; i < 100 && !document.querySelector('[aria-label="Launch"]'); i++) {
        await new Promise(requestAnimationFrame)
      }
      const rocket = document.querySelector<HTMLButtonElement>('[aria-label="Launch"]')
      if (!rocket || rocket.disabled) {
        throw new Error('Rocket must be available by its icon name with or without system symbols')
      }
      rocket.click()
      if (selected?.type !== 'lucide' || selected.name !== 'Rocket') {
        throw new Error('Choosing Rocket must preserve its Lucide identity')
      }
    }
  })
}

export const rocketWithSystemSymbols = rocketFixture(true)
export const rocketWithoutSystemSymbols = rocketFixture(false)
