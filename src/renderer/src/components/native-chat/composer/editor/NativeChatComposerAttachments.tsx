import { useRef } from 'react'
import { removeComposerAttachment } from './native-chat-attachment-removal'
import {
  NativeChatImageDropSlot,
  useNativeChatFileDropHint
} from '../../attachments/intake/NativeChatFileDropHint'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatComposerFieldProps } from '../../native-chat-composer-field-props'
import { NativeChatImageAttachmentPreview } from '../../attachments/chips/NativeChatImageAttachmentPreview'

export function NativeChatComposerAttachments({
  imageAttachments,
  attachmentEnvironmentId,
  terminalHost,
  draftScopeKey,
  numberImages,
  disabled,
  acceptsImages,
  onRemoveImageAttachment
}: Pick<
  NativeChatComposerFieldProps,
  | 'imageAttachments'
  | 'attachmentEnvironmentId'
  | 'terminalHost'
  | 'draftScopeKey'
  | 'numberImages'
  | 'disabled'
  | 'acceptsImages'
  | 'onRemoveImageAttachment'
>): React.JSX.Element | null {
  const t = useTranslate()
  const card = useRef<HTMLDivElement>(null)
  const hint = useNativeChatFileDropHint(draftScopeKey)
  const slot = hint?.kind === 'image' || hint?.kind === 'preparing' ? hint : null
  const reorderHint =
    imageAttachments.length > 1
      ? t(
          'components.native-chat.composer.imageReorderHint',
          'Drag to reorder, or press Shift with the Left or Right arrow key.'
        )
      : undefined
  if (imageAttachments.length === 0 && !slot) {
    return null
  }
  return (
    <div
      ref={card}
      data-native-chat-composer-attachments=""
      className="mb-2 flex flex-wrap gap-2 px-1 pt-1.5"
    >
      {imageAttachments.map((attachment, index) => (
        <NativeChatImageAttachmentPreview
          key={attachment.id}
          attachment={attachment}
          hostEnvironmentId={attachmentEnvironmentId}
          terminalHost={terminalHost}
          notesScopeKey={draftScopeKey}
          number={numberImages ? index + 1 : undefined}
          canReorder={!disabled && (acceptsImages || !attachment.pending)}
          reorderHint={reorderHint}
          onRemove={
            onRemoveImageAttachment
              ? (id) =>
                  removeComposerAttachment(card.current?.parentElement ?? null, () =>
                    onRemoveImageAttachment(id)
                  )
              : undefined
          }
        />
      ))}
      {slot && <NativeChatImageDropSlot hint={slot} compact={imageAttachments.length > 0} />}
    </div>
  )
}
