import { ConfirmationDialogProvider } from '@/components/dismiss/confirmation/confirmation-dialog'
import Settings from '../Settings'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { RepositoryFolderSection } from './RepositoryFolderSection'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { ProjectSettingsSubpageView } from './project/ProjectSettingsSubpageView'

const repo: Repo = {
  id: 'folder-location',
  path: '/Users/demo/Clients/Kelley Supply',
  displayName: 'Kelley Supply',
  kind: 'folder',
  addedAt: 1,
  badgeColor: 'gray'
}
export const folder = defineFixture({
  width: 720,
  store: { repos: [repo], refreshModelStates: async () => {} },
  render: () => (
    <div className="settings-view-shell p-8">
      <SettingsGroup title="Project">
        <RepositoryFolderSection repo={repo} />
      </SettingsGroup>
    </div>
  )
})

export const settingsPage = defineFixture({
  ...folder,
  width: 1200,
  store: { ...folder.store, settingsNavigationTarget: { pane: 'repo', repoId: repo.id } },
  render: () => (
    <div className="h-[800px]">
      <ConfirmationDialogProvider>
        <Settings />
      </ConfirmationDialogProvider>
    </div>
  )
})

export const membersPage = defineFixture({
  ...folder,
  width: 800,
  render: () => (
    <div className="settings-view-shell p-8">
      <ProjectSettingsSubpageView
        subpage="members"
        repo={repo}
        project={{
          id: 'project-folder',
          displayName: repo.displayName,
          badgeColor: '',
          kind: 'folder',
          sourceRepoIds: [repo.id],
          createdAt: 1,
          updatedAt: 1
        }}
        yamlHooks={null}
        selectedHostId="local"
        settings={null}
        repoOwnerSettings={null}
        isLocalWindowsProject={false}
        wslAvailable={false}
        wslDistros={[]}
        wslCapabilitiesLoading={false}
        runtimeSessionSummary={{ liveTerminalCount: 0, activeTaskCount: 0 }}
        projectRuntimeEntries={[]}
        sidebarVisibilityEntry={{ title: '', description: '', keywords: [] }}
        hooksSection={null}
        updateSelectedRepo={() => {}}
        updateProject={() => {}}
        refreshRepoWorktrees={() => {}}
        onBack={() => {}}
      />
    </div>
  ),
  interact: (frame) => {
    const input = frame.querySelector<HTMLInputElement>(`input[value="${repo.path}"]`)
    if (!input || input.disabled) {
      throw new Error('Repositories & folders must expose an editable project folder path')
    }
  }
})

export const membersDraft = defineFixture({
  ...membersPage,
  interact: async (frame) => {
    const input = frame.querySelector<HTMLInputElement>(`input[value="${repo.path}"]`)!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
      input,
      '/Users/demo/Clients/New location'
    )
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise(requestAnimationFrame)
    const save = [...frame.querySelectorAll('button')].find(
      (button) => button.textContent === 'Change folder'
    )
    if (!save || save.disabled) {
      throw new Error(
        'Changing the existing folder must offer Change folder without adding a member'
      )
    }
  }
})
