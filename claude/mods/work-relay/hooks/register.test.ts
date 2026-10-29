import { expect, mock, test } from 'claude-code/testing'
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
  }

  on('session.start', ($, e) => ({ cwd: e.cwd }))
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
