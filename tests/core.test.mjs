import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { getSampleWorkspace } = require('../src/core/sampleWorkspace');
const { analyzeWorkspace } = require('../src/core/analyzer');
const { buildPptxBuffer } = require('../src/core/pptxBuilder');
const { buildConfluenceStorageHtml } = require('../src/core/confluenceFormatter');
const { createRovoActions } = require('../src/actions/rovoActions');

test('analyzer computes deterministic readiness score, silent spec drift, context graph, and 5 slides', () => {
  const ws = getSampleWorkspace('LAUNCH', 'PROD');
  const nowMs = Date.parse('2026-12-17T00:00:00Z');
  const a1 = analyzeWorkspace(ws, { nowMs, audience: 'Board of Directors' });
  const a2 = analyzeWorkspace(ws, { nowMs, audience: 'Board of Directors' });

  assert.equal(a1.receiptId, a2.receiptId);
  assert.equal(a1.receiptHash, a2.receiptHash);
  assert.equal(a1.slides.length, 5);
  assert.equal(a1.verdict, 'HOLD');
  assert.ok(a1.readinessScore >= 0 && a1.readinessScore <= 100);
  assert.equal(a1.counts.blockedIssues, 2);
  assert.ok(a1.specDriftAlerts.length >= 2, 'should flag missing & stale Confluence specs');
  assert.ok(a1.graph.nodes.length >= 8);
  assert.ok(a1.graph.edges.length >= 5);
  assert.ok(a1.mitigations.length >= 3);
});

test('analyzer produces GO verdict on clean, fresh, unblocked workspace', () => {
  const nowIso = '2026-12-17T00:00:00Z';
  const cleanWs = {
    projectKey: 'CLEAN',
    projectName: 'Clean Release',
    spaceKey: 'DOC',
    issues: [
      { key: 'CLEAN-1', summary: 'Ship v2', status: 'In Progress', statusCategory: 'indeterminate', priority: 'High', assignee: 'Alice', dueDate: '2027-01-10', updated: nowIso, labels: [] },
      { key: 'CLEAN-2', summary: 'QA pass', status: 'Done', statusCategory: 'done', priority: 'Medium', assignee: 'Bob', dueDate: '2026-12-10', updated: nowIso, labels: [] },
    ],
    pages: [
      { id: 'pg-1', title: 'CLEAN-1 Release Architecture', spaceKey: 'DOC', updated: nowIso, excerpt: 'Covers CLEAN-1 rollout.' },
    ],
  };
  const res = analyzeWorkspace(cleanWs, { nowMs: Date.parse(nowIso) });
  assert.equal(res.verdict, 'GO');
  assert.equal(res.readinessScore, 100);
  assert.equal(res.specDriftAlerts.length, 0);
});

test('native OOXML pptxBuilder produces valid ZIP with all 5 slides and metadata', () => {
  const ws = getSampleWorkspace('LAUNCH', 'PROD');
  const analysis = analyzeWorkspace(ws);
  const buf = buildPptxBuffer(analysis);

  assert.ok(Buffer.isBuffer(buf));
  assert.ok(buf.length > 10000, 'pptx should be > 10KB');
  // PKZIP local header magic bytes PK\x03\x04
  assert.equal(buf[0], 0x50);
  assert.equal(buf[1], 0x4b);
  assert.equal(buf[2], 0x03);
  assert.equal(buf[3], 0x04);

  const text = buf.toString('utf8');
  for (const requiredPart of [
    '[Content_Types].xml',
    '_rels/.rels',
    'ppt/presentation.xml',
    'ppt/slideMasters/slideMaster1.xml',
    'ppt/slideLayouts/slideLayout1.xml',
    'ppt/theme/theme1.xml',
    'ppt/slides/slide1.xml',
    'ppt/slides/slide2.xml',
    'ppt/slides/slide3.xml',
    'ppt/slides/slide4.xml',
    'ppt/slides/slide5.xml',
  ]) {
    assert.ok(text.includes(requiredPart), `missing OOXML part: ${requiredPart}`);
  }
  assert.ok(text.includes(analysis.receiptId));
});

test('confluenceFormatter produces valid escaped Confluence Storage XHTML', () => {
  const ws = getSampleWorkspace('LAUNCH', 'PROD');
  ws.issues[0].summary = 'Q1 Launch & <Security> "Hardening"';
  const analysis = analyzeWorkspace(ws);
  const html = buildConfluenceStorageHtml(analysis);

  assert.ok(html.includes('ac:structured-macro ac:name="status"'));
  assert.ok(html.includes(analysis.receiptId));
  assert.ok(!html.includes('<Security>'), 'raw HTML tags must be escaped');
});

test('all 5 Rovo / MCP action handlers run cleanly end-to-end', async () => {
  const createdPages = [];
  const createdTasks = [];
  const savedSnapshots = [];

  const actions = createRovoActions({
    fetchWorkspaceContext: async ({ projectKey }) => ({
      ...getSampleWorkspace(projectKey || 'LAUNCH', 'PROD'),
      availableProjects: [{ key: projectKey || 'LAUNCH', name: 'Launch' }],
    }),
    createConfluencePage: async (arg) => {
      createdPages.push(arg);
      return { id: '99901', title: arg.title, spaceKey: arg.spaceKey || 'PROD', webui: '/spaces/PROD/pages/99901' };
    },
    createJiraTask: async (arg) => {
      const idx = createdTasks.length + 1;
      const t = { id: String(1000 + idx), key: `${arg.projectKey}-90${idx}`, summary: arg.summary };
      createdTasks.push(t);
      return t;
    },
    saveBriefSnapshot: async (analysis) => {
      savedSnapshots.push(analysis.receiptId);
      return { entry: { receiptId: analysis.receiptId }, scoreDelta: 4, history: [] };
    },
  });

  const ctxRes = await actions.analyzeWorkspaceContext({ projectKey: 'LAUNCH' });
  assert.equal(ctxRes.status, 'ok');
  assert.equal(ctxRes.verdict, 'HOLD');

  const auditRes = await actions.auditReleaseReadiness({ projectKey: 'LAUNCH', epicKey: 'LAUNCH-101' });
  assert.equal(auditRes.releaseGates.length, 3);

  const briefRes = await actions.generateExecutiveBrief({ projectKey: 'LAUNCH', audience: 'Board' });
  assert.equal(briefRes.slideCount, 5);
  assert.equal(briefRes.scoreDelta, 4);

  const pubRes = await actions.publishConfluenceBrief({ projectKey: 'LAUNCH', spaceKey: 'PROD' });
  assert.equal(pubRes.status, 'published');
  assert.equal(createdPages.length, 1);

  const taskRes = await actions.createMitigationTasks({ projectKey: 'LAUNCH', maxTasks: 3 });
  assert.equal(taskRes.createdCount, 3);
  assert.equal(createdTasks.length, 3);
  assert.equal(savedSnapshots.length, 2);
});

test('rovo:skill SKILL.md contains required YAML frontmatter', () => {
  const skillPath = path.resolve('skills/executive-deck-brief/SKILL.md');
  const raw = fs.readFileSync(skillPath, 'utf8');
  assert.ok(raw.startsWith('---'), 'SKILL.md must begin with YAML frontmatter');
  assert.ok(raw.includes('name: executive-deck-brief'));
  assert.ok(raw.includes('description:'));
});

test('src/index.js loads cleanly and exports studioResolver + all 5 Rovo/MCP actions', () => {
  const entry = require('../src/index');
  assert.equal(typeof entry.studioResolver, 'function');
  assert.equal(typeof entry.analyzeWorkspaceContext, 'function');
  assert.equal(typeof entry.auditReleaseReadiness, 'function');
  assert.equal(typeof entry.generateExecutiveBrief, 'function');
  assert.equal(typeof entry.publishConfluenceBrief, 'function');
  assert.equal(typeof entry.createMitigationTasks, 'function');
});
