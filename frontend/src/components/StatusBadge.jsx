export default function StatusBadge({ status }) {
  const labels = { safe: 'Safe', suspicious: 'Suspicious', fraudulent: 'Fraudulent' };
  return <span className={`badge badge-${status}`}>{labels[status] || status}</span>;
}
