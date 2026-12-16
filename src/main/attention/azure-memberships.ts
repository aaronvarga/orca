import { z } from 'zod'
import { authorizedReader } from '../azure-devops/boards-client'
const cache = new Map<string, { expires: number; ids: Set<string> }>()
export async function memberships(
  connection: Parameters<typeof authorizedReader>[0],
  me: string,
  signal: AbortSignal
) {
  const cached = cache.get(connection.revision)
  if (cached && cached.expires > Date.now()) {
    return cached.ids
  }
  const ids = new Set<string>()
  try {
    const url = new URL(connection.baseUrl)
    if (url.origin === 'https://dev.azure.com') {
      url.hostname = 'vssps.dev.azure.com'
    }
    const read = await authorizedReader(
      { ...connection, baseUrl: url.href.replace(/\/$/, '') },
      signal
    )
    const descriptor = z.union([
      z.string(),
      z
        .object({ identityType: z.string(), identifier: z.string() })
        .transform((v) => `${v.identityType};${v.identifier}`)
    ])
    const { value } = await read(
      '/_apis/identities',
      z.object({ value: z.array(z.object({ memberOf: z.array(descriptor) })) }),
      { searchParams: { identityIds: me, queryMembership: 'expanded' } }
    )
    const groups = value[0]?.memberOf ?? []
    for (let i = 0; i < groups.length; i += 50) {
      const page = await read(
        '/_apis/identities',
        z.object({ value: z.array(z.object({ id: z.string() })) }),
        { searchParams: { descriptors: groups.slice(i, i + 50).join(',') } }
      )
      for (const g of page.value) {
        ids.add(g.id)
      }
    }
    cache.set(connection.revision, { ids, expires: Date.now() + 900000 })
  } catch {
    signal.throwIfAborted()
    // Identity scope is optional for direct assignments.
    console.warn('Azure DevOps group assignments unavailable')
  }
  return ids
}
