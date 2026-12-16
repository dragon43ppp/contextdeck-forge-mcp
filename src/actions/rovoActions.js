const { analyzeWorkspace } = require('../core/analyzer');
const { buildConfluenceStorageHtml } = require('../core/confluenceFormatter');

function createRovoActions(deps) {
  const {
    fetchWorkspaceContext,
    createConfluencePage,
    createJiraTask,
    saveBriefSnapshot,
  } = deps;

  async function analyzeWorkspaceContext(payload = {}) {
    const workspace = await fetchWorkspaceContext({
      projectKey: payload.projectKey || null,
      spaceKey: payload.spaceKey || null,
      useSampleFallback: true,
    });
    const analysis = analyzeWorkspace(workspace, {
      audience: payload.audience || 'Executive QBR & Steering Committee',
    });

    return {
      status: 'ok',
      receiptId: analysis.receiptId,
      receiptHash: analysis.receiptHash,
      projectKey: analysis.projectKey,
      projectName: analysis.projectName,
      spaceKey: analysis.spaceKey,
      isSampleData: analysis.isSampleData,
      readinessScore: analysis.readinessScore,
      verdict: analysis.verdict,
      completionPct: analysis.completionPct,
      pillars: analysis.pillars,
      counts: analysis.counts,
      topBlockers: analysis.blockedIssues.slice(0, 5).map((i) => ({
        key: i.key,
        summary: i.summary,
        priority: i.priority,
        assignee: i.assignee || 'UNASSIGNED',
        dueDate: i.dueDate,
      })),
      specDriftAlerts: analysis.specDriftAlerts.slice(0, 6),
      contextGraphSummary: {
        nodes: analysis.graph.nodes.length,
        edges: analysis.graph.edges.length,
      },
    };
  }

  async function auditReleaseReadiness(payload = {}) {
    const workspace = await fetchWorkspaceContext({
      projectKey: payload.projectKey || null,
      epicKey: payload.epicKey || null,
      useSampleFallback: true,
    });
    const analysis = analyzeWorkspace(workspace, {
      epicKey: payload.epicKey || null,
      audience: 'Release Go/No-Go Review',
    });

    return {
      status: 'ok',
      projectKey: analysis.projectKey,
      focusEpic: analysis.focusEpic,
      verdict: analysis.verdict,
      readinessScore: analysis.readinessScore,
      pillars: analysis.pillars,
      releaseGates: [
        {
          gate: 'Zero unowned P1/Highest blockers',
          passed: !analysis.blockedIssues.some((b) => !b.assignee),
          detail: `${analysis.blockedIssues.filter((b) => !b.assignee).length} unowned blockers`,
        },
        {
          gate: 'No overdue active deliverables',
          passed: analysis.overdueIssues.length === 0,
          detail: `${analysis.overdueIssues.length} overdue items`,
        },
        {
          gate: 'All high-priority issues backed by fresh Confluence specs',
          passed: analysis.specDriftAlerts.length === 0,
          detail: `${analysis.specDriftAlerts.length} spec-drift alerts`,
        },
      ],
      recommendedMitigations: analysis.mitigations.slice(0, 5),
      receiptId: analysis.receiptId,
    };
  }

  async function generateExecutiveBrief(payload = {}) {
    const workspace = await fetchWorkspaceContext({
      projectKey: payload.projectKey || null,
      spaceKey: payload.spaceKey || null,
      useSampleFallback: true,
    });
    const analysis = analyzeWorkspace(workspace, {
      audience: payload.audience || 'Executive QBR & Steering Committee',
      title: payload.title || null,
    });
    const saved = await saveBriefSnapshot(analysis);

    return {
      status: 'ok',
      receiptId: analysis.receiptId,
      receiptHash: analysis.receiptHash,
      scoreDelta: saved.scoreDelta,
      briefTitle: analysis.briefTitle,
      verdict: analysis.verdict,
      readinessScore: analysis.readinessScore,
      slideCount: analysis.slides.length,
      slides: analysis.slides,
      studioDownloadHint:
        'Open ContextDeck Studio in your Jira project sidebar or Confluence content action to download the native 16:9 PowerPoint (.pptx) deck for this receipt.',
    };
  }

  async function publishConfluenceBrief(payload = {}) {
    const workspace = await fetchWorkspaceContext({
      projectKey: payload.projectKey || null,
      spaceKey: payload.spaceKey || null,
      useSampleFallback: true,
    });
    const analysis = analyzeWorkspace(workspace, {
      audience: payload.audience || 'Executive QBR & Steering Committee',
      title: payload.title || null,
    });
    const html = buildConfluenceStorageHtml(analysis);
    const pageTitle =
      payload.title ||
      `Executive Readiness Brief: ${analysis.projectKey} (${analysis.generatedAt.slice(0, 10)})`;

    const created = await createConfluencePage({
      spaceKey: payload.spaceKey || workspace.spaceKey,
      title: pageTitle,
      storageHtml: html,
    });
    await saveBriefSnapshot(analysis);

    return {
      status: 'published',
      pageId: created.id,
      pageTitle: created.title,
      spaceKey: created.spaceKey,
      webui: created.webui,
      receiptId: analysis.receiptId,
      readinessScore: analysis.readinessScore,
      verdict: analysis.verdict,
    };
  }

  async function createMitigationTasks(payload = {}) {
    const maxTasks = Math.max(1, Math.min(5, Number(payload.maxTasks) || 3));
    const workspace = await fetchWorkspaceContext({
      projectKey: payload.projectKey || null,
      useSampleFallback: true,
    });
    const analysis = analyzeWorkspace(workspace);
    const targetProject = payload.projectKey || (workspace.availableProjects && workspace.availableProjects[0]?.key) || workspace.projectKey;

    if (!targetProject || targetProject === 'WORKSPACE') {
      throw new Error('Specify a valid Jira projectKey to create mitigation tasks.');
    }

    const targets = analysis.mitigations.slice(0, maxTasks);
    const createdTasks = [];
    for (const m of targets) {
      const created = await createJiraTask({
        projectKey: targetProject,
        summary: `[ContextDeck] ${m.title}`,
        description: `${m.rationale}\n\nLinked issue: ${m.linkedKey}\nSuggested owner: ${m.ownerSuggestion}\nGenerated from ContextDeck receipt ${analysis.receiptId}`,
        priority: m.priority,
        labels: ['contextdeck-mitigation', m.category.toLowerCase()],
      });
      createdTasks.push(created);
    }

    return {
      status: 'created',
      projectKey: targetProject,
      createdCount: createdTasks.length,
      tasks: createdTasks,
      receiptId: analysis.receiptId,
    };
  }

  return {
    analyzeWorkspaceContext,
    auditReleaseReadiness,
    generateExecutiveBrief,
    publishConfluenceBrief,
    createMitigationTasks,
  };
}

module.exports = { createRovoActions };
