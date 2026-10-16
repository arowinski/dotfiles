import { expect, test } from 'claude-code/testing'

test('puts Workflow behind ToolSearch, keeping its description', async ($, on) => {
  on('tool.describe', ($, e) => ({ description: e.description }))

  expect(await $.tool.describe({ tool: 'Workflow', description: 'Run a workflow' })).toEqual({
    description: 'Run a workflow',
    isDeferred: true,
  })
})

test('leaves other tools where the engine lists them', async ($, on) => {
  on('tool.describe', ($, e) => ({ description: e.description }))

  expect(await $.tool.describe({ tool: 'Bash', description: 'Run a command' })).toEqual({ description: 'Run a command' })
})
