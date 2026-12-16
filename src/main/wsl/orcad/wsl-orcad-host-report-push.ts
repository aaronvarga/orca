import { NATIVE_CHAT_REPORT_CAPABILITY } from '../../../shared/remote-runtime/protocol/host-runtime-capabilities'
import type { WslOrcadHostAccountPush } from './wsl-orcad-host-account-push'
import {
  createWslOrcadHostPushQueue,
  pushToWslOrcadHostWithRetry,
  WSL_HOST_PUSH_RETRY_DELAYS_MS
} from './wsl-orcad-host-push-retry'

const queue = createWslOrcadHostPushQueue()

export function pushWslOrcadHostReportView(
  push: Pick<WslOrcadHostAccountPush, 'environmentId' | 'hostSupports' | 'call'>,
  read: () => boolean
): Promise<void> {
  return pushToWslOrcadHostWithRetry(
    queue,
    push.environmentId,
    async () => {
      const support = await push.hostSupports(NATIVE_CHAT_REPORT_CAPABILITY)
      if (support === 'unknown') {
        throw new Error('Missing host capabilities')
      }
      if (support !== 'supported') {
        return
      }
      const response = await push.call('settings.update', { nativeChatReportView: read() })
      if (!response.ok) {
        throw new Error(response.error.message)
      }
    },
    (error) => console.warn('[wsl-hosts] Could not copy report preference', error),
    WSL_HOST_PUSH_RETRY_DELAYS_MS
  )
}
