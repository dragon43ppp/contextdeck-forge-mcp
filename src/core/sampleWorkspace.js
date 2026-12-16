/**
 * Realistic sample workspace used when a judge installs ContextDeck Studio
 * into an empty sandbox Jira/Confluence site (or clicks "Load Sample Workspace").
 */

function daysAgo(n) {
  return new Date(Date.now() - n * 86400000).toISOString();
}

function daysFromNow(n) {
  return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
}

function getSampleWorkspace(projectKey = 'LAUNCH', spaceKey = 'PROD') {
  const issues = [
    {
      key: `${projectKey}-101`,
      summary: 'Q1 Enterprise AI Copilot GA Launch Readiness',
      issueType: 'Epic',
      status: 'In Progress',
      statusCategory: 'indeterminate',
      priority: 'Highest',
      assignee: 'Elena Vance',
      dueDate: daysFromNow(6),
      updated: daysAgo(1),
      labels: ['q1-launch', 'executive', 'milestone'],
      blocked: false,
      description: 'Master GA launch epic coordinating billing, SOC2 controls, and MCP tool governance.',
    },
    {
      key: `${projectKey}-102`,
      summary: 'Resolve OAuth token refresh race condition in Atlassian MCP gateway',
      issueType: 'Bug',
      status: 'Blocked',
      statusCategory: 'indeterminate',
      priority: 'Highest',
      assignee: null,
      dueDate: daysFromNow(-3),
      updated: daysAgo(2),
      labels: ['blocker', 'mcp', 'security'],
      blocked: true,
      description: 'Intermittent 401 when external agents invoke concurrent MCP tools during token rollover.',
    },
    {
      key: `${projectKey}-103`,
      summary: 'Complete EU data residency audit and DPA annex for enterprise tier',
      issueType: 'Task',
      status: 'In Progress',
      statusCategory: 'indeterminate',
      priority: 'High',
      assignee: 'Marcus Chen',
      dueDate: daysFromNow(-1),
      updated: daysAgo(1),
      labels: ['compliance', 'legal', 'blocker'],
      blocked: true,
      description: 'Waiting on legal sign-off for Frankfurt region failover runbook.',
    },
    {
      key: `${projectKey}-104`,
      summary: 'Finalize Rovo Agent action permission scopes and admin consent guide',
      issueType: 'Story',
      status: 'In Review',
      statusCategory: 'indeterminate',
      priority: 'High',
      assignee: 'Priya Nair',
      dueDate: daysFromNow(4),
      updated: daysAgo(1),
      labels: ['rovo', 'docs'],
      blocked: false,
      description: 'Covers least-privilege Jira/Confluence OAuth scopes and admin enablement steps.',
    },
    {
      key: `${projectKey}-105`,
      summary: 'Instrument latency telemetry and cost guardrails on executive export pipeline',
      issueType: 'Story',
      status: 'To Do',
      statusCategory: 'new',
      priority: 'High',
      assignee: null,
      dueDate: daysFromNow(3),
      updated: daysAgo(5),
      labels: ['observability', 'performance'],
      blocked: false,
      description: 'Ensure P95 PPTX export stays below 1.2s with zero memory spikes on Forge arm64.',
    },
    {
      key: `${projectKey}-106`,
      summary: 'Ship automated Confluence QBR summary publisher with SHA-256 snapshot receipts',
      issueType: 'Story',
      status: 'Done',
      statusCategory: 'done',
      priority: 'High',
      assignee: 'Elena Vance',
      dueDate: daysFromNow(-4),
      updated: daysAgo(2),
      labels: ['confluence', 'executive'],
      blocked: false,
      description: 'Delivered storage-format executive brief publishing with version comparison.',
    },
    {
      key: `${projectKey}-107`,
      summary: 'Validate enterprise PPTX template theme inheritance across 12 customer decks',
      issueType: 'Task',
      status: 'Done',
      statusCategory: 'done',
      priority: 'Medium',
      assignee: 'David Kim',
      dueDate: daysFromNow(-2),
      updated: daysAgo(1),
      labels: ['pptx', 'qa'],
      blocked: false,
      description: 'All 12 decks opened cleanly in PowerPoint, Keynote, and Google Slides.',
    },
    {
      key: `${projectKey}-108`,
      summary: 'Prepare customer migration playbook and rollback checklist',
      issueType: 'Task',
      status: 'To Do',
      statusCategory: 'new',
      priority: 'Medium',
      assignee: 'Priya Nair',
      dueDate: daysFromNow(9),
      updated: daysAgo(4),
      labels: ['launch', 'runbook'],
      blocked: false,
      description: 'Needs alignment with updated MCP authentication flow.',
    },
  ];

  const pages = [
    {
      id: 'sample-pg-1',
      title: `Q1 Enterprise Launch Architecture & GA Plan (${projectKey}-101)`,
      spaceKey,
      updated: daysAgo(42),
      author: 'Elena Vance',
      url: '#sample-spec-1',
      excerpt: `Master architecture covering ${projectKey}-101, ${projectKey}-102, and ${projectKey}-104. Last revised before MCP gateway token rollover changes.`,
    },
    {
      id: 'sample-pg-2',
      title: `Rovo Agent & Atlassian MCP Security Spec (${projectKey}-104)`,
      spaceKey,
      updated: daysAgo(3),
      author: 'Priya Nair',
      url: '#sample-spec-2',
      excerpt: `Documents least-privilege scopes for ${projectKey}-104 and ${projectKey}-106 Confluence publisher receipts.`,
    },
    {
      id: 'sample-pg-3',
      title: `EU Compliance & Data Residency Checklist (${projectKey}-103)`,
      spaceKey,
      updated: daysAgo(37),
      author: 'Marcus Chen',
      url: '#sample-spec-3',
      excerpt: `Tracks ${projectKey}-103 DPA controls. Pending update for Frankfurt failover runbook.`,
    },
  ];

  return {
    projectKey,
    projectName: 'Q1 Enterprise AI Launch (Sample Sandbox)',
    spaceKey,
    isSampleData: true,
    issues,
    pages,
  };
}

module.exports = { getSampleWorkspace };
