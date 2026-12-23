import type { EngineInterface, Register, Timer } from 'claude-code'

// Past the 16 min p90 gap between turns, inside the 1h prompt cache, and before
// claude-panes parks the session at 30 min.
const IDLE_MS = 20 * 60_000
const IDLE_FLOOR_TOKENS = 150_000
const IDLE_INSTRUCTIONS =
  'Quote the last assistant message in full, with any question it asks and the options it offers: the user answers it when they come back.'
// Drawn by context-gauge on the hint line.
const compactAt = { plugin: 'work-relay', key: 'compactAt' } as const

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

// Hands the conversation the item as it stands, without /t read's drift checks:
// those take a model turn, and after /t fresh the item was rewritten seconds ago.
async function loadItem($: EngineInterface, path: string, label: string, provenance: string) {
  const branch = (await $.process.run(['git', 'branch', '--show-current'])).stdout.trim()
  const { text, entry } = forBranch(await $.fs.read(path), branch)
  const note = `The work item ${path}, ${provenance} (other branches' Next lines left out):\n\n${text}`
  const appended = await $.session.append({ message: { type: 'user', content: [{ type: 'text', text: note }] } })

  if (appended.deny !== undefined) {
    $.ui.toast(`${label}: item not loaded (${appended.deny}); run /t read`)

    return
  }

  $.ui.log([`${label}: loaded ${path}`, ...(entry.length > 0 ? entry : [`no Next line for ${branch}`])].join('\n'))
}

// claude holds a caffeinate child while a turn or a background agent runs, the
// signal claude-panes parks on. The API has no pid: the shell's parent is claude.
async function isBusy($: EngineInterface) {
  return (await $.process.run(['sh', '-c', 'pgrep -P "$PPID" -x caffeinate'])).exitCode === 0
}

async function isOverIdleFloor($: EngineInterface) {
  return ((await $.session.usage()).context.tokens ?? 0) >= IDLE_FLOOR_TOKENS
}

async function compactIdle($: EngineInterface) {
  if (!(await isOverIdleFloor($)) || (await isBusy($))) {
    return
  }

  const compacted = await $.session.compact({ instructions: IDLE_INSTRUCTIONS })

  if (compacted.skip !== undefined) {
    return
  }

  // The summarizer's own request is in no transcript; this line lets a retro
  // check that it reads the conversation from the prompt cache.
  const { tokensBefore, tokensAfter, usage } = compacted
  const spent = usage
    ? `; summarizer read ${usage.cache_read_input_tokens} cached, wrote ${usage.cache_creation_input_tokens}, ${usage.input_tokens} uncached, ${usage.output_tokens} out`
    : ''
  $.ui.log(`idle compact: ${tokensBefore ?? '?'} → ${tokensAfter ?? '?'} tokens${spent}`)

  const path = await findItem($)

  if (path !== null) {
    await loadItem($, path, 'idle compact', 'as it stands on disk; the summary above may be newer')
  }
}

// A top-level item; designs and topic files under <ITEM>/ have shapes of their own.
const ITEM_FILE = /\/claude\/work\/[^/]+\.md$/
const NEXT_LIKE = /^- .{0,60}?@`?[0-9a-f]{7,}/
// Anything between the sha and the colon is a status the line drifted into.
const NEXT_SHAPE = /^- `?[\w./-]+`? @`?[0-9a-f]{7,}`?:( \S|$)/
// Words that only ever describe state; "draft" or "open" also name scope.
const STEP_STATUS = /\b(merged|pushed|unpushed|committed|uncommitted|rebased|amended|in review|wip)\b/i
// A decision credited to the user without their words is the model's own call.
const UNQUOTED_USER = /\(user \d\d-\d\d(?!: ["“])/
// So is one quoting only assent ("fine, go"): it answered a question, it didn't settle the decision.
const ASSENT_QUOTE =
  /\(user \d\d-\d\d: ["“](?:(?:ok(?:ay)?|y|yes|yep|yup|yeah|sure|fine|agreed?|lgtm|go|on|ahead|then|with|it|do|let'?s|continue|proceed|sounds|good|ffs)\b[\s,.!]*)+["”]/i

function sectionAt(text: string, index: number) {
  const heading = text.slice(0, index).match(/^## (.+)$/gm)?.pop()

  return heading === undefined ? '' : heading.slice(3).trim()
}

// The Next and Steps lines the write adds that carry a status, and the Decisions
// lines it adds that credit the user without a quote; lines it leaves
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
        (section === 'Steps' && STEP_STATUS.test(line)) ||
        (section === 'Decisions' && (UNQUOTED_USER.test(line) || ASSENT_QUOTE.test(line)))

      if (isOff) {
        drift.push(line)
      }
    }
  }

  return drift
}

function denial(drift: string[]) {
  return [
    'Work item: Next is `- <branch> @<sha>: <action>` and Steps carry no status; commits, pushes and PR state come from git and gh. A user decision quotes the words that settled it, `(user MM-DD: "<their words>")`; without them, or with only an assent to quote ("go", "fine, go"), it is `(assumed MM-DD)`. Rewrite these lines:',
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
  let idleTimer: Timer | null = null

  // Whether a timer was running, so its fire time needs clearing.
  const stopIdleTimer = () => {
    const wasRunning = idleTimer !== null
    idleTimer?.cancel()
    idleTimer = null

    return wasRunning
  }

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 't',
      description: 'Work item: save, read, list, or fresh (save, /clear, then load the item)',
    })
    // A reload cancels the timer but keeps $.state.
    await $.state.set(compactAt, null)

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

  // Any main turn, typed or not (a task notification, /loop, a teammate's message).
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined && stopIdleTimer()) {
      await $.state.set(compactAt, null)
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    if (e.agentId !== undefined) {
      return result
    }

    if (stopIdleTimer()) {
      await $.state.set(compactAt, null)
    }

    if (e.reason === 'answer' && (await isOverIdleFloor($))) {
      idleTimer = $.clock.after(IDLE_MS, () => {
        idleTimer = null
        $.state
          .set(compactAt, null)
          .then(() => compactIdle($))
          // Rejects when a turn started meanwhile.
          .catch(error => $.ui.log(`idle compact: ${error}`, { to: 'debug' }))
      })
      await $.state.set(compactAt, (await $.clock.now()) + IDLE_MS)
    }

    if (saveStartedAt === null) {
      return result
    }

    const startedAt = saveStartedAt
    saveStartedAt = null
    const path = await findItem($)

    if (e.reason !== 'answer' || path === null || !(await isWrittenSince($, path, startedAt))) {
      $.ui.toast('t fresh: work item unchanged, not clearing')

      return result
    }

    if (stopIdleTimer()) {
      await $.state.set(compactAt, null)
    }

    $.clock.after(0, () => {
      $.command
        .run({ command: 'clear' })
        .then(() => loadItem($, path, 't fresh', 'as the previous session wrote it before /clear'))
        .catch(() => $.ui.toast('t fresh: /clear or loading the item failed'))
    })

    return result
  })
}
