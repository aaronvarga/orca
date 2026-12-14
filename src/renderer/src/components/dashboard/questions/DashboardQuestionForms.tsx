import type { ReactNode } from 'react'
import { NativeChatStructuredQuestionCard } from '../../native-chat/prompts/NativeChatStructuredQuestionCard'
import { useStructuredPromptResponseHold } from '../../native-chat/prompts/use-structured-prompt-response-hold'
import type { useStructuredAgentSession } from '../../native-chat/session/structured/use-structured-agent-session'
import { agentSessionPromptQuestions } from '../../../../../shared/agent-session/requests/prompts/agent-session-question-answer'
import type { StructuredPromptItem } from '../../../../../shared/agent-session/view/structured-agent-session-message-projection'
import type { NativeChatQuestionAttachTo } from '../../native-chat/prompts/use-native-chat-question-attachments'

type Respond = ReturnType<typeof useStructuredAgentSession>['respond']

export function DashboardQuestionForms({
  prompt,
  respond,
  onCancel,
  pending,
  attachTo,
  asyncQuestion
}: {
  prompt: StructuredPromptItem | null
  respond: Respond
  onCancel: () => void
  pending: boolean
  attachTo?: NativeChatQuestionAttachTo
  asyncQuestion: ReactNode
}) {
  const response = useStructuredPromptResponseHold(respond)
  return (
    <div
      className="native-chat-appearance mb-2 min-w-0 empty:mb-0"
      data-dashboard-session-questions=""
    >
      {prompt?.body.kind === 'question' ? (
        <NativeChatStructuredQuestionCard
          key={`${prompt.itemId}:${prompt.revision}`}
          questions={agentSessionPromptQuestions(prompt.body)}
          memoryKey={`${prompt.itemId}:${prompt.revision}`}
          shouldFocus={false}
          isSubmitting={pending || response.holds(prompt)}
          onAnswer={(answer) => {
            if (!pending) {
              void response.respond(prompt, answer)
            }
          }}
          onCancel={pending ? () => {} : onCancel}
          attachTo={attachTo}
        />
      ) : (
        asyncQuestion
      )}
    </div>
  )
}
