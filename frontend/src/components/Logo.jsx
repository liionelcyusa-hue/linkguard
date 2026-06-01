import { Link } from 'react-router-dom';

export default function Logo({ to = '/', className = '', showText = true, size = 'md' }) {
  const heights = { sm: 32, md: 40, nav: 56, lg: 52, xl: 64 };
  const h = heights[size] || heights.md;

  const content = (
    <>
      <img
        src="/linkguard-logo.png"
        alt="LinkGuard"
        className="logo-img"
        style={{ height: h }}
      />
      {showText && <span className="logo-text">LinkGuard</span>}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`logo ${className}`}>
        {content}
      </Link>
    );
  }

  return <span className={`logo ${className}`}>{content}</span>;
}
