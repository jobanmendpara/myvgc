// Runs a script that talks to Orbit's API against a small Orbit of its own, an HTTP server on a
// free port, and returns the exit code, what was printed and the requests made.
import { execFile } from 'node:child_process'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'

const PAGE = '/api/public/v1'
const WORKSPACE = `${PAGE}/workspaces/w1`

const STATUSES = [
  { id: 's-backlog', name: 'Backlog', category: 'unstarted' },
  { id: 's-todo', name: 'To Do', category: 'unstarted' },
  { id: 's-progress', name: 'In progress', category: 'started' },
  { id: 's-review', name: 'In review', category: 'started' },
  { id: 's-done', name: 'Done', category: 'completed' },
  { id: 's-not-planned', name: 'Not planned', category: 'cancelled' },
  { id: 's-duplicate', name: 'Duplicate', category: 'duplicate' },
]
const LABELS = [
  { id: 'l-bug', name: 'Bug' },
  { id: 'l-chore', name: 'Chore' },
]

export interface Task {
  identifier: string
  title: string
  description?: string
  status_id?: string
  comments?: { body: string; created_at: string }[]
}

/** A write the script made: its path under the workspace, and its JSON body or raw text. */
export interface Write {
  method: string
  path: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any
}

export interface Options {
  tasks?: Task[]
  labels?: typeof LABELS
  projectKey?: string
  /** How many tasks or other items a page holds, to try paging. */
  pageSize?: number
  /** A request to refuse, such as `POST /tasks`, and how often (always when unset). */
  fail?: { request: string; status: number; code: string; times?: number }
}

export interface Run {
  code: number
  stdout: string
  stderr: string
  writes: Write[]
  /** Every request, as `GET /tasks`, with the path under the workspace where there is one. */
  requests: string[]
  tokens: Set<string | undefined>
  /** The stub's address, which nothing a script prints may hold. */
  url: string
}

async function read(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf8')
}

/** Returns a function that runs `script` (a path in the repo) with `base` and `env` added. */
export function orbitScript(script: string, base: Record<string, string> = {}) {
  return async function run(
    env: Record<string, string> = {},
    options: Options = {},
    args: string[] = [],
  ): Promise<Run> {
    const tasks = (options.tasks ?? []).map((task, index) => ({
      id: `t${index}`,
      version: 1,
      description: '',
      status_id: 's-todo',
      ...task,
    }))
    const writes: Write[] = []
    const requests: string[] = []
    const tokens = new Set<string | undefined>()
    let failures = options.fail?.times ?? Infinity

    async function answer(request: IncomingMessage, response: ServerResponse) {
      const url = new URL(request.url!, 'http://stub')
      const path = url.pathname.replace(WORKSPACE, '').replace(PAGE, '')
      const text = await read(request)
      const name = `${request.method} ${path}`
      requests.push(name)
      tokens.add(request.headers.authorization)

      const send = (status: number, body: unknown) => {
        response.writeHead(status, { 'Content-Type': 'application/json' })
        response.end(JSON.stringify(body))
      }
      /** A page of `items`. As Orbit does, refuses a parameter the list doesn't take. */
      const list = (items: unknown[], takes: string[] = []) => {
        const known = ['cursor', 'limit', ...takes]
        if ([...url.searchParams.keys()].some((key) => !known.includes(key)))
          return send(400, { code: 'invalid_request' })
        const size = options.pageSize ?? 100
        const from = Number(url.searchParams.get('cursor') ?? 0)
        const next = from + size < items.length ? String(from + size) : null
        send(200, { items: items.slice(from, from + size), next_cursor: next })
      }

      if (request.method !== 'GET') {
        const json = request.headers['content-type'] === 'application/json'
        writes.push({ method: request.method!, path, body: json ? JSON.parse(text) : text })
      }
      if (options.fail?.request === name && failures > 0) {
        failures--
        return send(options.fail.status, { code: options.fail.code })
      }

      if (name === 'GET /me') return send(200, { workspace: { id: 'w1' } })
      if (name === 'GET /projects') {
        if (url.search) return send(400, { code: 'invalid_request' })
        return list([
          { id: 'p0', key: 'OTHER' },
          { id: 'p1', key: options.projectKey ?? 'MYVGC' },
        ])
      }
      if (name === 'GET /projects/p1/statuses') return list(STATUSES)
      if (name === 'GET /projects/p1/labels') return list(options.labels ?? LABELS)
      if (name === 'GET /tasks') {
        // As Orbit does, a search also finds part of a title or a description.
        const q = url.searchParams.get('q')!.toLowerCase()
        return list(
          tasks.filter((task) => `${task.title}\n${task.description}`.toLowerCase().includes(q)),
          ['q', 'project_id'],
        )
      }
      if (name === 'POST /tasks') return send(201, { identifier: 'MYVGC-900' })

      const [, identifier, rest] = /^\/tasks\/([^/]+)(?:\/(.+))?$/.exec(path) ?? []
      const task = tasks.find((each) => each.identifier === identifier)
      if (!task) return send(404, { code: 'not_found' })
      if (name.startsWith('GET') && rest === 'comments') return list(task.comments ?? [])
      if (name.startsWith('GET') && !rest) return send(200, task)
      if (request.method === 'PATCH' && !rest) {
        const { expected_version, ...changes } = JSON.parse(text)
        if (expected_version !== task.version) return send(409, { code: 'conflict' })
        Object.assign(task, changes, { version: task.version + 1 })
        return send(200, task)
      }
      if (request.method === 'POST') return send(201, { id: 'c1' })
      return send(404, { code: 'route_not_found' })
    }

    const server = createServer((request, response) => void answer(request, response))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    try {
      return await new Promise((resolve) => {
        execFile(
          join(import.meta.dirname, '..', script),
          args,
          {
            env: {
              ...process.env,
              ORBIT_URL: url,
              ORBIT_TOKEN: 'orb_test',
              ORBIT_PROJECT_KEY: 'MYVGC',
              ORBIT_RETRIES: '0',
              RUNNER_IP_URL: '',
              ...base,
              ...env,
            },
          },
          (error, stdout, stderr) =>
            resolve({
              code: error ? Number(error.code) : 0,
              stdout,
              stderr,
              writes,
              requests,
              tokens,
              url,
            }),
        )
      })
    } finally {
      server.close()
    }
  }
}
