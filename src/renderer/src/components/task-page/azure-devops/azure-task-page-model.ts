import type { TaskPageGroups } from '../task-page-groups'
import type { AppState } from '@/store/types'
export type AzureTaskPageModel = Pick<
  TaskPageGroups['sourceHosts'],
  'accountBackedTaskSourceHostId' | 'fallbackTaskSourceProjectId'
> &
  Pick<AppState, 'openModal'> & { pageData: AppState['taskPageData'] } & Partial<
    Pick<TaskPageGroups['taskHosts'], 'hostRegistryById' | 'hostLabelById'>
  >
