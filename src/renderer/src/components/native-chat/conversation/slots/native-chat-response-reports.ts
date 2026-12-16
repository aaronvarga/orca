import { responseReport } from './report-summary'
import { isImageOperation } from '../../../../../../shared/native-chat/transcript/images/native-chat-generated-image'

import type {
  NativeChatTranscriptSlot,
  NativeChatMessageSlot
} from './native-chat-transcript-slots'
import type { NativeChatTranscriptSlotsInput } from './native-chat-transcript-input'
import type { Translate } from '../../../../i18n/use-translate'
import { nativeChatSlotOffersFork } from '../../messages/actions/native-chat-side-chat-fork-point'
import {
  nativeChatAgentRowHasImages,
  nativeChatAgentRowWords
} from '../../messages/rows/native-chat-message-row-words'
import { nativeChatMessageSlotHeight } from './native-chat-message-slot-height'
import { nativeChatTurnReport } from '../../../../../../shared/native-chat/transcript/turns/native-chat-turn-report'

export function markResponses(
  drawn: NativeChatTranscriptSlot[],
  introTurn: string | undefined,
  forkOffer: NativeChatTranscriptSlotsInput['forkOffer'],
  t?: Translate
) {
  // One action holder per turn: its last drawn response with words, else (when folding hid them)
  // its last drawn image response. Tools and thoughts never hold them.
  const lastWordsByTurn = new Map<string, NativeChatMessageSlot>()
  const lastImageByTurn = new Map<string, NativeChatMessageSlot>()
  let newestOffered: NativeChatMessageSlot | undefined
  for (const slot of drawn) {
    if (slot.kind !== 'message') {
      continue
    }
    if (forkOffer && nativeChatSlotOffersFork(slot, forkOffer)) {
      newestOffered = slot
    }
    if (slot.turnKey === undefined) {
      continue
    }
    slot.endsResponse = false
    if (!slot.drawsMessage || slot.message.role !== 'assistant' || slot.turnKey === introTurn) {
      continue
    }
    if (
      !slot.message.blocks.some(isImageOperation) &&
      nativeChatAgentRowWords(slot.message, t).length > 0
    ) {
      lastWordsByTurn.set(slot.turnKey, slot)
    } else if (nativeChatAgentRowHasImages(slot.message, t)) {
      lastImageByTurn.set(slot.turnKey, slot)
    }
  }
  for (const slot of lastWordsByTurn.values()) {
    slot.endsResponse = true
  }
  for (const [turnKey, slot] of lastImageByTurn) {
    if (!lastWordsByTurn.has(turnKey)) {
      slot.endsResponse = true
    }
  }
  return newestOffered
}

export function measureReports(
  drawn: NativeChatTranscriptSlot[],
  input: NativeChatTranscriptSlotsInput,
  t?: Translate
) {
  const { turnStatuses, typography } = input
  if (input.reportView) {
    const responses = new Map<string, NativeChatMessageSlot>()
    for (const slot of drawn) {
      if (
        slot.kind !== 'message' ||
        !slot.drawsMessage ||
        slot.message.role !== 'assistant' ||
        slot.inAutomationTurn ||
        slot.inActingTurn ||
        slot.activeTurnIsWorking ||
        slot.receipt ||
        slot.folded
      ) {
        continue
      }
      const status = slot.turnKey ? turnStatuses.completedByTurn[slot.turnKey] : undefined
      if (status?.verdict && status.verdict !== 'success') {
        continue
      }
      const words = nativeChatAgentRowWords(slot.message, t)
      if (!(slot.endsResponse ?? (words.length > 0 && !slot.continuesTurn))) {
        continue
      }
      if (words) {
        const report = nativeChatTurnReport(slot.message, words) ?? {
          body: words,
          outcome: '',
          next: []
        }
        const diff = slot.turnKey ? input.turnDiffs.get(slot.turnKey) : undefined
        if (slot.turnKey) {
          responses.set(slot.turnKey, slot)
        }
        const before = nativeChatMessageSlotHeight(slot.message, slot, typography)
        slot.report = responseReport(report, diff)
        slot.estimatedHeight += nativeChatMessageSlotHeight(slot.message, slot, typography) - before
      }
    }
    for (const slot of drawn) {
      if (slot.kind !== 'message' || !slot.turnKey || (!slot.turnDiff && !slot.status)) {
        continue
      }
      const response = responses.get(slot.turnKey)
      if (!response) {
        continue
      }
      const before = nativeChatMessageSlotHeight(slot.message, slot, typography)
      slot.turnDiff = undefined
      if (slot.status && slot.drawsMessage && !slot.leaving) {
        response.reportActivity = slot.status
        slot.status = undefined
      }
      slot.estimatedHeight += nativeChatMessageSlotHeight(slot.message, slot, typography) - before
    }
  }
}
