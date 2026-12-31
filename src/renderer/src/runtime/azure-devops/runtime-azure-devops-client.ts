import { parseExecutionHostId } from '#shared/execution-host/execution-host'
import type { AzureDevOpsApi } from '../../../../preload/api/work-items/azure-devops-api'
import { AZURE_DEVOPS_TASKS_RUNTIME_CAPABILITY } from '#shared/work-items/task-source-runtime-capabilities'
import type { RuntimeClientTarget } from '#shared/remote-runtime/host-catalog/runtime-client-target'
import type { TaskSourceContext } from '#shared/work-items/task-source-context'
import { taskSourceRuntimeTarget } from '@/lib/work-items/task-source-runtime-target'
import { assertRuntimeEnvironmentCapability } from '../rpc/compatibility/runtime-capability-proof'
import { callRuntimeRpc } from '../rpc/calls/runtime-rpc-call'
import { readRuntimeIntegrationPayload } from '../jira/runtime-jira-payload-stream'
import { translate } from '@/i18n/i18n'

export function azureDevOpsApiForSource(
  source: TaskSourceContext | RuntimeClientTarget,
  signal?: AbortSignal
): AzureDevOpsApi {
  const target = source.kind === 'task-source' ? taskSourceRuntimeTarget(source) : source
  async function call<T>(method: keyof AzureDevOpsApi, args: unknown, stream = false): Promise<T> {
    if (source.kind === 'task-source' && parseExecutionHostId(source.hostId)?.kind === 'ssh') {
      throw new Error(
        'Select the desktop or paired runtime that owns this Azure Boards connection.'
      )
    }
    signal?.throwIfAborted()
    if (target.kind === 'environment') {
      await assertRuntimeEnvironmentCapability(
        target.environmentId,
        AZURE_DEVOPS_TASKS_RUNTIME_CAPABILITY,
        translate(
          'azure.tasks.upgrade',
          'Update Orca on this host to use Azure Boards. Your draft is retained.'
        )
      )
    }
    signal?.throwIfAborted()
    return stream
      ? readRuntimeIntegrationPayload<T>(target, `azureDevOps.${method}`, args, signal)
      : callRuntimeRpc<T>(target, `azureDevOps.${method}`, args, { timeoutMs: 60_000, signal })
  }
  return {
    status: () => call('status', undefined),
    connect: (args) => call('connect', args),
    disconnect: (args) => call('disconnect', args),
    testConnection: (args) => call('testConnection', args),
    listProjects: (args) => call('listProjects', args, true),
    listTeams: (args) => call('listTeams', args, true),
    listQueries: (args) => call('listQueries', args, true),
    queryWorkItems: (args) => call('queryWorkItems', args, true),
    getWorkItem: (args) => call('getWorkItem', args, true),
    metadata: (args) => call('metadata', args, true)
  }
}
