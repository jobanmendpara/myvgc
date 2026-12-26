import { text } from 'node:stream/consumers'

/**
 * The password the `superadmin` command is given when its input isn't a terminal, as when CI pipes
 * it in: all of `input`, one line, without its line break.
 */
export async function pipedPassword(input: NodeJS.ReadableStream): Promise<string> {
  const password = (await text(input)).replace(/\r?\n$/, '')
  if (!password) {
    throw new Error(
      'No password. Run this in a terminal (with Docker, add -it: docker compose exec -it app …) or pipe the password in.',
    )
  }
  if (/[\r\n]/.test(password)) {
    throw new Error('Pipe in the password on one line; nothing was changed.')
  }
  return password
}
