export const meta = {
  name: 'review-fanout',
  description: "/review's fan-out: angle specialists and the tester in parallel, a merge, then verifier, tester recheck and mutation pass",
  whenToUse: 'Launched by the review skill with the context it built; not for direct use',
  phases: [
    { title: 'Review', detail: 'one specialist or simplifier per firing angle' },
    { title: 'Exercise', detail: 'tester runs the change in the live app' },
    { title: 'Merge', detail: 'dedupe findings across angles' },
    { title: 'Verify', detail: 'verifier pass 1 over every deduped finding no decision settles' },
    { title: 'Recheck', detail: 'tester rechecks findings that show in the app' },
    { title: 'Mutation', detail: 'fresh verifier, mutation pass over what stayed unsettled' },
  ],
}

// args, built by the review skill (steps 1-3):
//   tree, patch: absolute paths; refs: the branch and base..head the patch was cut from;
//   ticket, item, design: file paths or null; step: the branch's line in the work item's
//   Steps or null; pr: number or null; callers: review-callers output path or null;
//   size: "small" | "not small"; languages: extensions; docs: [{path, words}];
//   rules: paths (strings) of the rules files whose paths: glob matches a changed file;
//   settled: decisions already made, as [{topic, quote, by}], or [];
//   angles: the firing angles, docs excluded; exercise: false skips tester and verifier,
//   with skip_reason.
const A = args || {}
if (!A.tree || !A.patch || !Array.isArray(A.angles)) {
  throw new Error('review-fanout needs args.tree, args.patch and args.angles')
}
if (!(A.rules || []).every(r => typeof r === 'string')) {
  throw new Error('review-fanout needs args.rules as path strings, not doc-list entries')
}

// Each review-specialist angle's paragraph is its whole scope; reuse, simplification and
// altitude live in the simplifier agent. Conformance runs on sonnet, every other angle on
// the agent's own model.
const ANGLES = {
  conformance: {
    agentType: 'review-specialist',
    model: 'sonnet',
    docs: 'counts',
    scope: 'Conformance: full diff plus the doc list with word counts; reads every doc on the list; checks the changeset against stated rules and nothing else. Quote the rule verbatim with its source path beside the offending code. Before claiming something is missing from a config file, read that file. Apply a rule only where it governs: a rule about how the agent issues commands does not govern a committed script; look for existing code that contradicts the reading before flagging; when scope is uncertain, say so and lower the severity.',
  },
  discovery: {
    agentType: 'review-specialist',
    docs: 'paths',
    scope: 'Discovery: the doc list as paths, reading what it needs. Its job is what no rule names: a change satisfying one layer of a multi-layer convention but not the others; a new file diverging from the established pattern for its file type (audit siblings to prove the pattern); a rule that plainly does not apply despite matching keywords (say so, cite the precedent); claims checked against the world (does the cited path exist, does the command resolve); anything the docs never anticipated, including a malformed diff.',
  },
  security: {
    agentType: 'review-specialist',
    scope: 'Security: auth, input validation, secrets, injection, authz, SSRF, deserialization, crypto, race conditions on security-relevant paths, personal data (emails, phone numbers, text users wrote) reaching logs, job args, error reporters such as Sentry, or chat such as Slack. Reasoning must describe a concrete attack: input source -> vulnerable sink -> impact; for personal data, the field -> the sink -> who can read it there. Non-scope: style, naming, architecture.',
  },
  architecture: {
    agentType: 'review-specialist',
    scope: 'Architecture: patterns, layering, coupling, abstractions, module boundaries, dependency direction, public API design, structural naming (modules, classes, public functions). Non-scope: line-level bugs, local style.',
  },
  correctness: {
    agentType: 'review-specialist',
    scope: "Correctness: edge cases, off-by-one, error handling, nil/empty handling, test gaps, local naming (variables, private functions, locals). Two audits on top: for every line the diff deletes or replaces, name the invariant it enforced and find where the new code re-establishes it (a removed guard, a dropped error path, a narrowed validation, a deleted test is a finding when nothing does); for every changed function, take its callers from the Callers file (`rg -n` when there is none, or for what its header says it cannot see) and check the change against each call site (new precondition, changed return shape, new exception, ordering dependency) and its callees for a parallel change in the same diff. For every changed public function, find its test: a new branch with none, or a vacuous test, is a finding. A test is vacuous when it would still pass with the change reverted: it only checks \"doesn't raise\", supplies the value the code should produce, or refutes with no positive twin. An external call inside a transaction (another service's API, an email, an enqueue outside the database) is a finding when a failure after it rolls back the local rows but not the call's effect, or the call's failure aborts local work it doesn't belong to: name the state the two sides disagree on. Efficiency weighs the same call's cost. Non-scope: security, architecture, acceptance criteria.",
  },
  acceptance: {
    agentType: 'review-specialist',
    scope: 'Acceptance: for every acceptance criterion in the ticket, name the diff hunk that fulfils it; missing or partially met criteria are findings. For every reviewer comment on the ticket that raises a concern, check whether the diff addresses or ignores it. When the design has an `## Invariants` section, every invariant is kept by the diff or its removal is justified in the design; one silently dropped is a finding. When a work item splits the ticket across branches, judge only the part this branch\'s step names; a criterion left to another branch is no finding. Non-scope: anything the ticket or design does not mention.',
  },
  efficiency: {
    agentType: 'review-specialist',
    scope: 'Efficiency: wasted work the diff introduces, such as repeated queries or preloads for the same rows, N+1 patterns, independent queries that could be one, list operations on large id lists that a query or subquery would do, `OFFSET` pagination on a large table where a cursor would do, inserts in a loop instead of one multi-row insert, an external call inside a transaction, sequential work that is independent, blocking work added to startup or a hot path, and client events that reach the server more often than the work needs (a keystroke or blur that triggers a LiveView `phx-change` or a request, including an event bubbling up from a nested input to its form). Name the cheaper alternative and the cost as extra round-trips per call or how it scales. Report only what costs a real round-trip or scales with data; skip micro-optimisations.',
  },
  reuse: { agentType: 'simplifier' },
  simplification: { agentType: 'simplifier' },
  altitude: { agentType: 'simplifier' },
}

const FINDING = {
  type: 'object',
  required: ['path', 'claim', 'evidence', 'fix'],
  properties: {
    path: { type: 'string' },
    line: { type: 'integer' },
    claim: { type: 'string' },
    evidence: { type: 'string' },
    reasoning: { type: 'string' },
    severity: { type: 'string', enum: ['blocker', 'major', 'nit', 'info'] },
    cost: { type: 'string' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    fix: { type: 'string' },
  },
}
const FINDINGS = {
  type: 'object',
  required: ['findings'],
  properties: { findings: { type: 'array', items: FINDING }, coverage: { type: 'string' } },
}
const MERGED = {
  type: 'object',
  required: ['findings', 'dropped'],
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['angles', 'path', 'claim', 'evidence', 'fix'],
        properties: {
          ...FINDING.properties,
          angles: { type: 'array', items: { type: 'string' } },
          note: { type: 'string' },
          settled: { type: 'string' },
        },
      },
    },
    dropped: {
      type: 'array',
      items: {
        type: 'object',
        required: ['claim', 'angles', 'reason'],
        properties: {
          claim: { type: 'string' },
          angles: { type: 'array', items: { type: 'string' } },
          reason: { type: 'string' },
        },
      },
    },
  },
}
const VERDICT = {
  type: 'string',
  enum: ['confirmed', 'refuted', 'static', 'desk', 'untestable'],
}
const VERDICTS = {
  type: 'object',
  required: ['verdicts'],
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'verdict'],
        properties: {
          id: { type: 'integer' },
          verdict: VERDICT,
          cause: { type: 'string' },
          command: { type: 'string' },
          output: { type: 'string' },
        },
      },
    },
  },
}
const EXERCISE = {
  type: 'object',
  required: ['setup', 'lines'],
  properties: {
    setup: { type: 'string' },
    blocked: { type: 'string' },
    lines: {
      type: 'array',
      items: {
        type: 'object',
        required: ['behaviour', 'result', 'detail'],
        properties: {
          behaviour: { type: 'string' },
          result: { type: 'string', enum: ['works', 'broken', 'untestable'] },
          via: { type: 'string', enum: ['ui', 'eval'] },
          detail: { type: 'string' },
        },
      },
    },
  },
}
const RECHECK = {
  type: 'object',
  required: ['verdicts'],
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'verdict', 'detail'],
        properties: {
          id: { type: 'integer' },
          verdict: { type: 'string', enum: ['confirmed', 'refuted', 'untestable', 'not_in_app'] },
          detail: { type: 'string' },
        },
      },
    },
  },
}

// Read refuses a file over 25K tokens unless allow_large is set, so agents paged through big patches.
const patchLine = `Patch: ${A.patch}; read it whole in one Read call with allow_large: true.`
const refsLine = `Diff: ${A.refs || 'unknown'}.`
const callersLine = A.callers
  ? `Callers: ${A.callers}, the call sites of every Elixir function the diff changes or removes. Take callers from it instead of searching; search only for what its header says it cannot see.`
  : ''
// Path-scoped rules attach only on the Read tool, and specialists read source through Bash.
const rulesLine = (A.rules || []).length
  ? `Rules for the changed files: ${A.rules.join(', ')}. Read them right after ~/.claude/rules/code.md; they bind the same way.`
  : ''

const where = [
  `Repo: ${A.tree}, a git worktree; run every command from there, never cd to another repo.`,
  `${patchLine} ${refsLine} Size: ${A.size || 'unknown'}. Languages: ${(A.languages || []).join(', ') || 'none'}.`,
  `Design: ${A.design || 'none'}. Work item: ${A.item || 'none'}. This branch's step: ${A.step || 'none'}. Ticket file: ${A.ticket || 'none'}.`,
  callersLine,
  rulesLine,
].filter(Boolean).join('\n')

function docList(kind) {
  const docs = A.docs || []
  if (!docs.length) return 'Doc list: empty.'
  return 'Doc list:\n' + docs.map(d => (kind === 'counts' ? `- ${d.path} (${d.words} words)` : `- ${d.path}`)).join('\n')
}

function specialistPrompt(angle) {
  const a = ANGLES[angle]
  const parts = [where, `Angle: ${angle}. Answer independently. Do not coordinate.`]
  if (a.agentType === 'review-specialist') {
    parts.push('Scope strictly to lines the diff adds or changes. Your whole scope:\n' + a.scope)
    if (a.docs) parts.push(docList(a.docs))
  }
  parts.push(
    'Return the report through the structured output. Each finding fills the fields your format names; '
      + '`line` is the line on the new side of the diff; leave it out for a file-level finding.'
      + (a.docs ? ' Put the Coverage line in `coverage`.' : '')
  )
  return parts.join('\n\n')
}

function brief(f) {
  return { id: f.id, angles: f.angles, path: f.path, line: f.line, claim: f.claim, reasoning: f.reasoning || f.cost || '' }
}

// A schema that fails five times throws instead of returning null; either way the run
// goes on without that agent.
function safe(label, p) {
  return p.catch(e => {
    log(`${label} failed: ${String(e && e.message ? e.message : e).slice(0, 200)}`)
    return null
  })
}

const unknown = A.angles.filter(x => !ANGLES[x])
if (unknown.length) log(`Unknown angles skipped: ${unknown.join(', ')}`)
const angles = A.angles.filter(x => ANGLES[x])

// The tester builds its behaviour list from the diff, PR, ticket, design and work item,
// never from findings, so it starts with the specialists instead of after them.
const exercise = A.exercise === false
  ? Promise.resolve(null)
  : safe('tester', agent(
    [
      `Repo: ${A.tree}. ${patchLine} ${refsLine} PR: ${A.pr || 'none'}. Ticket file: ${A.ticket || 'none'}. Design: ${A.design || 'none'}. Work item: ${A.item || 'none'}. This branch's step: ${A.step || 'none'}.`,
      "This is /review's exercise step: build the behaviour list and run each line. Return the setup line and one entry per behaviour through the structured output.",
    ].join('\n'),
    { agentType: 'tester', schema: EXERCISE, label: 'tester', phase: 'Exercise' }
  ))

const raw = await parallel(angles.map(angle => () => {
  const opts = { agentType: ANGLES[angle].agentType, schema: FINDINGS, label: angle, phase: 'Review' }
  if (ANGLES[angle].model) opts.model = ANGLES[angle].model
  return agent(specialistPrompt(angle), opts)
}))

const failed = angles.filter((angle, i) => !raw[i])
if (failed.length) log(`Angles that returned nothing: ${failed.join(', ')}`)
const coverage = angles.map((angle, i) => (raw[i] && raw[i].coverage ? { angle, coverage: raw[i].coverage } : null)).filter(Boolean)
const all = angles.flatMap((angle, i) => (raw[i] ? raw[i].findings.map(f => ({ ...f, angles: [angle] })) : []))

// Merging needs every angle's findings at once: same file, line and claim become one.
const settled = A.settled || []
let merged = { findings: all, dropped: [] }
if (all.length > 1 || (all.length && settled.length)) {
  const m = await safe('merge', agent(
    [
      'Merge these code-review findings; judge nothing else.',
      'Findings that share file, line and claim become one: keep the clearest wording and every field, and list every angle that raised it in `angles`. When angles converge from different directions (conformance and discovery, or reuse, simplification or altitude with correctness), say so in `note`.',
      'A cleanup (reuse, simplification, altitude) whose fix conflicts with a correctness or security finding on the same line or mechanism goes to `dropped` with the reason: the defect wins.',
      'Every other finding passes through unchanged. Do not drop, soften or reword a finding for any other reason.',
      ...(settled.length
        ? [
          'Decisions already made (JSON). A finding that asks for the opposite of one, or re-raises what one already answers, keeps its place and gets `settled`: that decision\'s quote, then its `by` in parentheses. Settling is for a finding the decision plainly covers, never a related one.',
          JSON.stringify(settled),
        ]
        : []),
      'Findings (JSON):',
      JSON.stringify(all),
    ].join('\n\n'),
    { model: 'sonnet', effort: 'low', schema: MERGED, label: 'merge', phase: 'Merge' }
  ))
  if (m) merged = m
  else log('Merge failed: findings pass through unmerged')
}
const findings = merged.findings.map((f, i) => ({ ...f, id: i + 1 }))
const byId = new Map(findings.map(f => [f.id, f]))

// A settled finding costs no experiment: the skeptic drops it by the cited decision.
for (const f of findings) if (f.settled) Object.assign(f, { verdict: 'desk', cause: `settled: ${f.settled}` })
const toVerify = findings.filter(f => !f.settled)

// `stages` keeps every pass's own verdict, so the ledger can price each pass by what it settled;
// `settled_by` only names the last pass that returned one.
function stage(f, source, verdict) {
  f.stages = { ...(f.stages || {}), [source]: verdict }
}

function apply(verdicts, source) {
  for (const v of (verdicts || [])) {
    const f = byId.get(v.id)
    if (!f) continue
    stage(f, source, v.verdict)
    Object.assign(f, { verdict: v.verdict, cause: v.cause, command: v.command, output: v.output, settled_by: source })
  }
}

let tester = null
if (A.exercise === false) {
  for (const f of toVerify) Object.assign(f, { verdict: 'desk', cause: `verifier skipped: ${A.skip_reason || 'preflight failed'}` })
} else {
  if (toVerify.length) {
    const pass1 = await safe('verifier pass 1', agent(
      [
        `Review tree: ${A.tree}. ${refsLine} ${callersLine} Pass 1, not a mutation pass. Settle each finding below by experiment and return one verdict per id through the structured output (cause for untestable; the exact command and the decisive output lines).`,
        'Findings (JSON):',
        JSON.stringify(toVerify.map(brief)),
      ].join('\n\n'),
      { agentType: 'verifier', schema: VERDICTS, label: 'verifier', phase: 'Verify' }
    ))
    if (pass1) apply(pass1.verdicts, 'verifier')
  }

  tester = await exercise
  if (!tester) log('Tester returned nothing')
  if (tester && tester.blocked) log(`Tester blocked: ${tester.blocked}`)

  // The recheck runs before the mutation pass: the mutation pass edits source in the
  // review tree, and the dev server reloads changed source under the tester.
  const unsettled = () => findings.filter(f => !f.verdict || f.verdict === 'static' || f.verdict === 'untestable')
  if (tester && !tester.blocked && unsettled().length) {
    const recheck = await safe('tester recheck', agent(
      [
        `Repo: ${A.tree}. Recheck pass: your exercise run returned the lines below. For each finding, if its claim shows in the app (a page, a count, a refresh), run it and return confirmed or refuted with the observation, citing your earlier line when it already showed it; untestable with the error when it fails three times; not_in_app when the claim has no visible effect.`,
        'Your earlier lines (JSON):',
        JSON.stringify(tester.lines),
        'Findings (JSON):',
        JSON.stringify(unsettled().map(brief)),
      ].join('\n\n'),
      { agentType: 'tester', schema: RECHECK, label: 'tester recheck', phase: 'Recheck' }
    ))
    for (const v of ((recheck && recheck.verdicts) || [])) {
      const f = byId.get(v.id)
      if (f) stage(f, 'tester', v.verdict)
      if (f && (v.verdict === 'confirmed' || v.verdict === 'refuted')) {
        Object.assign(f, { verdict: v.verdict, cause: undefined, command: 'tester recheck', output: v.detail, settled_by: 'tester' })
      }
    }
  }

  const left = unsettled()
  if (left.length) {
    const mutation = await safe('mutation pass', agent(
      [
        `Review tree: ${A.tree}. ${refsLine} ${callersLine} This is a mutation pass. Pass 1 left the findings below static or untestable; its verdict and notes come with each. Decide which an eval or an edit-and-run settles, and run those; return one verdict per id through the structured output.`,
        'Findings with pass 1 results (JSON):',
        JSON.stringify(left.map(f => ({ ...brief(f), pass1: { verdict: f.verdict || 'none', cause: f.cause, command: f.command, output: f.output } }))),
      ].join('\n\n'),
      { agentType: 'verifier', schema: VERDICTS, label: 'verifier mutation', phase: 'Mutation' }
    ))
    if (mutation) apply(mutation.verdicts, 'mutation')
  }
  for (const f of findings) if (!f.verdict) Object.assign(f, { verdict: 'desk', cause: 'no verdict returned' })
}

const count = v => findings.filter(f => f.verdict === v).length
const lines = (tester && tester.lines) || []
return {
  findings,
  dropped: merged.dropped || [],
  tester,
  coverage: {
    docs: coverage,
    failed_angles: failed,
    exercised: `${lines.filter(l => l.result !== 'untestable').length}/${lines.length}`,
    tested: `${count('confirmed') + count('refuted')}/${findings.length}`,
    static: count('static'),
    desk: count('desk'),
    untestable: findings.filter(f => f.verdict === 'untestable').map(f => f.cause || 'unknown'),
  },
}
