import { createContext } from 'react'
import type { RuntimeFileOperationArgs } from '@/runtime/files/runtime-file-client-types'

export const ShellBlockWorkspace = createContext<{
  workspace: RuntimeFileOperationArgs
  source: string
} | null>(null)

export function isShellSnippet(code: string, language?: string): boolean {
  if (
    !code.trim() ||
    code.length > 65536 ||
    /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(code.replace(/[\n\t]/g, ''))
  ) {
    return false
  }
  if (language) {
    return /^(?:bash|sh|shell|shellscript|zsh|fish|powershell|pwsh|ps1|ps)$/i.test(language)
  }
  return (
    /^#![^\n]*\b(?:bash|sh|zsh|fish)\b/.test(code) ||
    (!code.trim().includes('\n') &&
      /^(?:git|npm|npx|pnpm|yarn|bun|cargo|node|deno|python3?|pip3?|uv|ls|mkdir|cat|echo|curl|grep|rg|make|docker|kubectl|brew|find|tar|ssh|go|swift|xcrun|xcodebuild)\s+\S/.test(
        code.trim()
      ))
  )
}

// HTML previews require a newline after the closing fence. A settled shell example can end at EOF.
export function authoredShellBlock(source: string, line: number, code: string): boolean {
  const rows = source.split(/\r?\n/)
  const marker = /^ {0,3}(\x60{3,}|~{3,})/.exec(rows[line - 1] ?? '')?.[1]
  if (!marker) {
    return false
  }
  const script = code.replace(/\n$/, '').split('\n')
  const close = rows[line + script.length]?.trim()
  return Boolean(
    close?.startsWith(marker) &&
    close === marker[0]!.repeat(close.length) &&
    script.every((part, i) => rows[line + i] === part)
  )
}
