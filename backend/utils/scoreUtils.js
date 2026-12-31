const SECURITY_CATEGORIES = new Set(["security", "secret", "dependency"]);

const SECURITY_PENALTIES = {
  critical: 25,
  high: 15,
  medium: 8,
  low: 3,
  info: 0,
};

const QUALITY_PENALTIES = {
  critical: 20,
  high: 12,
  medium: 6,
  low: 2,
  info: 0,
};

function clampScore(score) {
  return Math.max(0, Math.min(100, Number(score.toFixed(2))));
}

export function calculateAnalysisScores(findings = []) {
  let securityScore = 100;
  let qualityScore = 100;

  const counts = {
    total: findings.length,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  for (const finding of findings) {
    const sev = String(finding.severity || "info").toLowerCase();
    if (sev in counts) {
      counts[sev] += 1;
    }

    if (SECURITY_CATEGORIES.has(finding.category)) {
      securityScore -= SECURITY_PENALTIES[sev] ?? 0;
    } else {
      qualityScore -= QUALITY_PENALTIES[sev] ?? 0;
    }
  }

  return {
    securityScore: clampScore(securityScore),
    qualityScore: clampScore(qualityScore),
    counts,
  };
}
