import type { Register, ToolCallResult } from 'claude-code'

const EDIT = 'mcp__atlassian__editJiraIssue'
const COMMENT = 'mcp__atlassian__addCommentToJiraIssue'
const TRANSITIONS = 'mcp__atlassian__getTransitionsForJiraIssue'
const GET = 'mcp__atlassian__getJiraIssue'
const SEARCH = 'mcp__atlassian__searchJiraIssuesUsingJql'

type Transition = { id: string; name: string; to: { name: string } }

// Links, icons, avatars and flags wrapped around each field. The fields that
// carry most of them (status, users, issue type, priority) show up in 0-2% of
// agent replies.
const NOISE = new Set([
  'self', 'expand', 'avatarUrls', 'iconUrl', 'statusCategory', 'context', 'accountId', 'accountType', 'webUrl',
  'timeZone', 'active', 'hasScreen', 'isGlobal', 'isInitial', 'isAvailable', 'isConditional', 'isLooped',
  'subtask', 'hierarchyLevel', 'avatarId', 'entityId', 'statusColor', 'renderedFields', 'names', 'schema',
  'emailAddress',
])
const LINKED_FIELDS = new Set(['summary', 'status', 'priority', 'issuetype'])

const isEmpty = (v: unknown) =>
  v === null || v === undefined || v === '' || (typeof v === 'object' && Object.keys(v).length === 0)

// A user becomes `name (accountId)`, the id kept because an assignee or
// watcher edit takes it; a status, type or priority its name; a linked issue
// `KEY summary (status)`. An issue fetched with only linked-issue fields
// (summary, status, ...) collapses to that one line too, on purpose.
function flatten(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(flatten)
  if (value === null || typeof value !== 'object') return value

  const o = value as Record<string, unknown>
  if ('displayName' in o && ('accountId' in o || 'avatarUrls' in o)) {
    return o.accountId === undefined ? o.displayName : `${o.displayName} (${o.accountId})`
  }
  if ('name' in o && 'id' in o && ('statusCategory' in o || 'iconUrl' in o)) return o.name

  const fields = o.fields as Record<string, unknown> | undefined
  if ('key' in o && fields?.summary !== undefined && Object.keys(fields).every(k => LINKED_FIELDS.has(k))) {
    return `${o.key} ${fields.summary} (${flatten(fields.status)})`
  }

  return Object.fromEntries(
    Object.entries(o)
      .filter(([k]) => !NOISE.has(k))
      .map(([k, v]) => [k, flatten(v)])
      .filter(([, v]) => !isEmpty(v)),
  )
}

// Text that isn't JSON keeps the server's answer.
function flattened(out: ToolCallResult) {
  if (!landed(out) || out.text === undefined) return out

  try {
    return { result: JSON.stringify(flatten(JSON.parse(out.text))) }
  } catch {
    return out
  }
}

// A denied or failed call keeps the server's answer: its error text is what
// the model needs to recover.
const landed = (out: ToolCallResult) => out.deny === undefined && !out.isError

// One `id: name → status` line per transition; null when the text isn't the
// transitions JSON, so the caller keeps the server's answer.
function transitionLines(text: string) {
  try {
    const { transitions } = JSON.parse(text) as { transitions: Transition[] }

    return transitions.map(t => `${t.id}: ${t.name} → ${t.to.name}`).join('\n')
  } catch {
    return null
  }
}

export const register: Register = on => {
  // The server echoes the whole issue after an edit (~1.3k tokens) and the
  // whole comment after a comment (~1k); the model only needs to know it landed.
  on('tool.call', { tool: EDIT }, async ($, e, next) => {
    const out = await next(e)

    return landed(out) ? { result: `Updated ${e.issueIdOrKey}: ${Object.keys(e.fields as object).join(', ')}` } : out
  })

  on('tool.call', { tool: COMMENT }, async ($, e, next) => {
    const out = await next(e)

    return landed(out) ? { result: `Commented on ${e.issueIdOrKey}` } : out
  })

  // The transitions JSON runs ~2.4k tokens, mostly icon URLs and status
  // categories; transitionJiraIssue needs only the id.
  on('tool.call', { tool: TRANSITIONS }, async ($, e, next) => {
    const out = await next(e)
    const lines = landed(out) && out.text !== undefined ? transitionLines(out.text) : null

    return lines ? { result: lines } : out
  })

  // Requested fields come back wrapped in metadata: each status, user and
  // linked issue carries icon URLs, avatars and links (getJiraIssue -44%,
  // searchJql -81% replayed over 30 days).
  on('tool.call', { tool: GET }, async ($, e, next) => flattened(await next(e)))
  on('tool.call', { tool: SEARCH }, async ($, e, next) => flattened(await next(e)))
}
