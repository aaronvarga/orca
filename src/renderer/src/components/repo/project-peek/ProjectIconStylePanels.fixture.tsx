import { useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { LettersPanel } from './ProjectIconStylePanels'
import { RepoIconGlyph } from '../repo-icon'

function Editor() {
  const [repo, setRepo] = useState<Repo>({
    id: 'letters',
    path: '/preview',
    displayName: 'Preview',
    badgeColor: '#084cba',
    addedAt: 1,
    repoIcon: { type: 'letters', text: 'PT' }
  })
  return (
    <div className="space-y-4 bg-background p-4">
      <div data-four-letter-preview>
        <RepoIconGlyph repoIcon={repo.repoIcon} color={repo.badgeColor} className="size-10" />
      </div>
      <LettersPanel
        repo={repo}
        color={repo.badgeColor}
        onSetIcon={(repoIcon) => setRepo({ ...repo, repoIcon })}
      />
    </div>
  )
}

export const fourLetters = defineFixture({
  width: 520,
  render: () => <Editor />,
  interact: async (frame) => {
    const input = frame.querySelector<HTMLInputElement>('[aria-label="Up to 4 letters"]')!
    input.focus()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, 'PTPA')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise(requestAnimationFrame)
    input.blur()
    await new Promise(requestAnimationFrame)
    if (
      input.value !== 'PTPA' ||
      frame.querySelector('[data-four-letter-preview]')?.textContent !== 'PTPA'
    ) {
      throw new Error(
        'The letters editor must retain and display all four assigned letters after blur'
      )
    }
  }
})
