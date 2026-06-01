import axios from 'axios';
import tls from 'tls';
import { URL } from 'url';
import natural from 'natural';

const PHISHING_KEYWORDS = [
  'login', 'verify', 'account', 'secure', 'update', 'banking', 'password',
  'confirm', 'wallet', 'crypto', 'paypal', 'signin', 'credential', 'suspend',
  'urgent', 'click here', 'free gift', 'winner', 'refund', 'invoice',
];

const SUSPICIOUS_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.buzz', '.click'];
const TRUSTED_TLDS = ['.gov', '.edu', '.mil'];

const classifier = new natural.BayesClassifier();
[
  { text: 'login verify account secure banking password urgent click', label: 'fraudulent' },
  { text: 'paypal signin wallet crypto refund invoice suspend', label: 'fraudulent' },
  { text: 'free gift winner prize claim now limited offer', label: 'fraudulent' },
  { text: 'documentation tutorial blog article news research', label: 'safe' },
  { text: 'company about contact careers team products services', label: 'safe' },
  { text: 'github npm stackoverflow developer open source', label: 'safe' },
  { text: 'update verify login account', label: 'suspicious' },
  { text: 'secure portal access confirm identity', label: 'suspicious' },
].forEach(({ text, label }) => classifier.addDocument(text, label));
classifier.train();

function clamp(n, min = 0, max = 100) {
  return Math.max(min, Math.min(max, n));
}

function parseUrl(rawUrl) {
  let normalized = rawUrl.trim();
  if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;
  const parsed = new URL(normalized);
  return { normalized, parsed, domain: parsed.hostname };
}

function analyzePatterns(parsed, rawUrl) {
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname + parsed.search;
  let score = 0;
  const flags = [];

  if (/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(host)) {
    score += 25;
    flags.push('IP address used instead of domain');
  }
  if ((host.match(/-/g) || []).length >= 3) {
    score += 15;
    flags.push('Excessive hyphens in domain');
  }
  if (host.length > 50) {
    score += 10;
    flags.push('Unusually long domain name');
  }
  if (parsed.hostname.split('.').length > 4) {
    score += 15;
    flags.push('Deep subdomain nesting');
  }
  if (/@/.test(rawUrl)) {
    score += 30;
    flags.push('@ symbol in URL (credential hiding)');
  }
  if (path.length > 100) {
    score += 10;
    flags.push('Very long URL path');
  }
  const punycode = /xn--/i.test(host);
  if (punycode) {
    score += 20;
    flags.push('Internationalized domain (possible homograph attack)');
  }
  const typosquat = /(paypa1|g00gle|micr0soft|amaz0n|faceb00k|app1e)/i.test(host);
  if (typosquat) {
    score += 35;
    flags.push('Possible typosquatting of known brand');
  }
  SUSPICIOUS_TLDS.forEach((tld) => {
    if (host.endsWith(tld)) {
      score += 15;
      flags.push(`Suspicious TLD: ${tld}`);
    }
  });
  TRUSTED_TLDS.forEach((tld) => {
    if (host.endsWith(tld)) score -= 10;
  });

  return { score: clamp(score), flags };
}

function analyzeKeywords(url, html = '') {
  const text = `${url} ${html}`.toLowerCase();
  const found = PHISHING_KEYWORDS.filter((kw) => text.includes(kw));
  const score = clamp(found.length * 8);
  return { score, found, flags: found.length ? [`Phishing keywords: ${found.slice(0, 5).join(', ')}`] : [] };
}

function analyzeMl(url, html = '') {
  const text = `${url} ${html}`.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const classification = classifier.classify(text);
  const scores = classifier.getClassifications(text);
  const fraudProb = scores.find((s) => s.label === 'fraudulent')?.value || 0;
  const suspProb = scores.find((s) => s.label === 'suspicious')?.value || 0;
  const mlScore = clamp((fraudProb * 100) + (suspProb * 50));
  return { score: mlScore, classification, flags: [`ML classification: ${classification}`] };
}

async function checkSsl(domain) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: domain, port: 443, servername: domain, rejectUnauthorized: false, timeout: 5000 },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        let score = 0;
        const flags = [];
        if (!cert || !Object.keys(cert).length) {
          score = 40;
          flags.push('No valid SSL certificate');
        } else {
          const validTo = new Date(cert.valid_to);
          if (validTo < new Date()) {
            score += 30;
            flags.push('SSL certificate expired');
          }
          const daysLeft = (validTo - Date.now()) / (1000 * 60 * 60 * 24);
          if (daysLeft < 30) {
            score += 10;
            flags.push('SSL certificate expires soon');
          }
          if (cert.issuer?.O?.toLowerCase().includes('let\'s encrypt') === false && !cert.subject?.CN?.includes(domain)) {
            score += 5;
          }
        }
        resolve({ score: clamp(score), valid: score < 20, flags });
      }
    );
    socket.on('error', () => resolve({ score: 35, valid: false, flags: ['SSL/TLS connection failed'] }));
    socket.setTimeout(5000, () => {
      socket.destroy();
      resolve({ score: 25, valid: false, flags: ['SSL check timed out'] });
    });
  });
}

async function checkGoogleSafeBrowsing(url) {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  if (!apiKey) return { score: 0, flagged: false, flags: ['Google Safe Browsing: API key not configured'] };

  try {
    const { data } = await axios.post(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`,
      {
        client: { clientId: 'linkguard', clientVersion: '1.0.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url }],
        },
      },
      { timeout: 8000 }
    );
    if (data.matches?.length) {
      return {
        score: 100,
        flagged: true,
        flags: data.matches.map((m) => `Blacklisted: ${m.threatType}`),
      };
    }
    return { score: 0, flagged: false, flags: ['Not found in Google Safe Browsing'] };
  } catch {
    return { score: 0, flagged: false, flags: ['Safe Browsing API unavailable'] };
  }
}

async function fetchUrlContent(url) {
  try {
    const { data, headers, status } = await axios.get(url, {
      timeout: 8000,
      maxRedirects: 5,
      validateStatus: () => true,
      headers: { 'User-Agent': 'LinkGuard-Scanner/1.0' },
      responseType: 'text',
      maxContentLength: 500000,
    });
    const html = typeof data === 'string' ? data.slice(0, 50000) : '';
    return { html, status, reachable: status < 500, headers };
  } catch (err) {
    return { html: '', status: 0, reachable: false, error: err.message };
  }
}

function domainReputation(domain) {
  let score = 0;
  const flags = [];
  const freeHosts = ['000webhost', 'blogspot', 'weebly', 'wixsite', 'github.io', 'netlify.app', 'vercel.app'];
  if (freeHosts.some((h) => domain.includes(h))) {
    score += 15;
    flags.push('Hosted on free/shared platform');
  }
  if (/^\d/.test(domain) || domain.includes('secure-') || domain.includes('account-')) {
    score += 10;
    flags.push('Suspicious domain naming pattern');
  }
  return { score: clamp(score), flags };
}

function determineStatus(combinedScore, blacklistFlagged) {
  // Trust score >= 50% (fraud <= 50%) = safe
  if (blacklistFlagged || combinedScore >= 75) return 'fraudulent';
  if (combinedScore > 50) return 'suspicious';
  return 'safe';
}

export async function analyzeUrl(rawUrl) {
  const start = Date.now();
  const { normalized, parsed, domain } = parseUrl(rawUrl);

  const [pattern, reputation, ssl, safeBrowsing, fetchResult] = await Promise.all([
    Promise.resolve(analyzePatterns(parsed, rawUrl)),
    Promise.resolve(domainReputation(domain)),
    checkSsl(domain),
    checkGoogleSafeBrowsing(normalized),
    fetchUrlContent(normalized),
  ]);

  const keywords = analyzeKeywords(normalized, fetchResult.html);
  const ml = analyzeMl(normalized, fetchResult.html);

  const heuristicScore = clamp(
    (pattern.score * 0.3) + (keywords.score * 0.25) + (reputation.score * 0.2) + (!fetchResult.reachable ? 15 : 0)
  );

  const combinedScore = clamp(
    safeBrowsing.flagged
      ? 95
      : (heuristicScore * 0.25) +
        (ml.score * 0.2) +
        (reputation.score * 0.15) +
        (ssl.score * 0.15) +
        (keywords.score * 0.1) +
        (pattern.score * 0.1) +
        (safeBrowsing.score * 0.05)
  );

  const status = determineStatus(combinedScore, safeBrowsing.flagged);
  const allFlags = [
    ...pattern.flags,
    ...keywords.flags,
    ...reputation.flags,
    ...ssl.flags,
    ...safeBrowsing.flags,
    ...ml.flags,
  ];

  if (!fetchResult.reachable) allFlags.push('URL unreachable or blocked');

  const report = {
    url: normalized,
    domain,
    status,
    fraudScore: Math.round(combinedScore * 100) / 100,
    scores: {
      heuristic: heuristicScore,
      ml: ml.score,
      reputation: reputation.score,
      ssl: ssl.score,
      keywords: keywords.score,
      pattern: pattern.score,
      blacklist: safeBrowsing.score,
      combined: combinedScore,
    },
    checks: {
      ssl: { valid: ssl.valid, score: ssl.score },
      safeBrowsing: { flagged: safeBrowsing.flagged },
      reachable: fetchResult.reachable,
      httpStatus: fetchResult.status,
      mlClassification: ml.classification,
    },
    flags: [...new Set(allFlags)],
    keywordsFound: keywords.found,
    scannedAt: new Date().toISOString(),
  };

  return {
    normalized,
    domain,
    status,
    fraudScore: report.fraudScore,
    report,
    durationMs: Date.now() - start,
    scoreBreakdown: report.scores,
  };
}
