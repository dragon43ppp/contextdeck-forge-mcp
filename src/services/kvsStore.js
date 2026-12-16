const { kvs } = require('@forge/kvs');

const HISTORY_KEY_PREFIX = 'brief_history:';
const SETTINGS_KEY = 'studio_settings';

async function getBriefHistory(projectKey) {
  try {
    const key = `${HISTORY_KEY_PREFIX}${projectKey || 'WORKSPACE'}`;
    const list = await kvs.get(key);
    return Array.isArray(list) ? list : [];
  } catch (_) {
    return [];
  }
}

async function saveBriefSnapshot(analysis) {
  const projectKey = analysis.projectKey || 'WORKSPACE';
  const key = `${HISTORY_KEY_PREFIX}${projectKey}`;
  const existing = await getBriefHistory(projectKey);
  const previous = existing[0] || null;
  const scoreDelta = previous ? analysis.readinessScore - previous.readinessScore : 0;

  const entry = {
    receiptId: analysis.receiptId,
    receiptHash: analysis.receiptHash,
    generatedAt: analysis.generatedAt,
    projectKey,
    audience: analysis.audience,
    briefTitle: analysis.briefTitle,
    readinessScore: analysis.readinessScore,
    verdict: analysis.verdict,
    scoreDelta,
    counts: analysis.counts,
  };

  const next = [entry, ...existing.filter((e) => e.receiptId !== entry.receiptId)].slice(0, 12);
  try {
    await kvs.set(key, next);
  } catch (_) {
    // Non-fatal in unit tests or read-only contexts
  }

  return { entry, scoreDelta, history: next };
}

async function getStudioSettings() {
  try {
    const data = await kvs.get(SETTINGS_KEY);
    return {
      defaultAudience: 'Executive QBR & Steering Committee',
      zhixingMcpEndpoint: 'https://api.chupian.cloud/b2b/mcp',
      enableZhixingBridge: false,
      ...(data || {}),
    };
  } catch (_) {
    return {
      defaultAudience: 'Executive QBR & Steering Committee',
      zhixingMcpEndpoint: 'https://api.chupian.cloud/b2b/mcp',
      enableZhixingBridge: false,
    };
  }
}

async function saveStudioSettings(patch) {
  const current = await getStudioSettings();
  const next = {
    defaultAudience: String(patch.defaultAudience || current.defaultAudience).slice(0, 80),
    zhixingMcpEndpoint: String(patch.zhixingMcpEndpoint || current.zhixingMcpEndpoint).slice(0, 160),
    enableZhixingBridge: Boolean(patch.enableZhixingBridge),
  };
  await kvs.set(SETTINGS_KEY, next);
  return next;
}

module.exports = {
  getBriefHistory,
  saveBriefSnapshot,
  getStudioSettings,
  saveStudioSettings,
};
