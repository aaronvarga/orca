import { getRelativePathInsideRoot } from '@/lib/path'
import type { TurnReport } from '../../../../../../shared/native-chat/transcript/turns/native-chat-turn-report'
import type {
  NativeChatTurnDiff,
  NativeChatTurnDiffFile
} from '../../../../../../shared/native-chat/tools/native-chat-turn-diffs'

export type ResponseReport = TurnReport & {
  diff?: NativeChatTurnDiff
  status?: 'done' | 'investigated' | 'needs-attention'
  failures?: string[]
}

export function responseReport(report: TurnReport, diff?: NativeChatTurnDiff): ResponseReport {
  const { body, outcome, changed, verified } = report
  const checks =
    verified?.replace(
      /\b(?:no|zero|0)\s+(?:tests?\s+)?(?:fail(?:ures?|ed|ing)?|errors?)\b/gi,
      ''
    ) ?? ''
  const failed =
    /\b(?:fail(?:ures?|ed|ing)?|errors?|blocked|unable to verify|could not verify)\b/i.test(checks)
  const named = failed && verified?.match(/^(.*?\b(?:failed|failing|failures?)):\s*(.+)$/i)
  const edited =
    diff ||
    (changed &&
      !/^(?:no (?:files? |code )?changes?|no files? changed|read.only)\.?$/i.test(changed))
  return {
    ...report,
    diff,
    changed: diff || (changed && body.includes(changed)) ? undefined : changed,
    verified: named
      ? named[1]
      : !failed && verified && body.includes(verified)
        ? undefined
        : verified,
    failures: named ? Array.from(new Set(named[2]!.split(/\s*;\s*/).filter(Boolean))) : undefined,
    status: failed ? 'needs-attention' : edited ? 'done' : outcome ? 'investigated' : undefined
  }
}

export type LedgerTurn = { id: string; timestamp: number | null; report: ResponseReport }

export function sessionLedger(turns: LedgerTurn[], root: string | null = null) {
  const files = new Map<string, NativeChatTurnDiffFile>()
  const issues = new Map<string, LedgerTurn>()
  for (const turn of turns) {
    const { verified, status } = turn.report
    // Clear only a named check with an explicit later pass, never an unrelated success.
    const check = verified?.match(/^(.+?)\s+(failed|passed|failing|clean)\.?$/i)?.[1]?.toLowerCase()
    const key = check && !/\d/.test(check) ? check : undefined
    if (status === 'needs-attention') {
      issues.set(key ?? turn.id, turn)
    } else if (key && /\b(passed|clean)\.?$/i.test(verified ?? '')) {
      issues.delete(key)
    }
    for (const file of turn.report.diff?.files ?? []) {
      const path = getRelativePathInsideRoot(file.path, root) ?? file.path
      const previous = files.get(path)
      if (!previous) {
        files.set(path, { ...file, edits: [...file.edits] })
        continue
      }
      previous.added += file.added
      previous.removed += file.removed
      previous.deleted = file.deleted
      previous.truncated ||= file.truncated
      previous.target = file.target
      previous.edits.push(...file.edits)
    }
  }
  return { turns, issues: [...issues.values()], files: [...files.values()] }
}
