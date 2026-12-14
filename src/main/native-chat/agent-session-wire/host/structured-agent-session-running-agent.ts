import { optionCatalogAgent } from '../../../../shared/agent-session/options/option-catalog-agent'
import type { ReadContext } from './structured-agent-session-conversation-read-context'

export function hasRunningAgent(context: ReadContext, agent: string): boolean {
  const { runtimeState, sessions, deps } = context
  const matches = (id: string) => {
    const provider = deps.store.getConversation(id)?.provider
    return !provider || optionCatalogAgent(provider) === optionCatalogAgent(agent)
  }
  for (const [id, session] of sessions) {
    if (session.child && matches(id)) {
      return true
    }
  }
  return runtimeState.startFlights.startingSessionIds().some(matches)
}
