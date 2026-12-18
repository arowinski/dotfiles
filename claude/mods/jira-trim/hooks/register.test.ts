import { expect, test } from 'claude-code/testing'

const EDIT = 'mcp__atlassian__editJiraIssue'
const COMMENT = 'mcp__atlassian__addOrEditJiraIssueComment'
const TRANSITIONS = 'mcp__atlassian__listJiraIssueTransitions'
const GET = 'mcp__atlassian__getJiraIssue'
const SEARCH = 'mcp__atlassian__searchJiraIssuesUsingJql'

const STATUS = (name: string) => ({
  self: 'https://x/status/3',
  iconUrl: 'https://x/icon.png',
  name,
  id: '3',
  statusCategory: { self: 'https://x/cat/4', id: 4, key: 'indeterminate', colorName: 'yellow', name: 'In Progress' },
})
const USER = { self: 'https://x/user', accountId: 'abc', avatarUrls: { '48x48': 'https://x/a.png' }, displayName: 'Ada', active: true }

const ISSUE_ECHO = JSON.stringify({ key: 'ABC-7', fields: { summary: 'Old', description: 'A long body' } })

test('an edit reads back as the issue key and the fields it set', async ($, on) => {
  on('tool.call', { tool: EDIT }, () => ({ result: ISSUE_ECHO, text: ISSUE_ECHO }))

  const out = await $.tool.call({ tool: EDIT, cloudId: 'site', issueIdOrKey: 'ABC-7', fields: { summary: 'New', labels: ['x'] } })

  expect(out).toEqual({ result: 'Updated ABC-7: summary, labels' })
})

test('an edit that sets only additional fields names them', async ($, on) => {
  on('tool.call', { tool: EDIT }, () => ({ result: ISSUE_ECHO, text: ISSUE_ECHO }))

  const out = await $.tool.call({ tool: EDIT, cloudId: 'site', issueIdOrKey: 'ABC-7', additional_fields: { priority: { name: 'High' } } })

  expect(out).toEqual({ result: 'Updated ABC-7: priority' })
})

test('a failed edit keeps the server error', async ($, on) => {
  const failed = { result: 'Field labels cannot be set', text: 'Field labels cannot be set', isError: true } as const
  on('tool.call', { tool: EDIT }, () => failed)

  const out = await $.tool.call({ tool: EDIT, cloudId: 'site', issueIdOrKey: 'ABC-7', fields: { labels: ['x'] } })

  expect(out).toEqual(failed)
})

test('a denied edit stays denied', async ($, on) => {
  on('tool.call', { tool: EDIT }, () => ({ deny: 'Confirm: Jira write' }))

  const out = await $.tool.call({ tool: EDIT, cloudId: 'site', issueIdOrKey: 'ABC-7', fields: { summary: 'New' } })

  expect(out).toEqual({ deny: 'Confirm: Jira write' })
})

test('a comment reads back as the issue it landed on', async ($, on) => {
  const echo = JSON.stringify({ id: '10421', body: 'Looks good' })
  on('tool.call', { tool: COMMENT }, () => ({ result: echo, text: echo }))

  const out = await $.tool.call({ tool: COMMENT, cloudId: 'site', issueIdOrKey: 'ABC-9', commentBody: 'Looks good' })

  expect(out).toEqual({ result: 'Commented on ABC-9' })
})

test('transitions read back as one id, name and target status per line', async ($, on) => {
  const json = JSON.stringify({
    data: {
      transitions: [
        { id: '21', name: 'Start', to: { name: 'In Progress', statusCategory: { key: 'indeterminate' } }, hasScreen: false, isAvailable: true },
        { id: '31', name: 'Finish', to: { name: 'Done', statusCategory: { key: 'done' } }, hasScreen: true, isAvailable: true },
      ],
    },
  })
  on('tool.call', { tool: TRANSITIONS }, () => ({ result: json, text: json }))

  const out = await $.tool.call({ tool: TRANSITIONS, cloudId: 'site', issueIdOrKey: 'ABC-7' })

  expect(out).toEqual({ result: '21: Start → In Progress\n31: Finish → Done' })
})

test('transitions text that is not the transitions JSON passes through', async ($, on) => {
  const answer = { result: 'Issue ABC-404 does not exist', text: 'Issue ABC-404 does not exist' }
  on('tool.call', { tool: TRANSITIONS }, () => answer)

  const out = await $.tool.call({ tool: TRANSITIONS, cloudId: 'site', issueIdOrKey: 'ABC-404' })

  expect(out).toEqual(answer)
})

test('an issue reads back with users, statuses and linked issues flattened', async ($, on) => {
  const json = JSON.stringify({
    expand: 'renderedFields',
    id: '10001',
    self: 'https://x/issue/10001',
    key: 'ABC-7',
    fields: {
      summary: 'Draft schedules',
      description: 'A long body',
      status: STATUS('In Progress'),
      assignee: USER,
      labels: [],
      parent: null,
      issuelinks: [
        { id: '9', self: 'https://x/link/9', type: { name: 'Blocks' }, outwardIssue: { id: '10002', key: 'ABC-8', self: 'https://x/issue/10002', fields: { summary: 'Model', status: STATUS('Done') } } },
      ],
    },
  })
  on('tool.call', { tool: GET }, () => ({ result: json, text: json }))

  const out = await $.tool.call({ tool: GET, cloudId: 'site', issueIdOrKey: 'ABC-7' })

  expect(out).toEqual({
    result: JSON.stringify({
      id: '10001',
      key: 'ABC-7',
      fields: {
        summary: 'Draft schedules',
        description: 'A long body',
        status: 'In Progress',
        assignee: 'Ada (abc)',
        issuelinks: [{ id: '9', type: 'Blocks', outwardIssue: 'ABC-8 Model (Done)' }],
      },
    }),
  })
})

test('a linked issue sent without a status reads back as key and summary', async ($, on) => {
  const json = JSON.stringify({
    key: 'ABC-7',
    fields: {
      summary: 'Draft schedules',
      parent: { id: '10003', key: 'ABC-1', self: 'https://x/issue/10003', fields: { summary: 'Scheduling epic', issuetype: { name: 'Epic' } } },
    },
  })
  on('tool.call', { tool: GET }, () => ({ result: json, text: json }))

  const out = await $.tool.call({ tool: GET, cloudId: 'site', issueIdOrKey: 'ABC-7' })

  expect(out).toEqual({
    result: JSON.stringify({ key: 'ABC-7', fields: { summary: 'Draft schedules', parent: 'ABC-1 Scheduling epic' } }),
  })
})

test('search results keep each issue key, summary and status', async ($, on) => {
  const json = JSON.stringify({
    data: {
      isLast: true,
      issues: [
        { id: '10001', key: 'ABC-7', fields: { summary: 'Draft schedules', status: { name: 'In Progress' }, assignee: { displayName: 'Ada' } } },
        { id: '10002', key: 'ABC-8', fields: { summary: 'Model', status: { name: 'Done' } } },
      ],
    },
  })
  on('tool.call', { tool: SEARCH }, () => ({ result: json, text: json }))

  const out = await $.tool.call({ tool: SEARCH, cloudId: 'site', jql: 'project = ABC' })

  expect(out).toEqual({
    result: JSON.stringify({
      data: {
        isLast: true,
        issues: [
          { id: '10001', key: 'ABC-7', fields: { summary: 'Draft schedules', status: 'In Progress', assignee: 'Ada' } },
          'ABC-8 Model (Done)',
        ],
      },
    }),
  })
})

test('an issue answer that is not JSON passes through', async ($, on) => {
  const answer = { result: '# ABC-7 Draft schedules', text: '# ABC-7 Draft schedules' }
  on('tool.call', { tool: GET }, () => answer)

  const out = await $.tool.call({ tool: GET, cloudId: 'site', issueIdOrKey: 'ABC-7' })

  expect(out).toEqual(answer)
})
