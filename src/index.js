const ResolverPkg = require('@forge/resolver');
const Resolver = ResolverPkg.default || ResolverPkg;
const { analyzeWorkspace } = require('./core/analyzer');
const { buildPptxBuffer } = require('./core/pptxBuilder');
const { buildConfluenceStorageHtml } = require('./core/confluenceFormatter');
const { getSampleWorkspace } = require('./core/sampleWorkspace');
const atlassianClient = require('./services/atlassianClient');
const kvsStore = require('./services/kvsStore');
const { probeZhixingMcp } = require('./services/zhixingBridge');
const { createRovoActions } = require('./actions/rovoActions');

const resolver = new Resolver();

resolver.define('getDashboard', async ({ payload = {}, context = {} }) => {
  const ctxProjectKey =
    payload.projectKey ||
    (context.extension && context.extension.project && context.extension.project.key) ||
    null;
  const ctxSpaceKey =
    payload.spaceKey ||
    (context.extension && context.extension.space && context.extension.space.key) ||
    null;
  const ctxIssueKey =
    payload.epicKey ||
    (context.extension && context.extension.issue && context.extension.issue.key) ||
    null;

  const forceSample = Boolean(payload.forceSample);
  let workspace;
  if (forceSample) {
    const liveProjects = await atlassianClient.listJiraProjects();
    const liveSpaces = await atlassianClient.listConfluenceSpaces();
    workspace = {
      ...getSampleWorkspace(ctxProjectKey || (liveProjects[0]?.key) || 'LAUNCH', ctxSpaceKey || (liveSpaces[0]?.key) || 'PROD'),
      availableProjects: liveProjects,
      availableSpaces: liveSpaces,
    };
  } else {
    workspace = await atlassianClient.fetchWorkspaceContext({
      projectKey: ctxProjectKey,
      spaceKey: ctxSpaceKey,
      epicKey: payload.focusCurrentIssue ? ctxIssueKey : null,
      useSampleFallback: true,
    });
  }

  const settings = await kvsStore.getStudioSettings();
  const analysis = analyzeWorkspace(workspace, {
    audience: payload.audience || settings.defaultAudience,
    title: payload.title || null,
    epicKey: payload.focusCurrentIssue ? ctxIssueKey : null,
  });
  const history = await kvsStore.getBriefHistory(analysis.projectKey);

  return {
    analysis,
    history,
    settings,
    availableProjects: workspace.availableProjects || [],
    availableSpaces: workspace.availableSpaces || [],
    contextMeta: {
      moduleKey: (context.extension && context.extension.type) || 'jira:projectPage',
      projectKey: ctxProjectKey,
      spaceKey: ctxSpaceKey,
      issueKey: ctxIssueKey,
    },
  };
});

resolver.define('exportPptx', async ({ payload = {}, context = {} }) => {
  const projectKey =
    payload.projectKey ||
    (context.extension && context.extension.project && context.extension.project.key) ||
    null;
  const spaceKey =
    payload.spaceKey ||
    (context.extension && context.extension.space && context.extension.space.key) ||
    null;

  const workspace = payload.forceSample
    ? getSampleWorkspace(projectKey || 'LAUNCH', spaceKey || 'PROD')
    : await atlassianClient.fetchWorkspaceContext({
        projectKey,
        spaceKey,
        useSampleFallback: true,
      });

  const analysis = analyzeWorkspace(workspace, {
    audience: payload.audience || 'Executive QBR & Steering Committee',
    title: payload.title || null,
  });
  const pptxBuf = buildPptxBuffer(analysis);
  const saved = await kvsStore.saveBriefSnapshot(analysis);

  const safeSlug = String(analysis.projectKey || 'workspace').replace(/[^A-Za-z0-9_-]/g, '');
  return {
    fileName: `ContextDeck-${safeSlug}-${analysis.receiptId}.pptx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    base64: pptxBuf.toString('base64'),
    bytes: pptxBuf.length,
    receiptId: analysis.receiptId,
    receiptHash: analysis.receiptHash,
    scoreDelta: saved.scoreDelta,
    history: saved.history,
  };
});

resolver.define('publishConfluence', async ({ payload = {}, context = {} }) => {
  const projectKey =
    payload.projectKey ||
    (context.extension && context.extension.project && context.extension.project.key) ||
    null;
  const spaceKey =
    payload.spaceKey ||
    (context.extension && context.extension.space && context.extension.space.key) ||
    null;

  const workspace = payload.forceSample
    ? getSampleWorkspace(projectKey || 'LAUNCH', spaceKey || 'PROD')
    : await atlassianClient.fetchWorkspaceContext({
        projectKey,
        spaceKey,
        useSampleFallback: true,
      });

  const analysis = analyzeWorkspace(workspace, {
    audience: payload.audience || 'Executive QBR & Steering Committee',
    title: payload.title || null,
  });

  const html = buildConfluenceStorageHtml(analysis);
  const pageTitle =
    payload.title ||
    `Executive Readiness Brief: ${analysis.projectKey} (${analysis.generatedAt.slice(0, 10)} · ${analysis.receiptId})`;

  const created = await atlassianClient.createConfluencePage({
    spaceKey,
    title: pageTitle,
    storageHtml: html,
  });
  const saved = await kvsStore.saveBriefSnapshot(analysis);

  return {
    created,
    receiptId: analysis.receiptId,
    history: saved.history,
  };
});

resolver.define('createMitigations', async ({ payload = {}, context = {} }) => {
  const actions = createRovoActions({
    fetchWorkspaceContext: atlassianClient.fetchWorkspaceContext,
    createConfluencePage: atlassianClient.createConfluencePage,
    createJiraTask: atlassianClient.createJiraTask,
    saveBriefSnapshot: kvsStore.saveBriefSnapshot,
  });

  const projectKey =
    payload.projectKey ||
    (context.extension && context.extension.project && context.extension.project.key) ||
    null;

  return actions.createMitigationTasks({
    projectKey,
    maxTasks: payload.maxTasks || 3,
  });
});

resolver.define('seedSampleIssues', async ({ payload = {}, context = {} }) => {
  const projectKey =
    payload.projectKey ||
    (context.extension && context.extension.project && context.extension.project.key) ||
    null;
  if (!projectKey) {
    throw new Error('Select a Jira project first to seed sample issues.');
  }
  const created = await atlassianClient.seedSampleIssuesInJira(projectKey);
  return { projectKey, created };
});

resolver.define('saveSettings', async ({ payload = {} }) => {
  const settings = await kvsStore.saveStudioSettings(payload);
  let bridgeStatus = null;
  if (settings.enableZhixingBridge) {
    bridgeStatus = await probeZhixingMcp(settings.zhixingMcpEndpoint);
  }
  return { settings, bridgeStatus };
});

const rovoActions = createRovoActions({
  fetchWorkspaceContext: atlassianClient.fetchWorkspaceContext,
  createConfluencePage: atlassianClient.createConfluencePage,
  createJiraTask: atlassianClient.createJiraTask,
  saveBriefSnapshot: kvsStore.saveBriefSnapshot,
});

exports.studioResolver = resolver.getDefinitions();
exports.analyzeWorkspaceContext = rovoActions.analyzeWorkspaceContext;
exports.auditReleaseReadiness = rovoActions.auditReleaseReadiness;
exports.generateExecutiveBrief = rovoActions.generateExecutiveBrief;
exports.publishConfluenceBrief = rovoActions.publishConfluenceBrief;
exports.createMitigationTasks = rovoActions.createMitigationTasks;
