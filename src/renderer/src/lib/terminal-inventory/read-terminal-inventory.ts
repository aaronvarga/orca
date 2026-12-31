import type { RpcResultByMethod } from '#shared/rpc-contract/rpc-result-by-method'
import type {
  RuntimeTerminalListResult,
  RuntimeTerminalListResultWithoutPreview
} from '#shared/terminal/runtime/runtime-terminal-contracts'
import { callHostRoute } from '@/runtime/rpc/calls/host-route-call'
import type { HostRoute } from '@/runtime/rpc/targets/runtime-client-target'
import {
  captureHostIdentityFence,
  isHostIdentityFenceCurrent
} from '@/runtime/rpc/environment-revisions/host-identity-fence'
import { TERMINAL_IDENTITY_FENCED_CLOSE_CAPABILITY } from '#shared/terminal/runtime-policy/terminal-runtime-capabilities'

export async function readTerminalInventory(route: HostRoute): Promise<RuntimeTerminalListResult> {
  const fence = captureHostIdentityFence(route)
  const status = await callHostRoute<RpcResultByMethod['status.get']>(route, 'status.get')
  const read = (limit: number): Promise<RuntimeTerminalListResultWithoutPreview> =>
    callHostRoute(route, 'terminal.list', {
      limit,
      requireFreshPtyLiveness: true,
      includeVisualLayouts: false,
      includePreview: false,
      includeAttention: true,
      placeUnshownLiveTerminals: false
    })
  let result = await read(200)
  if (
    result.truncated &&
    Number.isSafeInteger(result.totalCount) &&
    result.totalCount > result.terminals.length
  ) {
    result = await read(result.totalCount)
  }
  if (!isHostIdentityFenceCurrent(fence)) {
    throw new Error('The terminal owner changed. Refresh to reconnect.')
  }
  const fenced = status.capabilities?.includes(TERMINAL_IDENTITY_FENCED_CLOSE_CAPABILITY)
  return {
    ...result,
    terminals: result.terminals.map((terminal) => ({
      ...terminal,
      preview: '',
      ...(!fenced ? { verdict: 'unverifiable' as const } : {})
    }))
  }
}
