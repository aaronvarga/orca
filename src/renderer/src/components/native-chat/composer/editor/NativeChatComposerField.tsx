import { noteNativeChatImeTyping } from '@/store/native-chat/mounted-composers/native-chat-composer-ime-hold'
import { nativeChatComposerEditorClass } from './native-chat-composer-editor-class'
import { useCommandCenterComposer } from '../command-center-chat-chrome'
import * as PromptSuggestions from './native-chat-prompt-suggestion-accept'
import * as Plan from '../controls/NativeChatComposerPlanChip'
import { NativeChatPromptEnhancer } from '../controls/NativeChatPromptEnhancer'
import { structuredAgentSessionIdOfDraftScope } from '../../../../store/native-chat/drafts/native-chat-draft-scope'
import { PromptBar } from '../../beautiful-ui/PromptBar'
import { NativeChatPromptEditor } from './NativeChatPromptEditor'
import { notifyNativeChatComposerState } from '../../../../store/native-chat/mounted-composers/native-chat-composer-mount'
import type { NativeChatComposerInput } from './native-chat-composer-input'
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { cn } from '@/lib/class-names'
import { NativeChatComposerMenus, pickerOptionId } from '../pickers/NativeChatComposerMenus'
import { NativeChatComposerActions } from '../controls/NativeChatComposerActions'
import { NativeChatComposerNotices } from '../controls/NativeChatComposerNotices'
import { NativeChatReplyStrip } from '../reply/NativeChatReplyStrip'
import { NativeChatComposerAttachments } from './NativeChatComposerAttachments'

import { useNativeChatComposerDraftUnsaved } from '../../drafts/use-native-chat-draft-unsaved'
import { useNativeChatComposerGlow } from '../../native-chat-composer-glow'
import { nativeChatEditorPlaceholder } from '../controls/native-chat-composer-placeholder'
import { useTranslate } from '@/i18n/use-translate'
import { useLatestHandler } from '@/lib/use-latest-handler'
import type { NativeChatComposerFieldProps } from '../../native-chat-composer-field-props'
import {
  textLeftAfterImeClear,
  type ImeCompositionBase
} from '@/lib/text-input/ime/ime-composed-segment'
import { NativeChatPromptSuggestionBadge } from './NativeChatPromptSuggestionBadge'
import { noteComposerKey } from '../../../../lib/text-input/focus/native-chat-prompt-card-draft-handoff'
import { useNativeChatDockJoinedCard } from '../../pane/dock/native-chat-dock-joined-card'

const noop = (): void => {}

export function NativeChatComposerField({
  editSession,
  draftScopeKey,
  positionTarget,
  textareaRef,
  draft,
  disabled,
  hasPty,
  canSend,
  placeholderHint,
  idleHint,
  promptSuggestion,
  autocomplete,
  mentionFiles,
  activeSuggestion,
  notices,
  imageAttachments,
  acceptsImages,
  numberImages = false,
  attachmentEnvironmentId,
  terminalHost,
  sendButtonDisabled,
  sendBlockedReason,
  sendPending = false,
  isWorking,
  hasDraft = false,
  alternateSend,
  isStopping = false,
  escapeStopArmed = false,
  afterStop,
  attachDisabled,
  dictationDisabled,
  isDictating,
  isDictationHoldMode,
  imeEnterGesture,
  onDraftChange,
  onTextareaSelect,
  onKeyDown,
  onImeSettled,
  onPaste,
  pickerListboxId,
  onChoosePickerItem,
  onRetrySkills,
  onChooseMentionFile,
  onHoverMentionOption,
  onRemoveImageAttachment,
  onInsertQuickCommand,
  onAttach,
  onQuickChat,
  onDictationToggle,
  onDictationHoldStart,
  onDictationHoldEnd,
  onSend,
  steerPreview = null,
  steerAvailable = false,
  steerInterrupts,
  onSteerPreview,
  onStop,
  sessionOptionsSurface,
  sessionOptionsSnapshot,
  contextUsage,
  sessionOptionsPickerRequest,
  harnessSwitch,
  goalMode,
  agent,
  launchPrompt,
  workspaceFooter,
  sideChat
}: NativeChatComposerFieldProps): React.JSX.Element {
  const t = useTranslate()
  // Save is disabled and so never focused: the box names why too, so Enter doing nothing is explained.
  const saveReasonId = useId()
  const saveReason = editSession && sendButtonDisabled ? editSession.saveBlockedReason : undefined
  const draftNotSaved = useNativeChatComposerDraftUnsaved(draftScopeKey)
  const glowing = useNativeChatComposerGlow(draftScopeKey)
  // Value the IME started from, and whether a programmatic clear was dropped on top of it.
  const compositionBaseRef = useRef<ImeCompositionBase>({ text: '', start: 0, end: 0 })
  const imageRow = useMemo(() => imageAttachments.map(({ id }) => id), [imageAttachments])
  const droppedDraftClearRef = useRef(false)
  // Remember the editor’s last draft because chip node views can flushSync a render before its onChange publishes.
  const editorDraftRef = useRef<string | null>(null)

  const settleImeValue = (element: NativeChatComposerInput): void => {
    if (droppedDraftClearRef.current) {
      droppedDraftClearRef.current = false
      element.value = textLeftAfterImeClear(compositionBaseRef.current, element.value, null).value
    }
    onImeSettled(element)
  }

  // Why: stable identities let the memoized editor and actions skip the per-keystroke render (#35836).
  const editorChange = useLatestHandler((input: NativeChatComposerInput) => {
    const value = input.value
    editorDraftRef.current = value
    onDraftChange(value, input)
  })
  const [enhanceNotes, setEnhanceNotes] = useState<HTMLDivElement | null>(null)
  const planMode = Plan.useNativeChatPlanMode({
    surface: sessionOptionsSurface,
    snapshot: sessionOptionsSnapshot
  })
  const sessionId = structuredAgentSessionIdOfDraftScope(draftScopeKey)
  const enhancePrompt =
    sessionId && (agent === 'claude' || agent === 'codex') ? (
      <NativeChatPromptEnhancer
        key={draftScopeKey}
        sessionId={sessionId}
        environmentId={attachmentEnvironmentId}
        inputRef={textareaRef}
        draft={draft}
        disabled={disabled || !draft.trim() || isDictating}
        onChange={editorChange}
        notesTarget={enhanceNotes}
      />
    ) : null
  const editorSelect = useLatestHandler(onTextareaSelect)
  // An open picker takes Tab first; another mode's hint outranks the suggestion.
  const suggestion = autocomplete.mode === 'none' ? promptSuggestion : undefined
  const plainHint = !launchPrompt && !editSession && !goalMode?.active && placeholderHint == null
  const placeholderSuggestion = !disabled && plainHint ? suggestion : undefined
  const showsIdleHint = !disabled && plainHint && idleHint != null && suggestion == null
  const editorKeyDownCapture = useLatestHandler((event: React.KeyboardEvent<HTMLDivElement>) => {
    noteComposerKey(event)
    if (
      Plan.handleNativeChatPlanModeShortcut(
        event,
        autocomplete.mode !== 'none',
        planMode,
        imeEnterGesture.isComposing()
      )
    ) {
      return
    }
    if (
      !imeEnterGesture.ownsKeyDown(event) &&
      !PromptSuggestions.acceptNativeChatPromptSuggestion(
        event,
        placeholderSuggestion,
        textareaRef.current,
        imeEnterGesture.isComposing
      )
    ) {
      onKeyDown(event)
    }
  })
  const acceptSuggestion = useLatestHandler(() => {
    PromptSuggestions.insertNativeChatPromptSuggestion(
      placeholderSuggestion,
      textareaRef.current,
      imeEnterGesture.isComposing
    )
  })
  const editorBlur = useLatestHandler(() => {
    const compositionWasActive = imeEnterGesture.isComposing()
    imeEnterGesture.reset()
    if (compositionWasActive) {
      settleImeValue(textareaRef.current!)
    }
    notifyNativeChatComposerState()
  })
  const editorCompositionStart = useLatestHandler(() => {
    if (imeEnterGesture.isComposing()) {
      imeEnterGesture.setComposing(false)
      // Settle the interrupted composition before the new one takes browser ownership.
      flushSync(() => settleImeValue(textareaRef.current!))
    }
    const field = textareaRef.current!
    compositionBaseRef.current = {
      text: field.value,
      start: field.selectionStart,
      end: field.selectionEnd
    }
    imeEnterGesture.setComposing(true)
    noteNativeChatImeTyping(draftScopeKey, 'ime')
  })
  const editorCompositionEnd = useLatestHandler(() => {
    const compositionWasActive = imeEnterGesture.isComposing()
    imeEnterGesture.setComposing(false)
    noteNativeChatImeTyping(draftScopeKey, 'ime')
    if (compositionWasActive) {
      settleImeValue(textareaRef.current!)
    }
    notifyNativeChatComposerState()
  })
  PromptSuggestions.useReportDraft(textareaRef, imeEnterGesture.isComposing)
  const editorPaste = useLatestHandler(onPaste)
  const attach = useLatestHandler(onAttach)
  const dictationToggle = useLatestHandler(onDictationToggle)
  const dictationHoldStart = useLatestHandler(onDictationHoldStart)
  const dictationHoldEnd = useLatestHandler(onDictationHoldEnd)
  const send = useLatestHandler(onSend)
  const runSteerPreview = useLatestHandler(onSteerPreview ?? noop)
  const stop = useLatestHandler(onStop ?? noop)
  const exitGoalMode = useLatestHandler(goalMode?.exit ?? noop)

  // Browser owns the provisional value; React synchronizes drafts only between IME sessions.
  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) {
      return
    }
    if (imeEnterGesture.isComposing()) {
      // Remember async send clears during composition so sent text cannot leak into the next message; other drafts still yield to IME.
      droppedDraftClearRef.current =
        droppedDraftClearRef.current || (draft === '' && textarea.value !== '')
      return
    }
    droppedDraftClearRef.current = false
    if (draft !== editorDraftRef.current && textarea.value !== draft) {
      textarea.value = draft
    }
    editorDraftRef.current = draft
  }, [draft, imeEnterGesture, textareaRef])

  // Stable so the memoized option pickers keep their identity.
  const focusComposer = useCallback(() => textareaRef.current?.focus(), [textareaRef])
  // A launch prompt is the top of its launch card, so it draws no card of its own.
  const launch = launchPrompt !== undefined

  const docked = !launch && !editSession
  const { chrome, compact, focusHandlers } = useCommandCenterComposer(
    docked && !draft && !hasDraft && !isDictating && !imageAttachments.length && !goalMode?.active,
    steerAvailable
  )
  const joined = useNativeChatDockJoinedCard('composer')

  const optionId = pickerOptionId(autocomplete, mentionFiles, activeSuggestion, pickerListboxId)
  const editor = (
    <div className={cn('group/suggestion relative', launch && 'min-w-0 flex-1')}>
      <NativeChatPromptEditor
        key={draftScopeKey}
        scopeKey={draftScopeKey}
        positionTarget={positionTarget}
        imageRow={imageRow}
        inputRef={textareaRef}
        isComposing={imeEnterGesture.isComposing}
        initialValue={draft}
        disabled={disabled}
        sideChat={sideChat}
        onChange={editorChange}
        onKeyDownCapture={editorKeyDownCapture}
        onBlur={editorBlur}
        onCompositionStart={editorCompositionStart}
        onCompositionEnd={editorCompositionEnd}
        onPasteCapture={editorPaste}
        onSelect={editorSelect}
        aria-expanded={autocomplete.mode !== 'none'}
        aria-controls={autocomplete.mode !== 'none' ? pickerListboxId : undefined}
        aria-describedby={saveReason ? saveReasonId : undefined}
        aria-activedescendant={optionId}
        placeholder={nativeChatEditorPlaceholder(
          {
            compact,
            launchPrompt,
            editSession,
            goalMode,
            placeholderHint,
            suggestion,
            idleHint,
            hasPty,
            canSend,
            afterStop
          },
          t
        )}
        className={nativeChatComposerEditorClass({
          launch,
          editSession: !!editSession,
          hasImages: imageAttachments.length > 0,
          showsIdleHint,
          compact
        })}
      />
      {placeholderSuggestion && !compact ? (
        <NativeChatPromptSuggestionBadge
          suggestion={placeholderSuggestion}
          onAccept={acceptSuggestion}
        />
      ) : null}
    </div>
  )

  return (
    <div
      data-command-center-reply-rest={compact ? '' : undefined}
      {...focusHandlers}
      data-composer-field={launch ? undefined : ''}
      className={cn(!launch && '@container/composer-field shrink-0', docked && 'bg-chat-pane')}
    >
      <div
        className={
          docked
            ? chrome && !chrome.fullComposer
              ? 'native-chat-composer-gutter py-1'
              : 'native-chat-composer-gutter pt-2 pb-4'
            : undefined
        }
      >
        <div
          className={cn(
            'native-chat-composer-layout relative w-full',
            docked && 'mx-auto max-w-(--chat-content-max-width)'
          )}
        >
          <NativeChatComposerMenus
            autocomplete={autocomplete}
            mention={mentionFiles}
            activeIndex={activeSuggestion}
            listboxId={pickerListboxId}
            onChooseItem={onChoosePickerItem}
            onRetrySkills={onRetrySkills}
            onChooseMention={onChooseMentionFile}
            onHoverMention={onHoverMentionOption}
          />
          <NativeChatComposerNotices
            notices={notices}
            onDismissFocus={focusComposer}
            className="mb-1.5"
          />
          {docked ? joined : null}
          <PromptBar
            expanded={!compact}
            launch={launch}
            glowing={glowing}
            joined={docked && joined !== null}
          >
            <div ref={setEnhanceNotes} className="flex flex-wrap gap-1 empty:hidden" />
            <NativeChatReplyStrip scopeKey={draftScopeKey} agent={agent} onDone={focusComposer} />
            <NativeChatComposerAttachments
              imageAttachments={imageAttachments}
              attachmentEnvironmentId={attachmentEnvironmentId}
              terminalHost={terminalHost}
              draftScopeKey={draftScopeKey}
              numberImages={numberImages}
              disabled={disabled}
              acceptsImages={acceptsImages}
              onRemoveImageAttachment={onRemoveImageAttachment}
            />
            {launch ? editor : null}
            <div
              className={cn(
                'flex flex-wrap items-center gap-2 pt-0.5',
                // An empty launch prompt is one line; its controls appear once it has focus, content or live dictation.
                launch &&
                  !isDictating &&
                  draft === '' &&
                  imageAttachments.length === 0 &&
                  'hidden group-focus-within/composer:flex'
              )}
            >
              <NativeChatComposerActions
                enhancePrompt={enhancePrompt}
                onQuickChat={onQuickChat}
                input={launch ? undefined : editor}
                inputExpanded={!compact}
                compactReply={compact}
                terminalTabId={positionTarget}
                onInsertQuickCommand={onInsertQuickCommand}
                editSession={editSession}
                attachDisabled={attachDisabled}
                dictationDisabled={dictationDisabled}
                sendDisabled={sendButtonDisabled}
                saveReasonId={saveReasonId}
                sendBlockedReason={sendBlockedReason}
                sendPending={sendPending}
                draftNotSaved={draftNotSaved}
                isWorking={isWorking}
                hasDraft={hasDraft}
                alternateSend={alternateSend}
                isStopping={isStopping}
                escapeStopArmed={escapeStopArmed}
                isDictating={isDictating}
                isDictationHoldMode={isDictationHoldMode}
                onAttach={attach}
                onDictationToggle={dictationToggle}
                onDictationHoldStart={dictationHoldStart}
                onDictationHoldEnd={dictationHoldEnd}
                onSend={send}
                steerPreview={steerPreview}
                steerInterrupts={steerInterrupts}

                onSteerPreview={runSteerPreview}
                onStop={onStop ? stop : undefined}
                sessionOptionsSurface={sessionOptionsSurface}
                sessionOptionsSnapshot={sessionOptionsSnapshot}
                contextUsage={contextUsage}
                sessionOptionsPickerRequest={sessionOptionsPickerRequest}
                harnessSwitch={harnessSwitch}

                focusComposer={focusComposer}
                onExitGoalMode={goalMode?.active ? exitGoalMode : undefined}
                launchPrompt={launch}
                {...(agent ? { agent } : {})}
              />
            </div>
          </PromptBar>
          {(!chrome || chrome.fullComposer || chrome.detailsOpen) && workspaceFooter}
        </div>
      </div>
    </div>
  )
}
