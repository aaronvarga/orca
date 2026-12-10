import { memo, type ComponentProps } from 'react'
import { useAppStore } from '@/store'
import { NativeChatMilestoneToggle } from '../../tools/tasks/NativeChatMilestoneVisibility'
import { NativeChatComposerWorkspace } from './NativeChatComposerWorkspace'

export const NativeChatComposerDetails = memo(function NativeChatComposerDetails(
  props: ComponentProps<typeof NativeChatComposerWorkspace>
): React.JSX.Element | null {
  const shown = useAppStore((state) => state.settings?.nativeChatComposerDetails === true)
  return shown ? (
    <NativeChatComposerWorkspace {...props} />
  ) : (
    <div className="mt-1 flex justify-end px-3">
      <NativeChatMilestoneToggle />
    </div>
  )
})
