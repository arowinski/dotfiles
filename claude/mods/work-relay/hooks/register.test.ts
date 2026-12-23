import { expect, mock, test } from 'claude-code/testing'
import type { SessionCompactResult } from 'claude-code'
import type { Engine, On } from 'claude-code/testing'

const ITEM = '/repo/.git/claude/work/ENG-1.md'

const ITEM_TEXT = [
  '# ENG-1 Credits page',
  '',
  '## Decisions',
  '- Dates in the local zone (user 10-16)',
  '',
  '## Next',
  '- credits-csv @1111111: add the export button',
  '  - then: PR',
  '- credits @2222222: build the stacked table',
  '  - then: commit',
  '',
  '## Gotchas',
  '- `just lint` needs MIX_ENV=test',
].join('\n')

const SUMMARY = { role: 'user', text: 'Summary of the conversation so far.', toolUses: [] } as const

const harness = (on: On) => {
  const clock = mock.clock(on, { now: 1000 })
  const session = mock.session(on)
  const seen = {
    commands: [] as string[],
    toasts: [] as string[],
    logs: [] as string[],
    item: { exitCode: 0, stdout: `${ITEM}\n` },
    itemText: ITEM_TEXT,
    branch: 'credits',
    mtimeMs: 2000,
    contextTokens: 200_000,
    isBusy: false,
    compactions: [] as string[],
    compacted: { messages: [SUMMARY] } as SessionCompactResult,
    compactAt: undefined as number | null | undefined,
  }

  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('state.set', { plugin: 'work-relay', key: 'compactAt' }, ($, e, next) => {
    seen.compactAt = e.value

    return next(e)
  })
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: seen.contextTokens, window: 1_000_000 }, rateLimits: [] } }))
  on('session.compact', ($, e) => {
    seen.compactions.push(e.instructions ?? '')

    return seen.compacted
  })
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  on('command.run', ($, e) => {
    seen.commands.push(`/${e.command} ${e.args}`.trim())

    return { text: '' }
  })
  on('process.run', ($, e) => {
    if (e.argv[0] === 'git') {
      expect(e.argv).toEqual(['git', 'branch', '--show-current'])

      return { value: { exitCode: 0, stdout: `${seen.branch}\n`, stderr: '' } }
    }

    if (e.argv[0] === 'sh') {
      expect(e.argv).toEqual(['sh', '-c', 'pgrep -P "$PPID" -x caffeinate'])

      return { value: { exitCode: seen.isBusy ? 0 : 1, stdout: '', stderr: '' } }
    }

    expect(e.argv).toEqual(['work-item'])

    return { value: { ...seen.item, stderr: '' } }
  })
  on('fs.stat', ($, e) => {
    expect(e.path).toEqual(ITEM)

    return { value: { kind: 'file', size: 1, mtimeMs: seen.mtimeMs, isLink: false } }
  })
  on('fs.read', ($, e) => {
    expect(e.path).toEqual(ITEM)

    return { value: seen.itemText }
  })
  on('turn.complete', () => ({ text: '' }))
  on('ui.toast', ($, e) => {
    seen.toasts.push(e.text)

    return { value: undefined }
  })
  on('ui.log', ($, e) => {
    seen.logs.push(e.text)

    return { value: undefined }
  })

  const loaded = () =>
    session.appended().map(row => row.message.content.map(block => ('text' in block ? block.text : '')).join(''))

  return { clock, seen, loaded }
}

const t = async ($: Engine, args = 'fresh') => {
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })

  return $.command.run({ command: 't', args })
}

const complete = ($: Engine, fields: { reason?: 'answer' | 'aborted'; agentId?: string } = {}) => {
  const reason = fields.reason ?? 'answer'

  return $.turn.complete({
    turnId: 't1',
    answer: '',
    durationMs: 1,
    isAborted: reason === 'aborted',
    reason,
    agentId: fields.agentId,
  })
}

const runFresh = async ($: Engine, clock: { settle: () => Promise<void> }) => {
  await t($)
  await clock.settle()
  await complete($)
  await clock.settle()
}

test('fresh saves, clears, then loads the item without other branches’ Next lines', async ($, on) => {
  const { clock, seen, loaded } = harness(on)

  await runFresh($, clock)

  expect(seen.commands).toEqual(['/work save', '/clear'])
  expect(loaded()).toEqual([
    [
      `The work item ${ITEM}, as the previous session wrote it before /clear (other branches' Next lines left out):`,
      '',
      '# ENG-1 Credits page',
      '',
      '## Decisions',
      '- Dates in the local zone (user 10-16)',
      '',
      '## Next',
      '- credits @2222222: build the stacked table',
      '  - then: commit',
      '',
      '## Gotchas',
      '- `just lint` needs MIX_ENV=test',
    ].join('\n'),
  ])
  expect(seen.logs).toEqual([`t fresh: loaded ${ITEM}\n- credits @2222222: build the stacked table\n  - then: commit`])
})

test('finds a Next entry whose branch is in backticks', async ($, on) => {
  const { clock, seen } = harness(on)

  seen.itemText = '## Next\n- `credits` @3333333: open the PR'
  await runFresh($, clock)

  expect(seen.logs).toEqual([`t fresh: loaded ${ITEM}\n- \`credits\` @3333333: open the PR`])
})

test('says so when the branch has no Next line', async ($, on) => {
  const { clock, seen } = harness(on)

  seen.branch = 'credits-done'
  await runFresh($, clock)

  expect(seen.logs).toEqual([`t fresh: loaded ${ITEM}\nno Next line for credits-done`])
})

test('waits past a subagent turn for the main turn', async ($, on) => {
  const { clock, seen } = harness(on)

  await t($)
  await clock.settle()
  await complete($, { agentId: 'agent-1' })
  await clock.settle()
  expect(seen.commands).toEqual(['/work save'])

  await complete($)
  await clock.settle()
  expect(seen.commands).toEqual(['/work save', '/clear'])
})

test('keeps the conversation when the item was not rewritten', async ($, on) => {
  const { clock, seen, loaded } = harness(on)

  seen.mtimeMs = 500
  await runFresh($, clock)

  expect(seen.commands).toEqual(['/work save'])
  expect(loaded()).toEqual([])
  expect(seen.toasts).toEqual(['t fresh: work item unchanged, not clearing'])
})

test('keeps the conversation when the branch has no item', async ($, on) => {
  const { clock, seen } = harness(on)

  seen.item = { exitCode: 1, stdout: '' }
  await runFresh($, clock)

  expect(seen.commands).toEqual(['/work save'])
})

test('keeps the conversation when the save was interrupted', async ($, on) => {
  const { clock, seen } = harness(on)

  await t($)
  await clock.settle()
  await complete($, { reason: 'aborted' })
  await clock.settle()

  expect(seen.commands).toEqual(['/work save'])
})

test('passes a note after fresh on to the save', async ($, on) => {
  const { clock, seen } = harness(on)

  await t($, 'fresh  next: the CSV export')
  await clock.settle()

  expect(seen.commands).toEqual(['/work save next: the CSV export'])
})

test('forwards other modes to the work skill without clearing', async ($, on) => {
  const { clock, seen, loaded } = harness(on)

  await t($, 'read')
  await clock.settle()
  await complete($)
  await clock.settle()

  expect(seen.commands).toEqual(['/work read'])
  expect(loaded()).toEqual([])
  expect(seen.toasts).toEqual([])
})

test('ignores turns outside a fresh', async ($, on) => {
  const { clock, seen } = harness(on)

  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  await complete($)
  await clock.settle()

  expect(seen.commands).toEqual([])
  expect(seen.toasts).toEqual([])
})

const IDLE_MS = 20 * 60_000

test('compacts a main session once it has been idle 20 minutes', async ($, on) => {
  const { clock, seen } = harness(on)

  await complete($)
  await clock.advance(IDLE_MS - 1)
  expect(seen.compactions).toEqual([])

  await clock.advance(1)
  expect(seen.compactions.length).toEqual(1)
  expect(seen.compactions[0]).toContain('Quote the last assistant message in full')
})

test('loads the item after an idle compaction, saying the summary may be newer', async ($, on) => {
  const { clock, loaded } = harness(on)

  await complete($)
  await clock.advance(IDLE_MS)

  expect(loaded().map(note => note.split('\n')[0])).toEqual([
    `The work item ${ITEM}, as it stands on disk; the summary above may be newer (other branches' Next lines left out):`,
  ])
})

test('logs what the summarizer read from the cache', async ($, on) => {
  const { clock, seen } = harness(on)

  seen.compacted = {
    messages: [SUMMARY],
    tokensBefore: 412_000,
    tokensAfter: 31_000,
    usage: { input_tokens: 3, output_tokens: 5_800, cache_read_input_tokens: 405_000, cache_creation_input_tokens: 0 },
  }
  await complete($)
  await clock.advance(IDLE_MS)

  expect(seen.logs[0]).toEqual(
    'idle compact: 412000 → 31000 tokens; summarizer read 405000 cached, wrote 0, 3 uncached, 5800 out',
  )
})

test('records when the idle compaction will fire', async ($, on) => {
  const { clock, seen } = harness(on)

  await clock.set(5_000)
  await complete($)

  expect(seen.compactAt).toEqual(5_000 + IDLE_MS)
})

test('clears the fire time when a main turn starts', async ($, on) => {
  const { seen } = harness(on)

  await complete($)
  await $.turn.start({ text: 'next', turnId: 't2' })

  expect(seen.compactAt).toEqual(null)
})

test('a reload clears the fire time its cancelled timer left', async ($, on) => {
  const { seen } = harness(on)

  await complete($)
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })

  expect(seen.compactAt).toEqual(null)
})

test('the clear in /t fresh stops the idle compaction', async ($, on) => {
  const { clock, seen } = harness(on)

  await runFresh($, clock)
  await clock.advance(IDLE_MS)

  expect(seen.compactAt).toEqual(null)
  expect(seen.compactions).toEqual([])
})

test('a main turn starting before 20 minutes keeps the session as it is', async ($, on) => {
  const { clock, seen } = harness(on)

  await complete($)
  await clock.advance(IDLE_MS / 2)
  await $.turn.start({ text: '', turnId: 't2' })
  await clock.advance(IDLE_MS)

  expect(seen.compactions).toEqual([])
})

test('subagent turns neither hold off nor start the idle compaction', async ($, on) => {
  const { clock, seen } = harness(on)

  await complete($)
  await clock.advance(IDLE_MS / 2)
  await $.turn.start({ text: 'review', turnId: 'a1', agentId: 'agent-1' })
  await complete($, { agentId: 'agent-1' })
  await clock.advance(IDLE_MS / 2)
  expect(seen.compactions.length).toEqual(1)

  await clock.advance(IDLE_MS)
  expect(seen.compactions.length).toEqual(1)
})

test('an interrupted turn starts no idle compaction', async ($, on) => {
  const { clock, seen } = harness(on)

  await complete($, { reason: 'aborted' })
  await clock.advance(IDLE_MS)

  expect(seen.compactions).toEqual([])
})

test('leaves an idle session under 150K tokens as it is', async ($, on) => {
  const { clock, seen } = harness(on)

  seen.contextTokens = 149_999
  await complete($)
  await clock.advance(IDLE_MS)

  expect(seen.compactions).toEqual([])
})

test('leaves an idle session with background work running as it is', async ($, on) => {
  const { clock, seen } = harness(on)

  seen.isBusy = true
  await complete($)
  await clock.advance(IDLE_MS)

  expect(seen.compactions).toEqual([])
})

test('compacts an idle session on a branch with no item, loading nothing', async ($, on) => {
  const { clock, seen, loaded } = harness(on)

  seen.item = { exitCode: 1, stdout: '' }
  await complete($)
  await clock.advance(IDLE_MS)

  expect(seen.compactions.length).toEqual(1)
  expect(loaded()).toEqual([])
})

test('loads nothing when a hook vetoes the idle compaction', async ($, on) => {
  const { clock, seen, loaded } = harness(on)

  seen.compacted = { skip: 'held by another plugin' }
  await complete($)
  await clock.advance(IDLE_MS)

  expect(loaded()).toEqual([])
  expect(seen.logs).toEqual([])
})

const writes = (on: On, files: Record<string, string>) => {
  const written: string[] = []

  on('fs.read', ($, e) => (e.path in files ? { value: files[e.path] } : { error: new Error('ENOENT') }))
  on('tool.call', ($, e) => {
    written.push(e.tool === 'Edit' || e.tool === 'Write' ? e.file_path : e.tool)

    return { result: 'ok' }
  })

  return written
}

const edit = ($: Engine, old_string: string, new_string: string, file_path = ITEM) =>
  $.tool.call({ tool: 'Edit', file_path, old_string, new_string })

test('refuses a Next line with a status between the sha and the colon', async ($, on) => {
  const written = writes(on, { [ITEM]: ITEM_TEXT })
  const line = '- credits @3333333 (pushed, draft PR #12): address review'

  const refused = await edit($, '- credits @2222222: build the stacked table', line)

  expect(refused.deny).toContain(line)
  expect(written).toEqual([])
})

test('takes a well-shaped Next line, one whose steps sit below it, and a topic line with no sha', async ($, on) => {
  const written = writes(on, { [ITEM]: ITEM_TEXT })

  await edit($, '- credits @2222222: build the stacked table', '- credits @3333333: address #12 review')
  await edit($, '- credits @2222222: build the stacked table', '- credits @3333333:')
  await edit($, '- credits @2222222: build the stacked table', '- export: decide the CSV columns')

  expect(written).toEqual([ITEM, ITEM, ITEM])
})

const WITH_STEPS = ITEM_TEXT.replace('## Next', '## Steps\n- credits: stacked table · PR #12\n\n## Next')

test('refuses a status word an Edit adds to Steps', async ($, on) => {
  const written = writes(on, { [ITEM]: WITH_STEPS })

  const refused = await edit($, '- credits: stacked table · PR #12', '- credits: stacked table · PR #12, merged 10-20')

  expect(refused.deny).toContain('merged 10-20')
  expect(written).toEqual([])
})

test('refuses a Write whose Steps carry a status', async ($, on) => {
  const written = writes(on, { [ITEM]: WITH_STEPS })

  const refused = await $.tool.call({ tool: 'Write', file_path: ITEM, content: WITH_STEPS.replace('PR #12', 'PR #12 (pushed)') })

  expect(refused.deny).toContain('(pushed)')
  expect(written).toEqual([])
})

test('refuses a decision credited to the user without their words', async ($, on) => {
  const written = writes(on, { [ITEM]: ITEM_TEXT })
  const line = '- Skip the snapshot ticket (user 11-04)'

  const refused = await edit($, '- Dates in the local zone (user 10-16)', `- Dates in the local zone (user 10-16)\n${line}`)

  expect(refused.deny).toContain(line)
  expect(written).toEqual([])
})

test('refuses a decision credited to the user with only an assent to quote', async ($, on) => {
  const written = writes(on, { [ITEM]: ITEM_TEXT })
  const line = '- Keep environment off the manager form (user 12-17: "fine, go")'

  const refused = await edit($, '- Dates in the local zone (user 10-16)', `- Dates in the local zone (user 10-16)\n${line}`)

  expect(refused.deny).toContain(line)
  expect(written).toEqual([])
})

test('takes a user decision that quotes them and an assumed one', async ($, on) => {
  const written = writes(on, { [ITEM]: ITEM_TEXT })
  const kept = '- Dates in the local zone (user 10-16)'

  await edit($, kept, `${kept}\n- Skip the snapshot ticket (user 11-04: "skip it")`)
  await edit($, kept, `${kept}\n- Skip the snapshot ticket (assumed 11-04)`)

  expect(written).toEqual([ITEM, ITEM])
})

test('leaves alone a drifted line the edit keeps as it was', async ($, on) => {
  const kept = '- credits @2222222 (uncommitted): build the stacked table'
  const written = writes(on, { [ITEM]: ITEM_TEXT.replace('- credits @2222222: build the stacked table', kept) })

  await edit($, `${kept}\n  - then: commit`, `${kept}\n  - then: commit and push`)

  expect(written).toEqual([ITEM])
})

test('leaves alone files under the item folder', async ($, on) => {
  const topic = '/repo/.git/claude/work/ENG-1/notes.md'
  const written = writes(on, { [topic]: '## Next\n- a' })

  await edit($, '- a', '- credits @3333333 (pushed): x', topic)

  expect(written).toEqual([topic])
})
