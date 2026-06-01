import { formatTrustPercent, fraudToTrust, getScoreQuality } from '../utils/formatScore';

export default function ScoreRing({ score, size = 140, label = 'Trust Score' }) {
  const fraudScore = Math.min(100, Math.max(0, Number(score) || 0));
  const trust = fraudToTrust(fraudScore);
  const quality = getScoreQuality(fraudScore);
  const radius = (size - 14) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (trust / 100) * circumference;
  const color = quality.level === 'good' ? 'var(--success)' : quality.level === 'fair' ? 'var(--warning)' : 'var(--danger)';

  return (
    <div className={`score-ring-wrap score-ring-${quality.level}`}>
      <svg width={size} height={size} className="score-ring" aria-label={`${label} ${formatTrustPercent(fraudScore)}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--border)" strokeWidth="9" opacity="0.5" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="score-ring-progress"
        />
        <text x="50%" y="44%" dominantBaseline="middle" textAnchor="middle" className="score-text">
          {formatTrustPercent(fraudScore)}
        </text>
        <text x="50%" y="58%" dominantBaseline="middle" textAnchor="middle" className="score-label">
          {label}
        </text>
        <text x="50%" y="70%" dominantBaseline="middle" textAnchor="middle" className={`score-quality score-quality-${quality.level}`}>
          {quality.label}
        </text>
      </svg>
    </div>
  );
}
