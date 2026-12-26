import { errorMessage } from '../../../../../shared/errors/error-message'
import { runWithFinally } from '@/lib/run-with-finally'
import { useRef, type ClipboardEvent } from 'react'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { QUICK_CHAT_MAX_IMAGES } from '../../../../../shared/native-chat/input/composer/quick-chat'
import { clipboardEventImageFile } from '../../../../../shared/native-chat/input/composer/native-chat-clipboard-event'
import { saveNativeChatClipboardImage } from '../paste/native-chat-clipboard-image-save'
import { resolveNativeChatRuntimeSessionAttachmentOwner } from '../attachments/uploads/native-chat-attachment-owner'
import type { NativeChatComposerImageAttachment } from '../attachments/chips/native-chat-image-attachment'
import { useNativeChatViewState } from '../pane/ownership/native-chat-view-memory'

const EMPTY: NativeChatComposerImageAttachment[] = []

export function useNativeChatQuickChatImages(input: {
  key: string
  sessionId: string
  target: RuntimeClientTarget
  disabled: boolean
  setError: (error: string | null) => void
}) {
  const [images, setImages] = useNativeChatViewState(input.key, EMPTY)
  const saving = useRef(false)
  const onPaste = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const file = clipboardEventImageFile(event)
    if (!file) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    if (input.disabled || saving.current) {
      return
    }
    if (images.length >= QUICK_CHAT_MAX_IMAGES) {
      input.setError(`Up to ${QUICK_CHAT_MAX_IMAGES} images can be attached to a side question.`)
      return
    }
    const id = createNonSecureContextUuid()
    saving.current = true
    setImages((previous) => [...previous, { id, path: '', pending: true }])
    input.setError(null)
    await runWithFinally(
      async () => {
        try {
          const owner =
            input.target.kind === 'local'
              ? { kind: 'local' as const, structuredSessionId: input.sessionId }
              : resolveNativeChatRuntimeSessionAttachmentOwner({
                  sessionId: input.sessionId,
                  runtimeEnvironmentId: input.target.environmentId
                })
          const result = await saveNativeChatClipboardImage(owner, {
            eventImage: file,
            setNotice: (notice, _cause, detail) =>
              input.setError(detail ? `${notice} ${detail}` : notice)
          })
          setImages((previous) =>
            result.status === 'saved'
              ? previous.map((image) => (image.id === id ? { id, path: result.tempPath } : image))
              : previous.filter((image) => image.id !== id)
          )
        } catch (error) {
          setImages((previous) => previous.filter((image) => image.id !== id))
          input.setError(errorMessage(error))
        }
      },
      () => {
        saving.current = false
      }
    )
  }
  return {
    images,
    setImages,
    onPaste,
    isSaving: () => saving.current,
    clear: () => setImages(EMPTY),
    remove: (id: string) => setImages((previous) => previous.filter((image) => image.id !== id))
  }
}
