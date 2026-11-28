import { NativeChatDock, NativeChatDockTranscript } from '../pane/dock/NativeChatDock'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NativeChatQuestionCard } from './NativeChatQuestionCard'

const longQuestion =
  "Without a tenant admin's approval of Microsoft Graph, most Graph agents still run with less data. Azure Credential Expiration, for example, still reads Key Vault and App Service but skips app registration secrets. A few agents, such as Entra Access Governance, read only Graph, so they would produce an empty report and still spend a model run. How should the app handle a selected agent that cannot read any data until an administrator approves the required permissions? Consider whether Continue should remain enabled, whether the user should deselect the agent, and how the app should explain the missing data before the run starts."

function DockedQuestion({ height, question }: { height: number; question?: string }) {
  return (
    <div
      data-native-chat-root
      className="native-chat-appearance flex flex-col [container-type:size] bg-chat-canvas"
      style={{ height }}
    >
      <NativeChatDockTranscript>
        <div className="p-4 text-sm text-chat-foreground">Conversation</div>
      </NativeChatDockTranscript>
      <NativeChatDock>
        <NativeChatQuestionCard
          prompt={{
            questions: [
              {
                question:
                  question ??
                  'The account needs you to finish signing in before the agent can continue. Which account should be used for the project?',
                multiSelect: false,
                options: [
                  {
                    label: 'Use the project administrator account',
                    description:
                      'Finish signing in with the account that manages the workspace. The agent can then check the domain settings and routing.'
                  },
                  {
                    label: 'Use a different account',
                    description:
                      'Switch to the account assigned to this project before continuing. Existing sessions and project files will remain available.'
                  },
                  {
                    label: 'Continue after reviewing the settings',
                    description:
                      'Review the account and permissions in the open app, then return here to continue with the selected account.'
                  }
                ]
              }
            ]
          }}
          onAnswer={() => {}}
          onCancel={() => {}}
        />
      </NativeChatDock>
    </div>
  )
}
export const roomyDockedQuestion = defineFixture({
  width: 700,
  render: () => <DockedQuestion height={800} />,
  interact: (frame) => {
    const options = frame.querySelector('[data-native-chat-dock-unsqueezed]')!
    if (options.scrollHeight > options.clientHeight + 1) {
      throw new Error(
        'Questions should show all choices without scrolling when the chat pane has room'
      )
    }
  }
})
export const shortDockedQuestion = defineFixture({
  width: 560,
  render: () => <DockedQuestion height={320} />,
  interact: (frame) => {
    const answer = frame.querySelector('[data-native-chat-answer-field]')!.getBoundingClientRect()
    const pane = frame.firstElementChild!.getBoundingClientRect()
    if (answer.bottom > pane.bottom || answer.top < pane.top) {
      throw new Error('The answer row must stay inside a short chat pane')
    }
  }
})

export const longRoomyQuestion = defineFixture({
  width: 900,
  render: () => <DockedQuestion height={1000} question={longQuestion} />,
  interact: (frame) => {
    const question = frame.querySelector('.native-chat-question-card-question')!
    const body = frame.querySelector('[data-native-chat-dock-unsqueezed]')!
    if (
      question.scrollHeight > question.clientHeight + 1 ||
      body.scrollHeight > body.clientHeight + 1
    ) {
      throw new Error('The complete question and choices must fit when the pane has room')
    }
  }
})
export const longShortQuestion = defineFixture({
  width: 560,
  render: () => <DockedQuestion height={320} question={longQuestion} />,
  interact: (frame) => {
    const question = frame.querySelector('.native-chat-question-card-question')!
    const body = frame.querySelector('[data-native-chat-dock-unsqueezed]')!
    const answer = frame.querySelector('[data-native-chat-answer-field]')!.getBoundingClientRect()
    const pane = frame.firstElementChild!.getBoundingClientRect()
    if (
      question.scrollHeight > question.clientHeight + 1 ||
      body.scrollHeight <= body.clientHeight ||
      answer.bottom > pane.bottom ||
      answer.top < pane.top
    ) {
      throw new Error(
        'Short panes must scroll the question and choices together and retain the answer'
      )
    }
  }
})
