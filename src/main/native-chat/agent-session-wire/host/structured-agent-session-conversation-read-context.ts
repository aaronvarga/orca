import type { StructuredAgentSessionConversations } from './structured-agent-session-conversations'
import type * as HostTypes from './structured-agent-session-host-types'
import type { StructuredAgentSessionClientDelivery } from '../publication/subscribers/structured-agent-session-client-delivery'
import type { StructuredAgentSessionHostRuntimeState } from './structured-agent-session-host-runtime-state'

export type ReadContext = {
  deps: HostTypes.StructuredAgentSessionHostDeps
  sessions: Map<string, HostTypes.StructuredAgentSessionHostSession> &
    Pick<StructuredAgentSessionConversations, 'observeConversationPublications'>
  serialize: <T>(id: string, task: () => Promise<T>) => Promise<T>
  seal: (id: string) => void
  clientDelivery: Pick<
    StructuredAgentSessionClientDelivery,
    'readCommandsSettled' | 'subscribers' | 'childWorkOpen' | 'readChildWork' | 'backgroundWork'
  >
  conversation: (id: string) => Promise<HostTypes.StructuredAgentSessionHostSession>
  publishStatus: (id: string) => void
  runtimeState: Pick<StructuredAgentSessionHostRuntimeState, 'startFlights' | 'currentEventSink'>
}
