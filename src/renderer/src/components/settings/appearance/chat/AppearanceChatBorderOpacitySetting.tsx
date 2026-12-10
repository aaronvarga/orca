import { useState } from 'react'
import type { NativeChatAppearanceSettings } from '../../../../../../shared/native-chat/settings/native-chat-appearance-settings'
import { Slider } from '../../../ui/slider'
import { SearchableSetting } from '../../section-layout/SearchableSetting'
import { SettingsRow } from '../../form-controls/SettingsFormControls'
import { getChatAppearanceEntriesByKey } from './chat-appearance-search'

export function AppearanceChatBorderOpacitySetting({
  appearance,
  onChange,
  forceVisible
}: {
  appearance: Required<NativeChatAppearanceSettings>
  onChange: (updates: NativeChatAppearanceSettings) => void
  forceVisible?: boolean
}): React.JSX.Element {
  const entry = getChatAppearanceEntriesByKey().providerComposerBorderOpacity
  const opacity = appearance.providerComposerBorderOpacity
  const [draft, setDraft] = useState({ saved: opacity, value: opacity })
  if (draft.saved !== opacity) {
    setDraft({ saved: opacity, value: opacity })
  }
  return (
    <SearchableSetting id={entry.targetSectionId} {...entry} forceVisible={forceVisible}>
      <SettingsRow
        label={entry.title}
        description={entry.description}
        control={
          <div className="flex items-center gap-3">
            <Slider
              className="w-40"
              min={0}
              max={100}
              step={1}
              value={[draft.value]}
              disabled={!appearance.providerComposerBorder}
              thumbLabels={[entry.title]}
              thumbValueLabels={[`${draft.value}%`]}
              onValueChange={([value]) => setDraft({ saved: opacity, value })}
              onValueCommit={([value]) => onChange({ providerComposerBorderOpacity: value })}
            />
            <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
              {draft.value}%
            </span>
          </div>
        }
      />
    </SearchableSetting>
  )
}
