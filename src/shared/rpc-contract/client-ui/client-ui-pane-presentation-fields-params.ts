import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { z } from 'zod'
import { CommandCenterPresentationSchema } from '../../ui-chrome/command-center-presentation'
import { TerminalOrphanGroupLayout } from '../terminal/terminal-orphan-params'

export const ClientUiPanePresentationFields = {
  projectRailSeparators: lazyZodSchema(() => z.array(z.string().max(1024)).max(10000).optional()),
  nativeChatTabSplits: lazyZodSchema(() =>
    z
      .record(
        z.string(),
        z.object({
          executionHostId: z.string().min(1),
          layout: TerminalOrphanGroupLayout
        })
      )
      .optional()
  ),
  commandCenterPresentation: lazyZodSchema(() => CommandCenterPresentationSchema.optional()),
  markdownTocPanelWidth: lazyZodSchema(() => z.number().finite().optional()),
  combinedDiffFileTreeWidth: lazyZodSchema(() => z.number().finite().optional())
}
