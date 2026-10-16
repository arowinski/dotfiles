import type { EngineInterface, Register, ToolCallResult } from 'claude-code'
import type { Gate } from '../types'

const PROMPT = { plugin: 'cost-gate', key: 'prompt' } as const
const HELD = { plugin: 'cost-gate', key: 'held' } as const

const DEEP_RESEARCH = /(^|:)deep-research$/
const ASKED: Record<Gate, RegExp> = { 'deep-research': /deep[\s-]*research/i, workflow: /\bworkflows?\b/i }

const HOLD: Record<Gate, string> = {
  'deep-research':
    'Not launched: a deep-research run costs ~100K to 1M tokens and the user did not ask for one. '
    + 'Tell them the rough cost and what it would add over an inline WebSearch/WebFetch pass (a few 10K), and ask. '
    + 'Once they agree, call it again.',
  workflow:
    'Not launched: a workflow run costs ~100K to 1M tokens and the user did not ask for one. '
    + 'Tell them its agent count (finders x findings x verifiers) and rough cost, and ask. Once they agree, call it again.',
}

const WORKFLOW_NOTE = '\n\nCost: a run is ~100K to 1M tokens. Size the fan-out first (finders x findings x verifiers): '
  + 'a ~100-line diff needs a handful of agents and one verifier, no re-verify waves, scoped to the diff against main. '
  + 'Give each agent() a model: haiku for mechanical stages (fetch, search, extraction), sonnet for routine review and '
  + 'summaries, the session model only for judgement-heavy verification, synthesis and design. Before verifying again, '
  + 'read the earlier run\'s subagents/workflows/<run>/journal.jsonl, one {"type":"result"} line per agent.'

const AGENT_NOTE = '\n\nSet `model` for the job: haiku for mechanical work (fetch, search, extraction, file sweeps), '
  + 'sonnet for routine review and summaries; leave it out only for judgement-heavy work.'

// Launches only when the prompt asked for it, or when the user has replied since
// this gate last held a launch back: the hold tells the model to ask first.
async function gate($: EngineInterface, name: Gate, launch: () => Promise<ToolCallResult>) {
  const { value: prompt = { turn: 0, text: '' } } = await $.state.get(PROMPT)
  const { value: held = {} } = await $.state.get(HELD)
  const heldAt = held[name]

  if (ASKED[name].test(prompt.text) || (heldAt !== undefined && heldAt < prompt.turn)) {
    const { [name]: _, ...rest } = held
    await $.state.set(HELD, rest)

    return launch()
  }

  await $.state.set(HELD, { ...held, [name]: prompt.turn })

  return { deny: HOLD[name] }
}

export const register: Register = on => {
  on('prompt.submit', async ($, e, next) => {
    if (!e.isMeta) {
      const { value: prompt = { turn: 0, text: '' } } = await $.state.get(PROMPT)
      await $.state.set(PROMPT, { turn: prompt.turn + 1, text: e.text })
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Skill' }, ($, e, next) =>
    DEEP_RESEARCH.test(e.skill) ? gate($, 'deep-research', () => next(e)) : next(e),
  ).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Workflow' }, ($, e, next) =>
    e.name === 'review-fanout' || e.resumeFromRunId ? next(e) : gate($, 'workflow', () => next(e)),
  ).catch(($, e, next) => next(e))

  on('tool.describe', { tool: 'Workflow' }, async ($, e, next) => {
    const described = await next(e)

    return { ...described, description: described.description + WORKFLOW_NOTE }
  })

  on('tool.describe', { tool: 'Agent' }, async ($, e, next) => {
    const described = await next(e)

    return { ...described, description: described.description + AGENT_NOTE }
  })
}
