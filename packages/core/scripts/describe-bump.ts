// `node scripts/describe-bump.ts <before> <after> <out>`: writes `title.txt` and `body.md`, the
// title and description of the pull request that takes `data/showdown/` from the copy in `before`
// to the one in `after` (DEV-481).
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type DataFiles, describeBump } from './bump-summary.ts'

async function read(folder: string): Promise<DataFiles> {
  const json = async (file: string) => JSON.parse(await readFile(join(folder, file), 'utf8'))
  const commits = (await json('commits.json')) as DataFiles['commits']
  const sets: DataFiles['sets'] = {}
  for (const mod of Object.keys(commits)) {
    if (existsSync(join(folder, `${mod}.json`))) sets[mod] = await json(`${mod}.json`)
  }
  return { commits, mods: await json('mods.json'), sets }
}

const [before, after, out] = process.argv.slice(2)
if (!before || !after || !out) throw new Error('Usage: describe-bump.ts <before> <after> <out>')
const { title, body } = describeBump(await read(before), await read(after))
await mkdir(out, { recursive: true })
await writeFile(join(out, 'title.txt'), `${title}\n`)
await writeFile(join(out, 'body.md'), body)
