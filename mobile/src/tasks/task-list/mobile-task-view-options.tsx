import type { TaskProvider } from '../../../../src/shared/work-items/task-providers'
import type { Translate } from '../../i18n/mobile-i18n'
import type { TasksView, TaskState } from './task-view'

export const PROVIDER_LABELS: Record<TaskProvider, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  linear: 'Linear',
  jira: 'Jira',
  'azure-devops': 'Azure Boards'
}

export function providerEmptyLabel(t: Translate, provider: TaskProvider): string {
  switch (provider) {
    case 'azure-devops':
      return t('chat.taskList.empty', 'No tasks')
    case 'github':
      return t('tasks.taskViewOptions.noGitHubTasks', 'No GitHub tasks')
    case 'gitlab':
      return t('tasks.taskViewOptions.noGitLabTasks', 'No GitLab tasks')
    case 'linear':
      return t('tasks.taskViewOptions.noLinearTasks', 'No Linear tasks')
  }
}
