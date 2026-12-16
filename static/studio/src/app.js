let bridgeInvoke = null;
async function getBridgeInvoke() {
  if (bridgeInvoke) return bridgeInvoke;
  // Only import @forge/bridge when running inside an Atlassian Forge iframe
  if (window.parent === window && !window.__BRIDGE__) {
    return null;
  }
  const mod = await import('@forge/bridge');
  bridgeInvoke = mod.invoke;
  return bridgeInvoke;
}

const state = {
  analysis: null,
  history: [],
  settings: {},
  availableProjects: [],
  availableSpaces: [],
  activeSlide: 0,
  standalone: false,
  selectedProject: '',
  selectedSpace: '',
  selectedAudience: 'Executive QBR & Steering Committee',
};

function $(id) {
  return document.getElementById(id);
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, isError = false) {
  const el = $('toast');
  el.textContent = msg;
  el.style.background = isError ? '#991b1b' : '#0f172a';
  el.classList.remove('hidden');
  clearTimeout(window.__cdToast);
  window.__cdToast = setTimeout(() => el.classList.add('hidden'), 4200);
}

function verdictClass(v) {
  if (v === 'GO') return 'pill-ok';
  if (v === 'CONDITIONAL_GO') return 'pill-warn';
  return 'pill-hold';
}

function scoreColor(score, max = 100) {
  const pct = (score / max) * 100;
  if (pct >= 80) return '#00875a';
  if (pct >= 55) return '#d97706';
  return '#de350b';
}

// Standalone fallback for local visual preview outside Forge iframe
function getStandaloneData() {
  const now = new Date().toISOString();
  return {
    analysis: {
      receiptId: 'CD-LAUNCH-9F42A1B8',
      receiptHash: '9F42A1B8C3D4E5F6',
      generatedAt: now,
      projectKey: 'LAUNCH',
      projectName: 'Q1 Enterprise AI Launch (Preview Sandbox)',
      spaceKey: 'PROD',
      audience: state.selectedAudience,
      briefTitle: 'Q1 Enterprise AI Launch — Executive Readiness & Context Brief',
      isSampleData: true,
      verdict: 'HOLD',
      readinessScore: 54,
      completionPct: 25,
      pillars: { schedule: 14, blockers: 9, ownership: 13, alignment: 18 },
      counts: {
        totalIssues: 8, activeIssues: 6, doneIssues: 2, blockedIssues: 2,
        overdueIssues: 2, unassignedActive: 2, unassignedHigh: 2, totalPages: 3, specDriftAlerts: 3,
      },
      specDriftAlerts: [
        { severity: 'HIGH', issueKey: 'LAUNCH-105', message: 'LAUNCH-105 (High) has no linked Confluence specification or runbook.' },
        { severity: 'MEDIUM', issueKey: 'LAUNCH-102', message: '"Q1 Enterprise Launch Architecture" updated 42d ago while linked LAUNCH-102 is Blocked.' },
        { severity: 'MEDIUM', issueKey: 'LAUNCH-103', message: '"EU Compliance Checklist" updated 37d ago while linked LAUNCH-103 is In Progress.' },
      ],
      mitigations: [
        { priority: 'Highest', linkedKey: 'LAUNCH-102', title: 'Unblock LAUNCH-102: OAuth token refresh race in MCP gateway', ownerSuggestion: 'Assign Engineering Lead Immediately', rationale: 'Unowned P1 blocker holding release readiness.' },
        { priority: 'Highest', linkedKey: 'LAUNCH-103', title: 'Unblock LAUNCH-103: Complete EU data residency audit & DPA annex', ownerSuggestion: 'Marcus Chen', rationale: 'Legal sign-off overdue by 1 day.' },
        { priority: 'High', linkedKey: 'LAUNCH-105', title: 'Assign DRI & create spec for LAUNCH-105 latency telemetry', ownerSuggestion: 'Project Lead', rationale: 'High-priority item unowned and undocumented.' },
      ],
      graph: {
        nodes: [
          { id: 'jira:LAUNCH-101', label: 'LAUNCH-101', kind: 'jira' },
          { id: 'jira:LAUNCH-102', label: 'LAUNCH-102', kind: 'blocker' },
          { id: 'jira:LAUNCH-103', label: 'LAUNCH-103', kind: 'blocker' },
          { id: 'jira:LAUNCH-104', label: 'LAUNCH-104', kind: 'jira' },
          { id: 'jira:LAUNCH-106', label: 'LAUNCH-106', kind: 'done' },
          { id: 'conf:1', label: 'GA Launch Architecture', kind: 'stale_spec' },
          { id: 'conf:2', label: 'Rovo & MCP Security Spec', kind: 'confluence' },
          { id: 'conf:3', label: 'EU Compliance Checklist', kind: 'stale_spec' },
          { id: 'owner:Elena', label: 'Elena Vance', kind: 'owner' },
          { id: 'owner:Marcus', label: 'Marcus Chen', kind: 'owner' },
          { id: 'owner:Priya', label: 'Priya Nair', kind: 'owner' },
        ],
        edges: [
          { from: 'conf:1', to: 'jira:LAUNCH-101', relation: 'stale_spec_for' },
          { from: 'conf:1', to: 'jira:LAUNCH-102', relation: 'stale_spec_for' },
          { from: 'conf:2', to: 'jira:LAUNCH-104', relation: 'documents' },
          { from: 'conf:3', to: 'jira:LAUNCH-103', relation: 'stale_spec_for' },
          { from: 'owner:Elena', to: 'jira:LAUNCH-101', relation: 'owns' },
          { from: 'owner:Marcus', to: 'jira:LAUNCH-103', relation: 'owns' },
          { from: 'owner:Priya', to: 'jira:LAUNCH-104', relation: 'owns' },
        ],
      },
      slides: [
        {
          index: 1, layout: 'cover',
          title: 'Q1 Enterprise AI Launch — Executive Readiness & Context Brief',
          subtitle: `Audience: ${state.selectedAudience}  |  Project: LAUNCH  |  Confluence Space: PROD`,
          badge: 'VERDICT: HOLD (54/100)',
          bullets: [
            'Live Cross-Product Snapshot: 8 Jira issues & 3 Confluence specifications analyzed',
            'Completion Velocity: 2/8 work items completed (25%)',
            'Active Risk Signal: 2 blockers, 2 overdue items, 3 spec-drift alerts',
          ],
        },
        {
          index: 2, layout: 'scorecard',
          title: '4-Pillar Executive Readiness Scorecard',
          subtitle: 'Composite Readiness Score: 54/100 — Verdict: HOLD',
          metrics: [
            { name: 'Schedule Health', score: 14, max: 25, detail: '2 overdue active items' },
            { name: 'Blocker Control', score: 9, max: 25, detail: '2 blocked items' },
            { name: 'Ownership Coverage', score: 13, max: 25, detail: '2 unassigned high-priority' },
            { name: 'Spec Alignment', score: 18, max: 25, detail: '2/5 fresh specs' },
          ],
          bullets: [
            'Schedule pressure requires immediate scope triage on overdue items.',
            'Silent spec drift detected between live Jira execution and Confluence documentation.',
          ],
        },
        {
          index: 3, layout: 'risks',
          title: 'Critical Blockers, Overdue Risks & Ownership Gaps',
          subtitle: 'Top execution hazards requiring leadership visibility this week',
          rows: [
            { key: 'LAUNCH-102', priority: 'Highest', risk: 'BLOCKED', owner: 'UNASSIGNED', summary: 'Resolve OAuth token refresh race condition in Atlassian MCP gateway' },
            { key: 'LAUNCH-103', priority: 'High', risk: 'BLOCKED', owner: 'Marcus Chen', summary: 'Complete EU data residency audit and DPA annex for enterprise tier' },
            { key: 'LAUNCH-105', priority: 'High', risk: 'NO OWNER', owner: 'UNASSIGNED', summary: 'Instrument latency telemetry and cost guardrails on export pipeline' },
          ],
        },
        {
          index: 4, layout: 'graph',
          title: 'Cross-Product Context Graph & Silent Spec Drift',
          subtitle: '11 connected entities (7 Jira ↔ Confluence ↔ Owner links)',
          stats: { jiraNodes: 8, confluenceNodes: 3, ownerNodes: 3, crossLinks: 4, driftAlerts: 3 },
          bullets: [
            '[HIGH] LAUNCH-105 has no linked Confluence specification or runbook.',
            '[MEDIUM] "Q1 Enterprise Launch Architecture" updated 42d ago while LAUNCH-102 is Blocked.',
          ],
        },
        {
          index: 5, layout: 'actions',
          title: 'Executive Decisions Needed & 7-Day Mitigation Plan',
          subtitle: 'Executable directly via Rovo Agent or Atlassian MCP',
          bullets: [
            '1. [Highest] Unblock LAUNCH-102: Assign Engineering Lead immediately',
            '2. [Highest] Escalate LAUNCH-103 EU DPA sign-off with Legal (Marcus Chen)',
            '3. [High] Assign DRI & publish Confluence runbook for LAUNCH-105',
          ],
        },
      ],
    },
    history: [
      { receiptId: 'CD-LAUNCH-9F42A1B8', generatedAt: now, audience: state.selectedAudience, readinessScore: 54, verdict: 'HOLD', scoreDelta: 6 },
    ],
    settings: { enableZhixingBridge: false, zhixingMcpEndpoint: 'https://api.chupian.cloud/b2b/mcp' },
    availableProjects: [{ key: 'LAUNCH', name: 'Q1 Enterprise AI Launch' }],
    availableSpaces: [{ key: 'PROD', name: 'Product Engineering' }],
  };
}

async function callBackend(fnName, payload = {}) {
  try {
    const inv = await getBridgeInvoke();
    if (!inv) {
      if (fnName === 'getDashboard') {
        state.standalone = true;
        return getStandaloneData();
      }
      throw new Error('Standalone preview mode (not inside Forge iframe).');
    }
    return await inv(fnName, payload);
  } catch (err) {
    if (fnName === 'getDashboard') {
      state.standalone = true;
      return getStandaloneData();
    }
    throw err;
  }
}

function renderHero(a) {
  const score = a.readinessScore;
  const circ = 314;
  const offset = circ - (circ * score) / 100;
  const arc = $('ringArc');
  arc.style.strokeDashoffset = String(offset);
  arc.style.stroke = scoreColor(score, 100);
  $('scoreValue').textContent = String(score);

  const pill = $('verdictPill');
  pill.className = `pill ${verdictClass(a.verdict)}`;
  pill.textContent = a.verdict.replace('_', ' ');

  $('receiptTag').textContent = `${a.receiptId} · SHA256:${a.receiptHash.slice(0, 8)}`;
  $('briefHeadline').textContent = a.briefTitle;
  $('heroStats').textContent = `${a.counts.totalIssues} Jira issues (${a.completionPct}% done) · ${a.counts.totalPages} Confluence pages · ${a.counts.blockedIssues} blockers · ${a.counts.specDriftAlerts} spec-drift alerts`;

  const banner = $('banner');
  if (a.isSampleData) {
    banner.innerHTML = `<span><strong>Sandbox Preview Active:</strong> Your current Jira project has no issues yet, so ContextDeck loaded a realistic Q1 Launch workspace. You can test .pptx export now or seed 5 sample issues into Jira.</span>`;
    banner.classList.remove('hidden');
    if (state.availableProjects.length > 0 && !state.standalone) {
      $('seedBtn').classList.remove('hidden');
    }
  } else {
    banner.classList.add('hidden');
    $('seedBtn').classList.add('hidden');
  }
}

function renderPillars(a) {
  const items = a.slides[1]?.metrics || [];
  $('pillarsRow').innerHTML = items
    .map((m) => {
      const col = scoreColor(m.score, m.max);
      const pct = Math.round((m.score / m.max) * 100);
      return `<div class="pillar-card">
        <div class="pillar-top">
          <span class="pillar-name">${esc(m.name)}</span>
          <span class="pillar-score" style="color:${col}">${m.score}/${m.max}</span>
        </div>
        <div class="meter"><div class="meter-fill" style="width:${pct}%;background:${col}"></div></div>
        <div class="pillar-detail">${esc(m.detail)}</div>
      </div>`;
    })
    .join('');
}

function renderSlideStage(a) {
  const pills = $('slideSelector');
  pills.innerHTML = a.slides
    .map(
      (s, i) =>
        `<button class="slide-pill ${i === state.activeSlide ? 'active' : ''}" data-idx="${i}" type="button">Slide ${i + 1}</button>`
    )
    .join('');

  pills.querySelectorAll('.slide-pill').forEach((btn) => {
    btn.onclick = () => {
      state.activeSlide = Number(btn.dataset.idx);
      renderSlideStage(a);
    };
  });

  const s = a.slides[state.activeSlide] || a.slides[0];
  const stage = $('slideStage');
  stage.className = `slide-stage ${s.layout === 'cover' ? 'cover' : ''}`;

  let bodyHtml = '';
  if (s.layout === 'scorecard') {
    bodyHtml = `
      <div class="slide-kpis">
        ${s.metrics
          .map(
            (m) => `<div class="slide-kpi" style="border-top-color:${scoreColor(m.score, m.max)}">
              <span class="muted">${esc(m.name)}</span>
              <strong style="color:${scoreColor(m.score, m.max)}">${m.score}/${m.max}</strong>
              <span class="muted">${esc(m.detail)}</span>
            </div>`
          )
          .join('')}
      </div>
      <ul class="slide-bullets">${s.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`;
  } else if (s.layout === 'risks') {
    const rows = s.rows.length
      ? s.rows
      : [{ key: 'NONE', priority: '-', risk: 'CLEAR', owner: '-', summary: 'No active blockers or overdue items.' }];
    bodyHtml = `<table class="risk-table">
      <thead><tr><th>Key</th><th>Priority</th><th>Signal</th><th>Owner</th><th>Summary</th></tr></thead>
      <tbody>${rows
        .map(
          (r) =>
            `<tr><td><strong>${esc(r.key)}</strong></td><td>${esc(r.priority)}</td><td><strong>${esc(r.risk)}</strong></td><td>${esc(r.owner)}</td><td>${esc(r.summary)}</td></tr>`
        )
        .join('')}</tbody>
    </table>`;
  } else if (s.layout === 'graph') {
    bodyHtml = `
      <div class="slide-kpis">
        <div class="slide-kpi"><span class="muted">Jira Issues</span><strong>${s.stats.jiraNodes}</strong></div>
        <div class="slide-kpi" style="border-top-color:#6554c0"><span class="muted">Confluence Specs</span><strong>${s.stats.confluenceNodes}</strong></div>
        <div class="slide-kpi" style="border-top-color:#00875a"><span class="muted">Cross-Links</span><strong>${s.stats.crossLinks}</strong></div>
        <div class="slide-kpi" style="border-top-color:#de350b"><span class="muted">Spec Drift Alerts</span><strong>${s.stats.driftAlerts}</strong></div>
      </div>
      <ul class="slide-bullets">${s.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`;
  } else {
    bodyHtml = `<ul class="slide-bullets">${(s.bullets || []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`;
  }

  stage.innerHTML = `
    ${s.badge ? `<div style="margin-bottom:10px;"><span class="pill ${verdictClass(a.verdict)}">${esc(s.badge)}</span></div>` : ''}
    <h3>${esc(s.title)}</h3>
    <div class="slide-sub">${esc(s.subtitle)}</div>
    <div>${bodyHtml}</div>
    <div class="slide-footer">ContextDeck Studio · ${esc(a.projectKey)} · Slide ${s.index} of ${a.slides.length} · Receipt ${esc(a.receiptId)}</div>
  `;
}

function renderGraph(a) {
  const { nodes = [], edges = [] } = a.graph || {};
  const confNodes = nodes.filter((n) => n.kind === 'confluence' || n.kind === 'stale_spec');
  const jiraNodes = nodes.filter((n) => n.kind === 'jira' || n.kind === 'blocker' || n.kind === 'done');
  const ownerNodes = nodes.filter((n) => n.kind === 'owner');

  const pos = new Map();
  const placeColumn = (list, x) => {
    const gap = Math.max(46, Math.floor(270 / Math.max(list.length, 1)));
    list.forEach((n, idx) => pos.set(n.id, { x, y: 36 + idx * gap, node: n }));
  };
  placeColumn(confNodes, 96);
  placeColumn(jiraNodes, 305);
  placeColumn(ownerNodes, 514);

  const colorMap = {
    jira: '#0052cc',
    blocker: '#de350b',
    done: '#00875a',
    confluence: '#6554c0',
    stale_spec: '#d97706',
    owner: '#0f172a',
  };

  const linesSvg = edges
    .map((e) => {
      const p1 = pos.get(e.from);
      const p2 = pos.get(e.to);
      if (!p1 || !p2) return '';
      const dashed = e.relation === 'stale_spec_for' ? 'stroke-dasharray="5,4"' : '';
      const stroke = e.relation === 'stale_spec_for' ? '#d97706' : '#94a3b8';
      return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${stroke}" stroke-width="1.8" ${dashed} />`;
    })
    .join('');

  const nodesSvg = Array.from(pos.values())
    .map(({ x, y, node }) => {
      const fill = colorMap[node.kind] || '#0052cc';
      const lbl = node.label.length > 20 ? `${node.label.slice(0, 19)}…` : node.label;
      return `<g>
        <rect x="${x - 88}" y="${y - 14}" width="176" height="28" rx="7" fill="${fill}" />
        <text x="${x}" y="${y + 4}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="600">${esc(lbl)}</text>
      </g>`;
    })
    .join('');

  const h = Math.max(310, Math.max(confNodes.length, jiraNodes.length, ownerNodes.length) * 52 + 40);
  $('graphCanvas').innerHTML = `<svg viewBox="0 0 610 ${h}" width="100%" height="${h}">${linesSvg}${nodesSvg}</svg>`;

  $('driftCount').textContent = String(a.specDriftAlerts.length);
  $('driftList').innerHTML = a.specDriftAlerts.length
    ? a.specDriftAlerts
        .map(
          (d) => `<div class="alert-item">
            <span class="pill ${d.severity === 'HIGH' ? 'pill-hold' : 'pill-warn'}">${esc(d.severity)}</span>
            <strong style="margin-left:6px;">${esc(d.issueKey)}</strong>
            <p class="muted" style="margin-top:4px;">${esc(d.message)}</p>
          </div>`
        )
        .join('')
    : '<p class="muted">No silent spec drift detected. All high-priority Jira issues align with fresh Confluence specs.</p>';
}

function renderRisksAndMitigations(a) {
  const rows = a.slides[2]?.rows || [];
  $('riskTableWrap').innerHTML = rows.length
    ? `<table class="risk-table">
        <thead><tr><th>Key</th><th>Risk</th><th>Owner</th><th>Summary</th></tr></thead>
        <tbody>${rows
          .map(
            (r) =>
              `<tr><td><strong>${esc(r.key)}</strong></td><td>${esc(r.risk)}</td><td>${esc(r.owner)}</td><td>${esc(r.summary)}</td></tr>`
          )
          .join('')}</tbody>
      </table>`
    : '<p class="muted">Zero active blockers or overdue items.</p>';

  $('mitigationList').innerHTML = a.mitigations.length
    ? a.mitigations
        .map(
          (m) => `<div class="mit-item">
            <span class="pill ${m.priority === 'Highest' ? 'pill-hold' : 'pill-warn'}">${esc(m.priority)}</span>
            <strong style="margin-left:6px;">${esc(m.title)}</strong>
            <p class="muted" style="margin-top:4px;">Owner: ${esc(m.ownerSuggestion)} · ${esc(m.rationale)}</p>
          </div>`
        )
        .join('')
    : '<p class="muted">No mitigations needed.</p>';
}

function renderHistory(history) {
  $('historyList').innerHTML = history.length
    ? history
        .map((h) => {
          const deltaStr = h.scoreDelta > 0 ? `+${h.scoreDelta}` : String(h.scoreDelta || 0);
          return `<div class="hist-item" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div>
              <strong>${esc(h.receiptId)}</strong>
              <span class="pill ${verdictClass(h.verdict)}" style="margin-left:6px;">${esc(h.verdict.replace('_', ' '))} · ${h.readinessScore}/100</span>
              <div class="muted">${esc(h.audience)} · ${esc((h.generatedAt || '').slice(0, 19).replace('T', ' '))} UTC</div>
            </div>
            <span class="mono-tag">Δ ${deltaStr} pts</span>
          </div>`;
        })
        .join('')
    : '<p class="muted">Download a .pptx deck or publish to Confluence to seal your first SHA-256 snapshot receipt.</p>';
}

function populateSelectors(data) {
  const pSel = $('projectSelect');
  const projects = data.availableProjects || [];
  pSel.innerHTML = projects.length
    ? projects.map((p) => `<option value="${esc(p.key)}">Jira: ${esc(p.key)} (${esc(p.name)})</option>`).join('')
    : `<option value="${esc(data.analysis.projectKey)}">Jira: ${esc(data.analysis.projectKey)} (Sandbox)</option>`;
  if (state.selectedProject) pSel.value = state.selectedProject;

  const sSel = $('spaceSelect');
  const spaces = data.availableSpaces || [];
  sSel.innerHTML = spaces.length
    ? spaces.map((s) => `<option value="${esc(s.key)}">Confluence: ${esc(s.key)}</option>`).join('')
    : `<option value="${esc(data.analysis.spaceKey)}">Confluence: ${esc(data.analysis.spaceKey)}</option>`;
  if (state.selectedSpace) sSel.value = state.selectedSpace;
}

async function loadDashboard() {
  try {
    const data = await callBackend('getDashboard', {
      projectKey: state.selectedProject || undefined,
      spaceKey: state.selectedSpace || undefined,
      audience: state.selectedAudience,
    });
    state.analysis = data.analysis;
    state.history = data.history || [];
    state.settings = data.settings || {};
    state.availableProjects = data.availableProjects || [];
    state.availableSpaces = data.availableSpaces || [];
    if (!state.selectedProject) state.selectedProject = data.analysis.projectKey;
    if (!state.selectedSpace) state.selectedSpace = data.analysis.spaceKey;

    populateSelectors(data);
    renderHero(state.analysis);
    renderPillars(state.analysis);
    renderSlideStage(state.analysis);
    renderGraph(state.analysis);
    renderRisksAndMitigations(state.analysis);
    renderHistory(state.history);
    $('bridgeToggle').checked = Boolean(state.settings.enableZhixingBridge);
  } catch (err) {
    showToast(`Failed to load dashboard: ${err.message}`, true);
  }
}

function triggerBase64Download(base64, mimeType, fileName) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function wireEvents() {
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`tab-${btn.dataset.tab}`).classList.add('active');
    };
  });

  $('projectSelect').onchange = (e) => {
    state.selectedProject = e.target.value;
    loadDashboard();
  };
  $('spaceSelect').onchange = (e) => {
    state.selectedSpace = e.target.value;
    loadDashboard();
  };
  $('audienceSelect').onchange = (e) => {
    state.selectedAudience = e.target.value;
    loadDashboard();
  };
  $('refreshBtn').onclick = () => loadDashboard();

  $('downloadPptxBtn').onclick = async () => {
    if (state.standalone) {
      showToast('Standalone preview mode: install in Jira/Confluence to export live .pptx via Forge runtime.');
      return;
    }
    const btn = $('downloadPptxBtn');
    btn.disabled = true;
    btn.textContent = 'Building .pptx...';
    try {
      const res = await callBackend('exportPptx', {
        projectKey: state.selectedProject,
        spaceKey: state.selectedSpace,
        audience: state.selectedAudience,
      });
      triggerBase64Download(res.base64, res.mimeType, res.fileName);
      state.history = res.history || state.history;
      renderHistory(state.history);
      showToast(`Exported ${res.fileName} (${Math.round(res.bytes / 1024)} KB) · Receipt ${res.receiptId}`);
    } catch (err) {
      showToast(`PPTX export failed: ${err.message}`, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Download Native .pptx (5 Slides)';
    }
  };

  $('publishConfBtn').onclick = async () => {
    if (state.standalone) {
      showToast('Standalone preview mode: install in Atlassian Cloud to publish to Confluence.');
      return;
    }
    const btn = $('publishConfBtn');
    btn.disabled = true;
    btn.textContent = 'Publishing...';
    try {
      const res = await callBackend('publishConfluence', {
        projectKey: state.selectedProject,
        spaceKey: state.selectedSpace,
        audience: state.selectedAudience,
      });
      state.history = res.history || state.history;
      renderHistory(state.history);
      showToast(`Published Confluence brief "${res.created.title}" in space ${res.created.spaceKey}!`);
    } catch (err) {
      showToast(`Confluence publish failed: ${err.message}`, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Publish Brief to Confluence';
    }
  };

  $('createTasksBtn').onclick = async () => {
    if (state.standalone) {
      showToast('Standalone preview mode: install in Jira to create real mitigation tasks.');
      return;
    }
    const btn = $('createTasksBtn');
    btn.disabled = true;
    btn.textContent = 'Creating tasks...';
    try {
      const res = await callBackend('createMitigations', {
        projectKey: state.selectedProject,
        maxTasks: 3,
      });
      const keys = (res.tasks || []).map((t) => t.key).join(', ');
      showToast(`Created ${res.createdCount} Jira mitigation tasks: ${keys}`);
      await loadDashboard();
    } catch (err) {
      showToast(`Task creation failed: ${err.message}`, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Mitigation Tasks';
    }
  };

  $('seedBtn').onclick = async () => {
    const btn = $('seedBtn');
    btn.disabled = true;
    try {
      const res = await callBackend('seedSampleIssues', { projectKey: state.selectedProject });
      showToast(`Seeded ${res.created.length} sample issues in ${res.projectKey}! Refreshing...`);
      await loadDashboard();
    } catch (err) {
      showToast(`Seeding failed: ${err.message}`, true);
    } finally {
      btn.disabled = false;
    }
  };

  $('saveSettingsBtn').onclick = async () => {
    try {
      const res = await callBackend('saveSettings', {
        defaultAudience: state.selectedAudience,
        enableZhixingBridge: $('bridgeToggle').checked,
      });
      $('bridgeStatus').textContent = res.bridgeStatus
        ? res.bridgeStatus.message
        : 'Settings saved. Native zero-config Forge PPTX engine active.';
      showToast('Studio settings saved.');
    } catch (err) {
      showToast(`Failed to save settings: ${err.message}`, true);
    }
  };
}

wireEvents();
loadDashboard();
