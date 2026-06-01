/** Minimum trust % for a "good" score (50% or higher) */
export const GOOD_TRUST_THRESHOLD = 50;

/** Clamp 0–100 */
function clamp(n) {
  return Math.min(100, Math.max(0, n));
}

/** Format a 0–100 value as a percentage string */
export function formatPercent(score) {
  const n = Number(score);
  if (Number.isNaN(n)) return '0%';
  return `${Math.round(clamp(n))}%`;
}

/** Trust/safety score: inverse of fraud risk (higher = safer). Good = above 50% */
export function fraudToTrust(fraudScore) {
  return clamp(100 - (Number(fraudScore) || 0));
}

export function formatTrustPercent(fraudScore) {
  return formatPercent(fraudToTrust(fraudScore));
}

/** Good trust score is above 50% (fraud risk below 50%) */
export function isGoodScore(fraudScore) {
  return fraudToTrust(fraudScore) > GOOD_TRUST_THRESHOLD;
}

export function getScoreQuality(fraudScore) {
  const trust = fraudToTrust(fraudScore);
  if (trust > GOOD_TRUST_THRESHOLD) return { level: 'good', label: 'Good', trust };
  if (trust > 25) return { level: 'fair', label: 'Fair', trust };
  return { level: 'poor', label: 'Poor', trust };
}
