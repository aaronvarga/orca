import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { OptionsParams } from './structured-agent-session-core-params'
import {
  QUICK_CHAT_MAX_QUESTION,
  QUICK_CHAT_MAX_ANSWER,
  QUICK_CHAT_MAX_EXCHANGES,
  QUICK_CHAT_MAX_IMAGES,
  QUICK_CHAT_HISTORY_BUDGET
} from '../../native-chat/input/composer/quick-chat'

const imagePaths = () => z.array(z.string().min(1).max(4096)).max(QUICK_CHAT_MAX_IMAGES)

export const QuickChatParams = lazyZodSchema(() =>
  OptionsParams.extend({
    question: z.string().trim().min(1).max(QUICK_CHAT_MAX_QUESTION),
    images: imagePaths().optional(),
    exchanges: z
      .array(
        z
          .object({
            id: z.string().min(1).max(128),
            question: z.string().min(1).max(QUICK_CHAT_MAX_QUESTION),
            answer: z.string().min(1).max(QUICK_CHAT_MAX_ANSWER),
            images: imagePaths().optional()
          })
          .strict()
      )
      .max(QUICK_CHAT_MAX_EXCHANGES)
      .refine(
        (entries) =>
          entries.reduce(
            (total, entry) =>
              total +
              entry.question.length +
              entry.answer.length +
              (entry.images?.join('').length ?? 0),
            0
          ) <= QUICK_CHAT_HISTORY_BUDGET
      )
  }).strict()
)
