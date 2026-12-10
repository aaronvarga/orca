import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { OptionsParams } from './structured-agent-session-core-params'
import { PROMPT_ENHANCEMENT_MAX_LENGTH } from '../../native-chat/input/composer/prompt-enhancement'

export const EnhancePromptParams = lazyZodSchema(() =>
  OptionsParams.extend({
    instructions: z.string().max(4000).optional(),
    useSession: z.boolean().optional(),
    draft: z
      .string()
      .min(1)
      .max(PROMPT_ENHANCEMENT_MAX_LENGTH)
      .refine((value) => value.trim().length > 0)
  }).strict()
)
