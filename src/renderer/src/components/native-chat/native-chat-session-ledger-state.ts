import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useNativeChatSessionLedger = create(
  persist(() => ({ open: false }), { name: 'orca-chat-session-ledger' })
)

export function toggleNativeChatSessionLedger(): void {
  useNativeChatSessionLedger.setState(({ open }) => ({ open: !open }))
}
