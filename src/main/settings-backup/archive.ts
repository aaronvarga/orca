import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto'

import { z } from 'zod'

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 32, (error, key) => (error ? reject(error) : resolve(key)))
  )
}
export const limit = 16 * 1024 * 1024
const format = 'orca-settings-v1'
const envelope = lazyZodSchema(() =>
  z
    .object({
      format: z.literal(format),
      salt: z.base64(),
      iv: z.base64(),
      tag: z.base64(),
      data: z.base64()
    })
    .strict()
)

export async function seal(payload: unknown, password: string) {
  const salt = randomBytes(16),
    iv = randomBytes(12)
  const key = await derive(password, salt)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([cipher.update(JSON.stringify(payload)), cipher.final()])
  const json = JSON.stringify({
    format,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64')
  })
  if (Buffer.byteLength(json) > limit) {
    throw new Error('Settings exceed the backup size limit.')
  }
  return json
}
export async function unseal(json: string, password: string): Promise<unknown> {
  if (Buffer.byteLength(json) > limit) {
    throw new Error('Backup too large')
  }
  const input = envelope.parse(JSON.parse(json))
  const salt = Buffer.from(input.salt, 'base64'),
    iv = Buffer.from(input.iv, 'base64'),
    tag = Buffer.from(input.tag, 'base64')
  if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16) {
    throw new Error('Invalid backup')
  }
  const key = await derive(password, salt)
  const cipher = createDecipheriv('aes-256-gcm', key, iv)
  cipher.setAuthTag(tag)
  return JSON.parse(
    Buffer.concat([cipher.update(Buffer.from(input.data, 'base64')), cipher.final()]).toString(
      'utf8'
    )
  )
}
