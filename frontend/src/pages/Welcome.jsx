import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Logo from '../components/Logo';

const FEATURES = [
  { icon: '🔍', title: 'Deep URL Analysis', desc: 'Pattern recognition, keyword scanning, and domain reputation checks.' },
  { icon: '🔒', title: 'SSL Verification', desc: 'Certificate validity, expiry, and TLS connection security.' },
  { icon: '🤖', title: 'ML Classification', desc: 'Bayesian model trained on phishing and safe URL patterns.' },
  { icon: '🌐', title: 'Blacklist APIs', desc: 'Google Safe Browsing integration for known threats.' },
];

export default function Welcome() {
  return (
    <section className="welcome-page">
      <span className="bg-orb bg-orb-1" aria-hidden />
      <span className="bg-orb bg-orb-2" aria-hidden />

      <nav className="welcome-nav">
        <Logo to="/" size="nav" className="nav-logo" />
        <span className="nav-links">
          <Link to="/login" className="btn btn-ghost">Log in</Link>
          <Link to="/register" className="btn btn-primary">Get started</Link>
        </span>
      </nav>

      <main className="welcome-hero">
        <motion.section
          className="hero-content"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <span className="hero-badge">✦ AI-Powered URL Protection</span>
          <h1>
            Spot <span className="gradient-text">fraudulent</span> links before they trick you
          </h1>
          <p>
            Paste any URL for instant analysis — SSL, phishing signals, blacklists, and ML-powered
            fraud probability scoring in seconds. A trust score <strong>above 50%</strong> is considered good.
          </p>
          <span className="hero-actions">
            <Link to="/register" className="btn btn-primary btn-lg">Start scanning free</Link>
            <Link to="/login" className="btn btn-glass btn-lg">Sign in</Link>
          </span>
          <span className="hero-stats">
            <span><strong>50+</strong><small>Threat signals</small></span>
            <span><strong>&lt;3s</strong><small>Avg scan time</small></span>
            <span><strong>99%</strong><small>Uptime</small></span>
          </span>
        </motion.section>

        <motion.section
          className="hero-visual"
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, delay: 0.25 }}
        >
          <article className="demo-card">
            <header className="demo-header">
              <span className="dot red" /><span className="dot yellow" /><span className="dot green" />
              <span className="demo-url">secure-bank-verify.xyz/login</span>
            </header>
            <span className="demo-result fraudulent">
              <span className="demo-status">⚠ FRAUDULENT</span>
              <span className="demo-score">13% trust</span>
            </span>
            <ul className="demo-flags">
              <li>Phishing keywords detected</li>
              <li>Suspicious TLD (.xyz)</li>
              <li>SSL certificate issues</li>
            </ul>
          </article>
          <motion.span
            className="floating-card safe-card"
            animate={{ y: [0, -14, 0] }}
            transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
          >
            ✓ google.com — <strong>88%</strong> trust
          </motion.span>
        </motion.section>
      </main>

      <section className="features">
        {FEATURES.map((f, i) => (
          <motion.article
            key={f.title}
            className="feature-card"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            whileHover={{ y: -6 }}
          >
            <span className="feature-icon">{f.icon}</span>
            <h3>{f.title}</h3>
            <p>{f.desc}</p>
          </motion.article>
        ))}
      </section>

      <footer className="welcome-footer">
        <p>© 2026 LinkGuard · Protecting users from malicious links</p>
      </footer>
    </section>
  );
}
