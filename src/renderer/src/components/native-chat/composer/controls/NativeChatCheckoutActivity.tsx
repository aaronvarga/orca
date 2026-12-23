import type { NativeChatCheckoutLocation } from '../../../../../../shared/native-chat/native-chat-checkout-activity'
import { GitBranch, GitFork, MapPinOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'

export function NativeChatCheckoutActivity({
  activity,
  working,
  copy
}: {
  activity?: NativeChatCheckoutLocation
  working: boolean
  copy: (path: string) => void
}) {
  const t = useTranslate()
  if (!activity && !working) {
    return null
  }
  const kind = activity?.kind ?? 'unknown'
  const label =
    kind === 'isolated'
      ? t('components.native-chat.composerWorkspace.isolatedActivity', 'Worktree isolation')
      : kind === 'multiple'
        ? t('components.native-chat.composerWorkspace.multipleActivity', 'Multiple checkouts')
        : kind === 'worktree'
          ? t('components.native-chat.composerWorkspace.worktreeActivity', 'Worktree activity')
          : kind === 'main'
            ? t('components.native-chat.composerWorkspace.mainActivity', 'Main checkout activity')
            : t(
                'components.native-chat.composerWorkspace.unverifiedActivity',
                'Location unverified'
              )
  const Icon =
    kind === 'worktree' || kind === 'isolated' ? GitFork : kind === 'main' ? GitBranch : MapPinOff
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={kind === 'isolated' ? 'secondary' : 'ghost'}
          size={kind === 'worktree' ? 'icon-xs' : 'xs'}
          className="min-w-0 shrink-0"
          aria-label={label}
          aria-disabled={!activity?.path}
          onClick={() => activity && copy(activity.path)}
        >
          <Icon
            className={kind === 'worktree' ? 'size-3.5 text-status-success' : 'size-3'}
            aria-hidden
          />
          {kind !== 'worktree' && <span className="text-2xs">{label}</span>}
        </Button>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={4}
        wrap="normal"
        className="max-w-[calc(100vw-1rem)] break-words"
      >
        <div>
          {kind === 'isolated'
            ? t(
                'components.native-chat.composerWorkspace.isolatedLocation',
                'An agent requested worktree isolation, but its checkout path has not been reported.'
              )
            : activity?.path
              ? t(
                  'components.native-chat.composerWorkspace.observedActivity',
                  'Last observed tool location; the session checkout is shown separately.'
                )
              : t(
                  'components.native-chat.composerWorkspace.unreportedActivity',
                  'The working checkout is unverified. The session location does not confirm where tools or agents are working.'
                )}
        </div>
        {activity && (
          <>
            <div>
              {activity.checkout !== activity.path ? activity.checkout : ''}
              {activity.branch &&
                activity.branch !== activity.checkout &&
                `${activity.checkout !== activity.path ? ' · ' : ''}${activity.branch.replace(/^refs\/heads\//, '')}`}
            </div>
            <div className="font-mono whitespace-pre-wrap">{activity.path}</div>
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
