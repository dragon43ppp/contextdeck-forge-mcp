const crypto = require('crypto');

const HIGH_PRIORITIES = new Set(['highest', 'high', 'blocker', 'critical', 'p0', 'p1']);

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function daysSince(isoDate, nowMs) {
  if (!isoDate) return 0;
  const t = Date.parse(isoDate);
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((nowMs - t) / 86400000));
}

function isOverdue(issue, nowMs) {
  if (!issue.dueDate || issue.statusCategory === 'done') return false;
  const dueMs = Date.parse(`${issue.dueDate}T23:59:59Z`);
  return !Number.isNaN(dueMs) && dueMs < nowMs;
}

function isBlocked(issue) {
  if (issue.statusCategory === 'done') return false;
  if (issue.blocked) return true;
  const status = String(issue.status || '').toLowerCase();
  const labels = (issue.labels || []).map((l) => String(l).toLowerCase());
  return (
    status.includes('block') ||
    status.includes('imped') ||
    status.includes('hold') ||
    labels.some((l) => l.includes('block') || l.includes('escalat'))
  );
}

function isHighPriority(issue) {
  return HIGH_PRIORITIES.has(String(issue.priority || '').toLowerCase());
}

function extractMentionedKeys(text, knownKeysSet) {
  if (!text) return [];
  const matches = String(text).match(/[A-Z][A-Z0-9_]+-\d+/g) || [];
  const found = [];
  for (const m of matches) {
    if (knownKeysSet.has(m) && !found.includes(m)) found.push(m);
  }
  return found;
}

/**
 * Deterministic cross-product delivery & executive readiness analyzer.
 * Produces:
 *  - 0-100 Executive Readiness Score (4 transparent 25-pt pillars)
 *  - GO / CONDITIONAL_GO / HOLD verdict
 *  - Silent Spec Drift alerts (missing docs + stale Confluence specs)
 *  - Cross-Product Context Graph (Jira Issues <-> Confluence Pages <-> Owners)
 *  - 5-Slide Executive Deck Storyboard
 *  - Actionable Mitigation Plan
 *  - Deterministic SHA-256 Context Fingerprint
 */
function analyzeWorkspace(workspace, options = {}) {
  const nowMs = options.nowMs || Date.now();
  const audience = options.audience || 'Executive QBR & Steering Committee';
  const projectKey = workspace.projectKey || 'WORKSPACE';
  const projectName = workspace.projectName || projectKey;
  const spaceKey = workspace.spaceKey || 'ALL';
  const issues = Array.isArray(workspace.issues) ? workspace.issues : [];
  const pages = Array.isArray(workspace.pages) ? workspace.pages : [];
  const focusEpic = options.epicKey || null;

  const knownKeys = new Set(issues.map((i) => i.key));
  const activeIssues = issues.filter((i) => i.statusCategory !== 'done');
  const doneIssues = issues.filter((i) => i.statusCategory === 'done');
  const blockedIssues = activeIssues.filter(isBlocked);
  const overdueIssues = activeIssues.filter((i) => isOverdue(i, nowMs));
  const unassignedActive = activeIssues.filter((i) => !i.assignee);
  const unassignedHigh = unassignedActive.filter(isHighPriority);
  const highActive = activeIssues.filter(isHighPriority);

  // Map Confluence pages <-> Jira issue keys
  const issueToPages = new Map();
  const pageLinks = pages.map((p) => {
    const corpus = `${p.title || ''} ${p.excerpt || ''}`;
    const linkedKeys = extractMentionedKeys(corpus, knownKeys);
    const staleDays = daysSince(p.updated, nowMs);
    for (const k of linkedKeys) {
      if (!issueToPages.has(k)) issueToPages.set(k, []);
      issueToPages.get(k).push({ ...p, staleDays });
    }
    return { ...p, linkedKeys, staleDays };
  });

  // Detect Silent Spec Drift
  const specDriftAlerts = [];
  for (const issue of highActive) {
    const linked = issueToPages.get(issue.key) || [];
    if (linked.length === 0) {
      specDriftAlerts.push({
        type: 'MISSING_SPEC',
        severity: 'HIGH',
        issueKey: issue.key,
        summary: issue.summary,
        message: `${issue.key} (${issue.priority}) has no linked Confluence specification or runbook.`,
      });
    } else {
      for (const pg of linked) {
        if (pg.staleDays >= 30) {
          specDriftAlerts.push({
            type: 'STALE_SPEC',
            severity: 'MEDIUM',
            issueKey: issue.key,
            pageId: pg.id,
            pageTitle: pg.title,
            staleDays: pg.staleDays,
            message: `"${pg.title}" was last updated ${pg.staleDays}d ago while linked ${issue.key} is actively ${issue.status}.`,
          });
        }
      }
    }
  }

  // 4-Pillar Executive Readiness Scoring (25 pts each = 100 pts)
  const totalActive = Math.max(activeIssues.length, 1);
  const overdueRatio = overdueIssues.length / totalActive;
  const scheduleScore = issues.length === 0
    ? 25
    : clamp(Math.round(25 - overdueRatio * 28 - overdueIssues.filter(isHighPriority).length * 3), 0, 25);

  const blockerRatio = blockedIssues.length / totalActive;
  const blockerScore = issues.length === 0
    ? 25
    : clamp(Math.round(25 - blockedIssues.length * 6 - blockerRatio * 12), 0, 25);

  const assignedRatio = (activeIssues.length - unassignedActive.length) / totalActive;
  const ownershipScore = issues.length === 0
    ? 25
    : clamp(Math.round(assignedRatio * 25 - unassignedHigh.length * 4), 0, 25);

  const highWithFreshSpec = highActive.filter((i) => {
    const linked = issueToPages.get(i.key) || [];
    return linked.some((p) => p.staleDays < 30);
  }).length;
  const alignmentRatio = highActive.length === 0 ? 1 : highWithFreshSpec / highActive.length;
  const alignmentScore = issues.length === 0
    ? 25
    : clamp(Math.round(alignmentRatio * 25), 0, 25);

  const readinessScore = clamp(
    scheduleScore + blockerScore + ownershipScore + alignmentScore,
    0,
    100
  );

  let verdict = 'GO';
  if (readinessScore < 60 || blockedIssues.some((b) => !b.assignee)) {
    verdict = 'HOLD';
  } else if (readinessScore < 80 || blockedIssues.length > 0 || overdueIssues.length > 0) {
    verdict = 'CONDITIONAL_GO';
  }

  // Build Cross-Product Context Graph (Jira Issues <-> Confluence Pages <-> Owners)
  const nodes = [];
  const edges = [];
  const ownerSet = new Set();

  for (const issue of issues.slice(0, 12)) {
    const kind = isBlocked(issue) ? 'blocker' : issue.statusCategory === 'done' ? 'done' : 'jira';
    nodes.push({
      id: `jira:${issue.key}`,
      label: issue.key,
      subtitle: issue.summary.slice(0, 42),
      kind,
      status: issue.status,
      priority: issue.priority,
    });
    if (issue.assignee) {
      ownerSet.add(issue.assignee);
      edges.push({
        from: `owner:${issue.assignee}`,
        to: `jira:${issue.key}`,
        relation: 'owns',
      });
    }
  }

  for (const owner of ownerSet) {
    nodes.push({
      id: `owner:${owner}`,
      label: owner,
      subtitle: 'Delivery Owner',
      kind: 'owner',
    });
  }

  for (const pg of pageLinks.slice(0, 8)) {
    nodes.push({
      id: `conf:${pg.id}`,
      label: pg.title.slice(0, 28),
      subtitle: `Updated ${pg.staleDays}d ago`,
      kind: pg.staleDays >= 30 ? 'stale_spec' : 'confluence',
      staleDays: pg.staleDays,
    });
    for (const k of pg.linkedKeys) {
      if (nodes.some((n) => n.id === `jira:${k}`)) {
        edges.push({
          from: `conf:${pg.id}`,
          to: `jira:${k}`,
          relation: pg.staleDays >= 30 ? 'stale_spec_for' : 'documents',
        });
      }
    }
  }

  // Build prioritized Mitigation Plan
  const mitigations = [];
  for (const b of blockedIssues) {
    mitigations.push({
      priority: 'Highest',
      linkedKey: b.key,
      category: 'UNBLOCK',
      title: `Unblock ${b.key}: ${b.summary.slice(0, 68)}`,
      ownerSuggestion: b.assignee || 'Assign Engineering Lead Immediately',
      rationale: b.assignee
        ? `Active blocker assigned to ${b.assignee}; escalate dependency before release cutoff.`
        : `Unowned P1 blocker (${b.key}) is currently holding release readiness.`,
    });
  }
  for (const u of unassignedHigh) {
    if (!mitigations.some((m) => m.linkedKey === u.key)) {
      mitigations.push({
        priority: 'High',
        linkedKey: u.key,
        category: 'OWNERSHIP',
        title: `Assign DRI for ${u.key}: ${u.summary.slice(0, 68)}`,
        ownerSuggestion: 'Project Lead',
        rationale: `High-priority active work item has no assignee and threatens delivery predictability.`,
      });
    }
  }
  for (const d of specDriftAlerts) {
    if (mitigations.length >= 6) break;
    mitigations.push({
      priority: d.severity === 'HIGH' ? 'High' : 'Medium',
      linkedKey: d.issueKey,
      category: 'SPEC_SYNC',
      title:
        d.type === 'MISSING_SPEC'
          ? `Create Confluence spec/runbook for ${d.issueKey}`
          : `Refresh stale Confluence spec "${(d.pageTitle || '').slice(0, 42)}" (${d.staleDays}d old)`,
      ownerSuggestion: 'Product / Tech Lead',
      rationale: d.message,
    });
  }

  const completionPct = issues.length === 0 ? 0 : Math.round((doneIssues.length / issues.length) * 100);
  const briefTitle =
    options.title || `${projectName} — Executive Readiness & Context Brief`;
  const generatedAt = new Date(nowMs).toISOString();

  // Deterministic 5-Slide Executive Deck Storyboard
  const slides = [
    {
      index: 1,
      layout: 'cover',
      title: briefTitle,
      subtitle: `Audience: ${audience}  |  Project: ${projectKey}  |  Confluence Space: ${spaceKey}`,
      badge: `VERDICT: ${verdict.replace('_', ' ')} (${readinessScore}/100)`,
      bullets: [
        `Live Cross-Product Snapshot: ${issues.length} Jira issues & ${pages.length} Confluence specifications analyzed`,
        `Completion Velocity: ${doneIssues.length}/${issues.length} work items completed (${completionPct}%)`,
        `Active Risk Signal: ${blockedIssues.length} blockers, ${overdueIssues.length} overdue items, ${specDriftAlerts.length} spec-drift alerts`,
      ],
    },
    {
      index: 2,
      layout: 'scorecard',
      title: '4-Pillar Executive Readiness Scorecard',
      subtitle: `Composite Readiness Score: ${readinessScore}/100 — Verdict: ${verdict.replace('_', ' ')}`,
      metrics: [
        { name: 'Schedule Health', score: scheduleScore, max: 25, detail: `${overdueIssues.length} overdue active items` },
        { name: 'Blocker Control', score: blockerScore, max: 25, detail: `${blockedIssues.length} blocked items` },
        { name: 'Ownership Coverage', score: ownershipScore, max: 25, detail: `${unassignedActive.length} unassigned (${unassignedHigh.length} high-priority)` },
        { name: 'Spec Alignment', score: alignmentScore, max: 25, detail: `${highWithFreshSpec}/${highActive.length} high-priority items backed by fresh specs` },
      ],
      bullets: [
        scheduleScore < 18
          ? 'Schedule pressure requires immediate scope triage on overdue items.'
          : 'Milestone dates remain largely intact across active workstreams.',
        alignmentScore < 18
          ? 'Silent spec drift detected between live Jira execution and Confluence documentation.'
          : 'Confluence documentation stays aligned with high-priority Jira execution.',
      ],
    },
    {
      index: 3,
      layout: 'risks',
      title: 'Critical Blockers, Overdue Risks & Ownership Gaps',
      subtitle: 'Top execution hazards requiring leadership visibility this week',
      rows: [
        ...blockedIssues.map((i) => ({
          key: i.key,
          summary: i.summary,
          status: i.status,
          priority: i.priority,
          owner: i.assignee || 'UNASSIGNED',
          risk: 'BLOCKED',
        })),
        ...overdueIssues
          .filter((o) => !blockedIssues.some((b) => b.key === o.key))
          .map((i) => ({
            key: i.key,
            summary: i.summary,
            status: i.status,
            priority: i.priority,
            owner: i.assignee || 'UNASSIGNED',
            risk: `OVERDUE (${i.dueDate})`,
          })),
        ...unassignedHigh
          .filter((u) => !blockedIssues.some((b) => b.key === u.key) && !overdueIssues.some((o) => o.key === u.key))
          .map((i) => ({
            key: i.key,
            summary: i.summary,
            status: i.status,
            priority: i.priority,
            owner: 'UNASSIGNED',
            risk: 'NO OWNER',
          })),
      ].slice(0, 6),
    },
    {
      index: 4,
      layout: 'graph',
      title: 'Cross-Product Context Graph & Silent Spec Drift',
      subtitle: `${nodes.length} connected entities (${edges.length} Jira ↔ Confluence ↔ Owner links)`,
      bullets:
        specDriftAlerts.length > 0
          ? specDriftAlerts.slice(0, 5).map((a) => `[${a.severity}] ${a.message}`)
          : ['Zero silent spec drift detected: all active high-priority Jira issues map to fresh Confluence documentation.'],
      stats: {
        jiraNodes: issues.length,
        confluenceNodes: pages.length,
        ownerNodes: ownerSet.size,
        crossLinks: edges.filter((e) => e.from.startsWith('conf:')).length,
        driftAlerts: specDriftAlerts.length,
      },
    },
    {
      index: 5,
      layout: 'actions',
      title: 'Executive Decisions Needed & 7-Day Mitigation Plan',
      subtitle: 'Prioritized remediation queue — executable directly via Rovo Agent or Atlassian MCP',
      bullets:
        mitigations.length > 0
          ? mitigations.slice(0, 5).map((m, idx) => `${idx + 1}. [${m.priority}] ${m.title} — ${m.ownerSuggestion}`)
          : ['No critical remediations required. Proceed with scheduled release window.'],
    },
  ];

  // Deterministic SHA-256 fingerprint for audit trail & week-over-week comparison
  const canonicalPayload = JSON.stringify({
    projectKey,
    spaceKey,
    focusEpic,
    readinessScore,
    verdict,
    issueKeys: issues.map((i) => `${i.key}:${i.status}:${i.assignee || ''}`).sort(),
    pageIds: pages.map((p) => `${p.id}:${p.updated || ''}`).sort(),
  });
  const receiptHash = crypto.createHash('sha256').update(canonicalPayload).digest('hex').slice(0, 16).toUpperCase();
  const receiptId = `CD-${projectKey}-${receiptHash.slice(0, 8)}`;

  return {
    receiptId,
    receiptHash,
    generatedAt,
    projectKey,
    projectName,
    spaceKey,
    focusEpic,
    audience,
    briefTitle,
    isSampleData: Boolean(workspace.isSampleData),
    verdict,
    readinessScore,
    completionPct,
    pillars: {
      schedule: scheduleScore,
      blockers: blockerScore,
      ownership: ownershipScore,
      alignment: alignmentScore,
    },
    counts: {
      totalIssues: issues.length,
      activeIssues: activeIssues.length,
      doneIssues: doneIssues.length,
      blockedIssues: blockedIssues.length,
      overdueIssues: overdueIssues.length,
      unassignedActive: unassignedActive.length,
      unassignedHigh: unassignedHigh.length,
      totalPages: pages.length,
      specDriftAlerts: specDriftAlerts.length,
    },
    blockedIssues,
    overdueIssues,
    unassignedHigh,
    specDriftAlerts,
    mitigations,
    graph: { nodes, edges },
    slides,
  };
}

module.exports = { analyzeWorkspace };
