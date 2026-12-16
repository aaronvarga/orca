import { useAppStore } from '@/store'
import type { RuntimeClientTarget } from '../../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { answersAsTeammateDevice } from '@/runtime/hosts/teammate-views/teammate-view-environment'

export function reportPanePreference(target: RuntimeClientTarget) {
  if (answersAsTeammateDevice(target)) {
    return undefined
  }
  if (target.kind === 'local') {
    return 'desktop'
  }
  return useAppStore.getState().settings?.nativeChatReportView === true ? 'remote-on' : 'remote-off'
}
