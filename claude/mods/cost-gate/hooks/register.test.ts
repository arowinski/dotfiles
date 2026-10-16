import { expect, test } from 'claude-code/testing'
import type { Engine, On } from 'claude-code/testing'

const engine = (on: On) => {
  const ran: string[] = []
  on('prompt.submit', ($, e) => ({ text: e.text }))
  on('tool.call', ($, e) => {
    ran.push(e.tool === 'Skill' ? e.skill : e.tool === 'Workflow' ? e.name ?? 'script' : e.tool)

    return { result: 'ok' }
  })

  return ran
}

const say = ($: Engine, text: string) => $.prompt.submit({ text })
const deepResearch = ($: Engine) => $.tool.call({ tool: 'Skill', skill: 'anthropic-skills:deep-research' })

test('holds a deep-research run the prompt did not ask for, and launches it after the user replies', async ($, on) => {
  const ran = engine(on)
  await say($, 'research standing desks under 2000 zl')

  const held = await deepResearch($)
  expect(held.deny).toContain('deep-research run costs')
  expect(ran).toEqual([])

  await deepResearch($)
  expect(ran).toEqual([])

  await say($, 'yes go')
  await deepResearch($)
  expect(ran).toEqual(['anthropic-skills:deep-research'])
})

test('holds again on a later unasked launch once a held one has gone through', async ($, on) => {
  const ran = engine(on)
  await say($, 'research desks')
  await deepResearch($)
  await say($, 'go')
  await deepResearch($)
  await say($, 'now research chairs')

  expect((await deepResearch($)).deny).toContain('deep-research run costs')
  expect(ran).toEqual(['anthropic-skills:deep-research'])
})

test('launches deep research when the prompt asks for it by name', async ($, on) => {
  const ran = engine(on)
  await say($, 'do a Deep Research on standing desks')

  await deepResearch($)
  expect(ran).toEqual(['anthropic-skills:deep-research'])
})

test('leaves other skills alone', async ($, on) => {
  const ran = engine(on)
  await say($, 'commit this')

  await $.tool.call({ tool: 'Skill', skill: 'commit' })
  expect(ran).toEqual(['commit'])
})

test('lets review-fanout and resumed runs through, holds an unasked ad-hoc workflow', async ($, on) => {
  const ran = engine(on)
  await say($, 'review my changes')

  await $.tool.call({ tool: 'Workflow', name: 'review-fanout', args: {} })
  await $.tool.call({ tool: 'Workflow', resumeFromRunId: 'wf_1' })
  const held = await $.tool.call({ tool: 'Workflow', script: 'export const meta = {}' })

  expect(held.deny).toContain('workflow run costs')
  expect(ran).toEqual(['review-fanout', 'script'])
})

test('launches an ad-hoc workflow when the prompt asks for a workflow', async ($, on) => {
  const ran = engine(on)
  await say($, 'run this as a workflow')

  await $.tool.call({ tool: 'Workflow', script: 'export const meta = {}' })
  expect(ran).toEqual(['script'])
})

test('appends the cost note to Workflow and the model note to Agent, leaving other tools alone', async ($, on) => {
  on('tool.describe', ($, e) => ({ description: e.description }))

  expect((await $.tool.describe({ tool: 'Workflow', description: 'Run a workflow' })).description).toMatch(
    /^Run a workflow\n\nCost: .*journal\.jsonl/s,
  )
  expect((await $.tool.describe({ tool: 'Agent', description: 'Launch an agent' })).description).toMatch(
    /^Launch an agent\n\nSet `model` for the job/,
  )
  expect(await $.tool.describe({ tool: 'Bash', description: 'Run a command' })).toEqual({ description: 'Run a command' })
})
