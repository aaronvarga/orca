import { RuntimeAzureDevOpsCommands } from '../../../integrations/azure-devops/runtime-azure-devops-commands'
const azureDevOps = new RuntimeAzureDevOpsCommands()
import { notShared, defineMethod, defineStreamingMethod } from '../../core'
import { emitIntegrationPayload } from './integration-payload'
import {
  AzureConnect,
  AzureDisconnect,
  AzureConnection,
  AzureSelection,
  AzureQueries,
  AzureQuery,
  AzureWorkItem
} from '#shared/rpc-contract/azure-devops/azure-devops-params'

export const AZURE_DEVOPS_METHODS = [
  defineMethod({
    name: 'azureDevOps.status',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: null,
    handler: async () => azureDevOps.azureDevOpsStatus()
  }),
  defineMethod({
    name: 'azureDevOps.connect',
    ...notShared('accounts-admin'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: AzureConnect,
    handler: async (params) => azureDevOps.azureDevOpsConnect(params)
  }),
  defineMethod({
    name: 'azureDevOps.disconnect',
    ...notShared('accounts-admin'),
    callers: { phone: 'refused', teammate: 'refused' },
    params: AzureDisconnect,
    handler: async (params) => azureDevOps.azureDevOpsDisconnect(params)
  }),
  defineMethod({
    name: 'azureDevOps.testConnection',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: AzureConnection,
    handler: async (params) => azureDevOps.azureDevOpsTestConnection(params)
  }),
  defineStreamingMethod({
    name: 'azureDevOps.listProjects',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: AzureConnection,
    handler: async (params, { signal }, emit) =>
      emitIntegrationPayload(await azureDevOps.azureDevOpsListProjects(params, signal), emit)
  }),
  defineStreamingMethod({
    name: 'azureDevOps.listTeams',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: AzureSelection,
    handler: async (params, { signal }, emit) =>
      emitIntegrationPayload(await azureDevOps.azureDevOpsListTeams(params, signal), emit)
  }),
  defineStreamingMethod({
    name: 'azureDevOps.listQueries',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: AzureQueries,
    handler: async (params, { signal }, emit) =>
      emitIntegrationPayload(await azureDevOps.azureDevOpsListQueries(params, signal), emit)
  }),
  defineStreamingMethod({
    name: 'azureDevOps.queryWorkItems',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: AzureQuery,
    handler: async (params, { signal }, emit) =>
      emitIntegrationPayload(await azureDevOps.azureDevOpsQueryWorkItems(params, signal), emit)
  }),
  defineStreamingMethod({
    name: 'azureDevOps.getWorkItem',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: AzureWorkItem,
    handler: async (params, { signal }, emit) =>
      emitIntegrationPayload(await azureDevOps.azureDevOpsGetWorkItem(params, signal), emit)
  }),
  defineStreamingMethod({
    name: 'azureDevOps.metadata',
    ...notShared('workspace'),
    callers: { phone: 'execution-host', teammate: 'refused' },
    params: AzureSelection,
    handler: async (params, { signal }, emit) =>
      emitIntegrationPayload(await azureDevOps.azureDevOpsMetadata(params, signal), emit)
  })
]
