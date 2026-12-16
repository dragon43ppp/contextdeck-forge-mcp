const api = require('@forge/api');
const { route } = api;
const { getSampleWorkspace } = require('../core/sampleWorkspace');

async function callAtlassian(requestRoute, init = {}, preferUser = true) {
  const client = preferUser ? api.asUser() : api.asApp();
  let res = await client.requestJira ? null : null;
  const isWiki = String(requestRoute).includes('/wiki/');
  const exec = (c) => (isWiki ? c.requestConfluence(requestRoute, init) : c.requestJira(requestRoute, init));

  try {
    res = await exec(client);
    if (res.status === 401 || res.status === 403) {
      res = await exec(preferUser ? api.asApp() : api.asUser());
    }
  } catch (err) {
    res = await exec(preferUser ? api.asApp() : api.asUser());
  }
  return res;
}

function normalizeIssue(raw) {
  const f = raw.fields || {};
  const statusObj = f.status || {};
  const catKey = (statusObj.statusCategory && statusObj.statusCategory.key) || 'indeterminate';
  const labels = Array.isArray(f.labels) ? f.labels : [];
  const flagged = Boolean(f.flagged && f.flagged.length > 0);
  return {
    id: raw.id,
    key: raw.key,
    summary: f.summary || '(Untitled issue)',
    issueType: (f.issuetype && f.issuetype.name) || 'Task',
    status: statusObj.name || 'In Progress',
    statusCategory: catKey,
    priority: (f.priority && f.priority.name) || 'Medium',
    assignee: (f.assignee && f.assignee.displayName) || null,
    dueDate: f.duedate || null,
    updated: f.updated || new Date().toISOString(),
    labels,
    blocked: flagged || String(statusObj.name || '').toLowerCase().includes('block'),
  };
}

async function listJiraProjects() {
  try {
    const res = await callAtlassian(route`/rest/api/3/project/search?maxResults=20`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.values || []).map((p) => ({
      id: p.id,
      key: p.key,
      name: p.name,
    }));
  } catch (_) {
    return [];
  }
}

async function listConfluenceSpaces() {
  try {
    const res = await callAtlassian(route`/wiki/api/v2/spaces?limit=20`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((s) => ({
      id: s.id,
      key: s.key,
      name: s.name,
    }));
  } catch (_) {
    return [];
  }
}

async function fetchJiraIssues(projectKey, epicKey = null, maxResults = 50) {
  const clauses = [];
  if (projectKey) clauses.push(`project = "${String(projectKey).replace(/"/g, '')}"`);
  if (epicKey) clauses.push(`(parent = "${String(epicKey).replace(/"/g, '')}" OR key = "${String(epicKey).replace(/"/g, '')}")`);
  const jql = `${clauses.length ? clauses.join(' AND ') : 'updated >= -180d'} ORDER BY updated DESC`;

  try {
    const res = await callAtlassian(
      route`/rest/api/3/search/jql?jql=${jql}&maxResults=${maxResults}&fields=summary,status,priority,assignee,duedate,updated,labels,issuetype`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.issues || []).map(normalizeIssue);
  } catch (_) {
    return [];
  }
}

async function fetchConfluencePages(spaceKey = null, limit = 25) {
  try {
    let spaceId = null;
    if (spaceKey) {
      const spaces = await listConfluenceSpaces();
      const found = spaces.find((s) => s.key.toLowerCase() === String(spaceKey).toLowerCase());
      if (found) spaceId = found.id;
    }

    const reqRoute = spaceId
      ? route`/wiki/api/v2/pages?space-id=${spaceId}&limit=${limit}&sort=-modified-date&body-format=storage`
      : route`/wiki/api/v2/pages?limit=${limit}&sort=-modified-date&body-format=storage`;

    const res = await callAtlassian(reqRoute);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((p) => {
      const rawBody = (p.body && p.body.storage && p.body.storage.value) || '';
      const plainExcerpt = rawBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
      return {
        id: String(p.id),
        title: p.title || 'Untitled Confluence Page',
        spaceId: p.spaceId,
        spaceKey: spaceKey || String(p.spaceId || 'CONFLUENCE'),
        updated: (p.version && p.version.createdAt) || p.createdAt || new Date().toISOString(),
        url: (p._links && p._links.webui) || '',
        excerpt: plainExcerpt,
      };
    });
  } catch (_) {
    return [];
  }
}

async function fetchWorkspaceContext({ projectKey = null, spaceKey = null, epicKey = null, useSampleFallback = false } = {}) {
  const [projects, spaces] = await Promise.all([listJiraProjects(), listConfluenceSpaces()]);
  const resolvedProject = projectKey || (projects[0] && projects[0].key) || null;
  const resolvedProjectName =
    (projects.find((p) => p.key === resolvedProject) && projects.find((p) => p.key === resolvedProject).name) ||
    resolvedProject ||
    'Workspace';
  const resolvedSpace = spaceKey || (spaces[0] && spaces[0].key) || null;

  const [issues, pages] = await Promise.all([
    fetchJiraIssues(resolvedProject, epicKey, 50),
    fetchConfluencePages(resolvedSpace, 25),
  ]);

  if (issues.length === 0 && pages.length === 0 && useSampleFallback) {
    const sample = getSampleWorkspace(resolvedProject || 'LAUNCH', resolvedSpace || 'PROD');
    return {
      ...sample,
      availableProjects: projects,
      availableSpaces: spaces,
    };
  }

  return {
    projectKey: resolvedProject || 'WORKSPACE',
    projectName: resolvedProjectName,
    spaceKey: resolvedSpace || 'CONFLUENCE',
    isSampleData: false,
    issues,
    pages,
    availableProjects: projects,
    availableSpaces: spaces,
  };
}

async function createConfluencePage({ spaceKey, title, storageHtml }) {
  const spaces = await listConfluenceSpaces();
  const target =
    (spaceKey && spaces.find((s) => s.key.toLowerCase() === String(spaceKey).toLowerCase())) || spaces[0];
  if (!target) {
    throw new Error('No accessible Confluence space found. Ensure Confluence is enabled and a space exists.');
  }

  const res = await callAtlassian(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      spaceId: String(target.id),
      status: 'current',
      title,
      body: {
        representation: 'storage',
        value: storageHtml,
      },
    }),
  });

  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(`Confluence page creation failed (${res.status}): ${errTxt.slice(0, 240)}`);
  }

  const created = await res.json();
  return {
    id: created.id,
    title: created.title,
    spaceKey: target.key,
    webui: (created._links && created._links.webui) || '',
  };
}

async function createJiraTask({ projectKey, summary, description, priority = 'High', labels = ['contextdeck-mitigation'] }) {
  const body = {
    fields: {
      project: { key: projectKey },
      summary: String(summary).slice(0, 240),
      issuetype: { name: 'Task' },
      labels,
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: String(description || summary) }],
          },
        ],
      },
    },
  };

  if (priority) {
    body.fields.priority = { name: priority };
  }

  let res = await callAtlassian(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  // Fallback if priority field isn't on the project's create screen
  if (!res.ok && body.fields.priority) {
    delete body.fields.priority;
    res = await callAtlassian(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  if (!res.ok) {
    const errTxt = await res.text();
    throw new Error(`Jira task creation failed (${res.status}): ${errTxt.slice(0, 240)}`);
  }

  const created = await res.json();
  return {
    id: created.id,
    key: created.key,
    summary,
  };
}

async function seedSampleIssuesInJira(projectKey) {
  const sample = getSampleWorkspace(projectKey);
  const created = [];
  for (const item of sample.issues.slice(0, 5)) {
    const task = await createJiraTask({
      projectKey,
      summary: `[Sample] ${item.summary}`,
      description: item.description,
      priority: item.priority,
      labels: [...item.labels, 'contextdeck-demo'],
    });
    created.push(task);
  }
  return created;
}

module.exports = {
  fetchWorkspaceContext,
  createConfluencePage,
  createJiraTask,
  seedSampleIssuesInJira,
  listJiraProjects,
  listConfluenceSpaces,
};
