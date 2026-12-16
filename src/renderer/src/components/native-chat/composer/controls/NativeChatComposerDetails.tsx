import { memo, type ComponentProps } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { NativeChatMilestoneToggle } from '../../tools/tasks/NativeChatMilestoneVisibility'
import { NativeChatComposerWorkspace } from './NativeChatComposerWorkspace'

export const NativeChatComposerDetails = memo(function NativeChatComposerDetails(
  props: ComponentProps<typeof NativeChatComposerWorkspace>
): React.JSX.Element | null {
  const shown = useAppStoreKey(
    'settings',
    (settings) => settings?.nativeChatComposerDetails === true
  )
  return shown ? (
    <NativeChatComposerWorkspace {...props} />
  ) : (
    <div className="mt-1 flex justify-end px-3">
      <NativeChatMilestoneToggle />
    </div>
  )
})
