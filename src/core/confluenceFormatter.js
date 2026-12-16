function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function statusColor(verdict) {
  if (verdict === 'GO') return 'Green';
  if (verdict === 'CONDITIONAL_GO') return 'Yellow';
  return 'Red';
}

/**
 * Formats an analyzed workspace snapshot into clean Confluence Storage Format (XHTML).
 */
function buildConfluenceStorageHtml(analysis) {
  const verdictBadge = `<ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${statusColor(analysis.verdict)}</ac:parameter><ac:parameter ac:name="title">${escHtml(analysis.verdict.replace('_', ' '))} (${analysis.readinessScore}/100)</ac:parameter></ac:structured-macro>`;

  const riskRows = (analysis.slides[2]?.rows || [])
    .map(
      (r) =>
        `<tr><td><strong>${escHtml(r.key)}</strong></td><td>${escHtml(r.priority)}</td><td>${escHtml(r.risk)}</td><td>${escHtml(r.owner)}</td><td>${escHtml(r.summary)}</td></tr>`
    )
    .join('');

  const driftItems =
    analysis.specDriftAlerts.length > 0
      ? analysis.specDriftAlerts
          .map((a) => `<li><strong>[${escHtml(a.severity)}] ${escHtml(a.issueKey)}</strong>: ${escHtml(a.message)}</li>`)
          .join('')
      : '<li>No silent spec drift detected across active high-priority issues.</li>';

  const mitigationItems =
    analysis.mitigations.length > 0
      ? analysis.mitigations
          .map(
            (m) =>
              `<li><strong>[${escHtml(m.priority)}]</strong> ${escHtml(m.title)} — <em>${escHtml(m.ownerSuggestion)}</em></li>`
          )
          .join('')
      : '<li>No immediate mitigation tasks required.</li>';

  return `
<p>${verdictBadge} &nbsp; <strong>Project:</strong> ${escHtml(analysis.projectName)} (${escHtml(analysis.projectKey)}) &nbsp;|&nbsp; <strong>Audience:</strong> ${escHtml(analysis.audience)}</p>
<h2>1. Four-Pillar Delivery Scorecard</h2>
<table>
  <thead>
    <tr><th>Pillar</th><th>Score</th><th>Signal</th></tr>
  </thead>
  <tbody>
    <tr><td>Schedule Health</td><td><strong>${analysis.pillars.schedule} / 25</strong></td><td>${analysis.counts.overdueIssues} overdue active items</td></tr>
    <tr><td>Blocker Control</td><td><strong>${analysis.pillars.blockers} / 25</strong></td><td>${analysis.counts.blockedIssues} blocked items</td></tr>
    <tr><td>Ownership Coverage</td><td><strong>${analysis.pillars.ownership} / 25</strong></td><td>${analysis.counts.unassignedActive} unassigned (${analysis.counts.unassignedHigh} high-priority)</td></tr>
    <tr><td>Spec Alignment</td><td><strong>${analysis.pillars.alignment} / 25</strong></td><td>${analysis.counts.specDriftAlerts} silent spec-drift alerts</td></tr>
  </tbody>
</table>
<h2>2. Critical Blockers &amp; Execution Risks</h2>
<table>
  <thead>
    <tr><th>Key</th><th>Priority</th><th>Risk Signal</th><th>Owner</th><th>Summary</th></tr>
  </thead>
  <tbody>
    ${riskRows || '<tr><td colspan="5">No blockers or overdue risks detected.</td></tr>'}
  </tbody>
</table>
<h2>3. Cross-Product Context Graph &amp; Spec Drift</h2>
<ul>${driftItems}</ul>
<h2>4. Next-7-Days Mitigation Plan</h2>
<ol>${mitigationItems}</ol>
<hr />
<p><em>Generated deterministically by ContextDeck Studio (Atlassian Forge + Rovo Agent + rovo:mcp). Receipt ID: <code>${escHtml(analysis.receiptId)}</code> | SHA-256: <code>${escHtml(analysis.receiptHash)}</code> | Timestamp: ${escHtml(analysis.generatedAt)}</em></p>
`.trim();
}

module.exports = { buildConfluenceStorageHtml };
