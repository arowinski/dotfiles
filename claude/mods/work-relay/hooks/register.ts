import type { EngineInterface, Register } from 'claude-code'

// The branch's work item path; null outside a repo, on a branch with no item,
// or when several items list it.
async function findItem($: EngineInterface) {
  const { exitCode, stdout } = await $.process.run(['work-item'])

  return exitCode === 0 ? stdout.trim() : null
}

// Whether the item changed since the save began: a save turn that ended on a
// question or found no item must not reach /clear.
async function isWrittenSince($: EngineInterface, path: string, startedAt: number) {
  return (await $.fs.stat(path)).mtimeMs >= startedAt
}

// Backticks are how a model-written Next line drifts from the format.
function isEntryOf(line: string, branch: string) {
  const bare = line.replace(/`/g, '')

  return bare.startsWith(`- ${branch} `) || bare.startsWith(`- ${branch}:`)
}

// The item with Next cut to this branch's entry (other branches' lines belong
// to other sessions), and that entry for the transcript.
function forBranch(item: string, branch: string) {
  const entry: string[] = []
  let section = ''
  let isOurs = false

  const text = item
    .split('\n')
    .filter(line => {
      if (line.startsWith('## ')) {
        section = line.slice(3).trim()

        return true
      }

      if (section !== 'Next' || line.trim() === '') {
        return true
      }

      if (line.startsWith('- ')) {
        isOurs = isEntryOf(line, branch)
      }

      if (isOurs) {
        entry.push(line)
      }

      return isOurs
    })
    .join('\n')

  return { text, entry }
}

// Hands the fresh conversation the item as written: it was rewritten seconds
// ago, so /t read's drift checks would find nothing.
async function loadItem($: EngineInterface, path: string) {
  const branch = (await $.process.run(['git', 'branch', '--show-current'])).stdout.trim()
  const { text, entry } = forBranch(await $.fs.read(path), branch)
  const note = `The work item ${path}, as the previous session wrote it before /clear (other branches' Next lines left out):\n\n${text}`
  const appended = await $.session.append({ message: { type: 'user', content: [{ type: 'text', text: note }] } })

  if (appended.deny !== undefined) {
    $.ui.toast(`t fresh: item not loaded (${appended.deny}); run /t read`)

    return
  }

  $.ui.log([`t fresh: loaded ${path}`, ...(entry.length > 0 ? entry : [`no Next line for ${branch}`])].join('\n'))
}

// A top-level item; designs and topic files under <ITEM>/ have shapes of their own.
const ITEM_FILE = /\/claude\/work\/[^/]+\.md$/
const NEXT_LIKE = /^- .{0,60}?@`?[0-9a-f]{7,}/
// Anything between the sha and the colon is a status the line drifted into.
const NEXT_SHAPE = /^- `?[\w./-]+`? @`?[0-9a-f]{7,}`?:( \S|$)/
// Words that only ever describe state; "draft" or "open" also name scope.
const STEP_STATUS = /\b(merged|pushed|unpushed|committed|uncommitted|rebased|amended|in review|wip)\b/i

function sectionAt(text: string, index: number) {
  const heading = text.slice(0, index).match(/^## (.+)$/gm)?.pop()

  return heading === undefined ? '' : heading.slice(3).trim()
}

// The Next and Steps lines the write adds that carry a status; lines it leaves
// as they were are another session's to fix.
function driftIn(section: string, before: string, after: string) {
  const kept = new Set(before.split('\n'))
  const drift: string[] = []

  for (const line of after.split('\n')) {
    if (line.startsWith('## ')) {
      section = line.slice(3).trim()
    } else if (line.startsWith('- ') && !kept.has(line)) {
      const isOff =
        (section === 'Next' && NEXT_LIKE.test(line) && !NEXT_SHAPE.test(line)) ||
        (section === 'Steps' && STEP_STATUS.test(line))

      if (isOff) {
        drift.push(line)
      }
    }
  }

  return drift
}

function denial(drift: string[]) {
  return [
    'Work item: Next is `- <branch> @<sha>: <action>` and Steps carry no status; commits, pushes and PR state come from git and gh. Rewrite these lines:',
    ...drift,
  ].join('\n')
}

export const register: Register = on => {
  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    if (!ITEM_FILE.test(e.file_path)) {
      return next(e)
    }

    const text = await $.fs.read(e.file_path)
    const at = text.indexOf(e.old_string)
    const drift = at < 0 ? [] : driftIn(sectionAt(text, at), e.old_string, e.new_string)

    return drift.length > 0 ? { deny: denial(drift) } : next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    if (!ITEM_FILE.test(e.file_path)) {
      return next(e)
    }

    const before = await $.fs.read(e.file_path).catch(() => '')
    const drift = driftIn('', before, e.content)

    return drift.length > 0 ? { deny: denial(drift) } : next(e)
  }).catch(($, e, next) => next(e))

  // A /clear keeps the module loaded (no reload, no session.start), so this
  // survives into the fresh conversation; $.state is the session's.
  let saveStartedAt: number | null = null

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 't',
      description: 'Work item: save, read, list, or fresh (save, /clear, then load the item)',
    })

    return next(e)
  })

  // $.command.run rejects inside a hook the engine waits on, hence the timers.
  on('command.run', { command: 't' }, async ($, e) => {
    const [mode = '', ...rest] = e.args.trim().split(/\s+/)

    if (mode !== 'fresh') {
      $.clock.after(0, () => {
        $.command.run({ command: 'work', args: e.args.trim() }).catch(() => $.ui.toast('t: /work did not run'))
      })

      return { text: '' }
    }

    saveStartedAt = await $.clock.now()
    $.clock.after(0, () => {
      $.command.run({ command: 'work', args: ['save', ...rest].join(' ') }).catch(() => {
        saveStartedAt = null
        $.ui.toast('t fresh: /work save did not run')
      })
    })

    return { text: 'Saving the work item; /clear and loading it follow.' }
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    if (e.agentId !== undefined || saveStartedAt === null) {
      return result
    }

    const startedAt = saveStartedAt
    saveStartedAt = null
    const path = await findItem($)

    if (e.reason !== 'answer' || path === null || !(await isWrittenSince($, path, startedAt))) {
      $.ui.toast('t fresh: work item unchanged, not clearing')

      return result
    }

    $.clock.after(0, () => {
      $.command
        .run({ command: 'clear' })
        .then(() => loadItem($, path))
        .catch(() => $.ui.toast('t fresh: /clear or loading the item failed'))
    })

    return result
  })
}
