const express = require('express');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  transports: ['websocket', 'polling'],
  perMessageDeflate: false,
  httpCompression: false,
  maxHttpBufferSize: 1e4,
  pingInterval: 20000,
  pingTimeout: 75000
});

const LISTEN_TARGET = process.env.SOCKET || process.env.PORT || process.env.SERVER_PORT || 3001;
const SITE_URL = (process.env.SITE_URL || 'https://twostrangersbd.website').replace(/\/+$/, '');
const DEFAULT_ADMIN_PIN = (process.env.ADMIN_PIN || '78787878').trim();
let currentAdminPin = DEFAULT_ADMIN_PIN;

// Organic public online counter (9,100 to 25,000, moves ±50..500 every 20 seconds)
const DISPLAY_MIN = 9100;
const DISPLAY_MAX = 25000;
const DISPLAY_MAX_STEP = 500;
let displayBaseOnline = 10000 + Math.floor(Math.random() * 1800);
let displayTrend = 1;

function getDisplayedOnlineCount() {
  const realCount = io.engine.clientsCount;
  return Math.max(DISPLAY_MIN, Math.min(DISPLAY_MAX, displayBaseOnline + realCount));
}

setInterval(() => {
  if (displayBaseOnline >= DISPLAY_MAX - 800) {
    displayTrend = -1;
  } else if (displayBaseOnline <= DISPLAY_MIN + 800) {
    displayTrend = 1;
  } else if (Math.random() < 0.35) {
    displayTrend *= -1;
  }

  const step = 50 + Math.floor(Math.random() * (DISPLAY_MAX_STEP - 50 + 1));
  const direction = Math.random() < 0.72 ? displayTrend : -displayTrend;
  displayBaseOnline = Math.max(
    DISPLAY_MIN,
    Math.min(DISPLAY_MAX, displayBaseOnline + direction * step)
  );
  broadcastStats(true);
}, 20 * 1000);

// Optional Ad Networks config via hosting Environment variables (AdSense or Adsterra)
const RAW_ADSENSE_ID = (process.env.ADSENSE_PUB_ID || '').trim();
const ADSENSE_CLIENT_ID = RAW_ADSENSE_ID
  ? RAW_ADSENSE_ID.startsWith('ca-')
    ? RAW_ADSENSE_ID
    : `ca-${RAW_ADSENSE_ID}`
  : '';
const ADSENSE_PUB_NUM = ADSENSE_CLIENT_ID ? ADSENSE_CLIENT_ID.replace(/^ca-/, '') : '';
const ADSENSE_SLOT_ID = (process.env.ADSENSE_SLOT_ID || '').trim();
const ADSTERRA_BANNER_HTML = (process.env.ADSTERRA_BANNER_HTML || '').trim();

const rawIndexHtml = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
const adsenseHeadSnippet = ADSENSE_CLIENT_ID
  ? `<meta name="google-adsense-account" content="${ADSENSE_CLIENT_ID}" />\n  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}" crossorigin="anonymous"></script>`
  : '';

let adSlot1Snippet = '';
if (ADSTERRA_BANNER_HTML) {
  adSlot1Snippet = `<div class="ad-container" aria-label="Sponsored">\n        <span class="ad-label">Sponsored</span>\n        ${ADSTERRA_BANNER_HTML}\n      </div>`;
} else if (ADSENSE_CLIENT_ID && ADSENSE_SLOT_ID) {
  adSlot1Snippet = `<div class="ad-container" aria-label="Advertisement">\n        <span class="ad-label">Advertisement</span>\n        <ins class="adsbygoogle" style="display:block" data-ad-client="${ADSENSE_CLIENT_ID}" data-ad-slot="${ADSENSE_SLOT_ID}" data-ad-format="auto" data-full-width-responsive="true"></ins>\n        <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>\n      </div>`;
}

const renderedIndexHtml = rawIndexHtml
  .replace('<!-- ADSENSE_HEAD -->', adsenseHeadSnippet)
  .replace('<!-- AD_SLOT_1 -->', adSlot1Snippet);

app.set('trust proxy', 1);

// VPN-Proof Hard Ban (IP + Persistent Device Cookie ts_dev_id, saved to disk)
const HARD_BANS_FILE = path.join(__dirname, 'hard-bans.json');
const hardBannedKeys = new Map(); // key ("ip:..." or "dev:...") -> untilTs
try {
  if (fs.existsSync(HARD_BANS_FILE)) {
    const saved = JSON.parse(fs.readFileSync(HARD_BANS_FILE, 'utf8'));
    if (saved && typeof saved === 'object') {
      const now = Date.now();
      for (const [k, until] of Object.entries(saved)) {
        if (Number(until) > now) hardBannedKeys.set(k, Number(until));
      }
    }
  }
} catch {}
function saveHardBansToDisk() {
  const now = Date.now();
  const obj = {};
  for (const [k, until] of hardBannedKeys.entries()) {
    if (until > now) obj[k] = until;
    else hardBannedKeys.delete(k);
  }
  try { fs.writeFile(HARD_BANS_FILE, JSON.stringify(obj), 'utf8', () => {}); } catch {}
}
function parseCookiesSimple(hdr) {
  const out = {};
  const raw = String(hdr || '');
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}
function getReqIpHard(req) {
  const cf = req.headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf.trim()) return cf.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
}
function getDeviceIdFromCookieHeader(cookieHeader) {
  const c = parseCookiesSimple(cookieHeader).ts_dev_id || '';
  return /^[a-zA-Z0-9_-]{8,48}$/.test(c) ? c : '';
}
function isHardBanned(ip, devId) {
  const now = Date.now();
  if (ip) {
    const u = hardBannedKeys.get('ip:' + ip) || 0;
    if (u > now) return u - now;
  }
  if (devId) {
    const u = hardBannedKeys.get('dev:' + devId) || 0;
    if (u > now) return u - now;
  }
  return 0;
}
function applyHardBan(ip, devId, durationMs) {
  const until = Date.now() + durationMs;
  if (ip && ip !== 'unknown') hardBannedKeys.set('ip:' + ip, until);
  if (devId) hardBannedKeys.set('dev:' + devId, until);
  saveHardBansToDisk();
}
function removeHardBan(ip) {
  if (ip) hardBannedKeys.delete('ip:' + ip);
  saveHardBansToDisk();
}

app.use((req, res, next) => {
  if (req.path.startsWith('/admin') || req.path.startsWith('/api/admin')) return next();
  const ip = getReqIpHard(req);
  let devId = getDeviceIdFromCookieHeader(req.headers && req.headers.cookie);
  if (!devId) {
    devId = 'd' + require('crypto').randomBytes(8).toString('hex');
    res.setHeader('Set-Cookie', 'ts_dev_id=' + devId + '; Path=/; Max-Age=31536000; SameSite=Lax');
  }
  if (isHardBanned(ip, devId) > 0) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.path.startsWith('/api/')) {
      return res.status(403).json({ error: 'আপনার ডিভাইস/আইপি ২৪ ঘণ্টার জন্য ব্যান করা হয়েছে।' });
    }
    return res.status(403).type('text/html; charset=utf-8').send(
      '<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Access Restricted</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#f8fafc;font-family:system-ui,sans-serif;padding:24px;text-align:center}.box{max-width:420px;background:#1e293b;border:1px solid #334155;border-radius:16px;padding:28px 24px}h1{margin:0 0 10px;font-size:1.3rem;color:#f87171}p{margin:0;color:#cbd5e1;font-size:0.95rem;line-height:1.55}</style></head><body><div class="box"><h1>আপনার অ্যাক্সেস সীমিত করা হয়েছে</h1><p>কমিউনিটি নিয়ম ভঙ্গের কারণে আপনার ডিভাইস ও আইপি ২৪ ঘণ্টার জন্য ব্যান করা হয়েছে। নির্ধারিত সময় পর আবার চেষ্টা করুন।</p></div></body></html>'
    );
  }
  return next();
});

app.use(express.json({ limit: '16kb' }));

// ============================================================
// PERSISTENT REAL VISITOR COUNTER (WebSocket-based, survives deploys & CF cache)
// ============================================================
function resolveVisitsFile(filename) {
  try {
    const dir = process.env.VISITS_DIR || path.join(os.homedir(), '.twostrangers-data');
    fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, filename);
  } catch {
    return path.join(__dirname, 'visits.json');
  }
}

const VISITS_FILE = resolveVisitsFile('website-visits.json');
const ADMIN_PIN_FILE = resolveVisitsFile('website-admin-pin.json');
const REPORTS_FILE = resolveVisitsFile('website-reports.json');
const POLL_FILE = resolveVisitsFile('website-poll.json');
const ADS_CONFIG_FILE = resolveVisitsFile('website-ads.json');
const SOCIAL_BAR_SCRIPT_SRC = 'https://bicea.org/14/a2dcd68cbe71202ebee1b5db5f095b8d';
const NATIVE_BANNER_KEY = 'b9587d0cf1309ecf82d4c12061aa63c5';
const NATIVE_BANNER_SRC = `https://bicea.org/21/${NATIVE_BANNER_KEY}`;
const MAX_MANUAL_REPORTS = 2000;
const MAX_AUTO_REPORTS = 1000;

let adConfig = { socialBarEnabled: true, nativeBannerEnabled: false };
try {
  if (fs.existsSync(ADS_CONFIG_FILE)) {
    const savedAds = JSON.parse(fs.readFileSync(ADS_CONFIG_FILE, 'utf8'));
    if (savedAds && typeof savedAds.socialBarEnabled === 'boolean') {
      adConfig.socialBarEnabled = savedAds.socialBarEnabled;
    }
    if (savedAds && typeof savedAds.nativeBannerEnabled === 'boolean') {
      adConfig.nativeBannerEnabled = savedAds.nativeBannerEnabled;
    }
  }
} catch {}

function saveAdConfigToDisk() {
  try {
    fs.writeFileSync(
      ADS_CONFIG_FILE,
      JSON.stringify({
        socialBarEnabled: adConfig.socialBarEnabled,
        nativeBannerEnabled: adConfig.nativeBannerEnabled,
        updatedAt: Date.now()
      }),
      'utf8'
    );
  } catch {}
}

let activePoll = null;
const pollVoters = new Set();
let pollDirty = false;

function loadPollFromDisk() {
  try {
    if (!fs.existsSync(POLL_FILE)) return;
    const saved = JSON.parse(fs.readFileSync(POLL_FILE, 'utf8'));
    if (saved && saved.poll && typeof saved.poll.question === 'string' && Array.isArray(saved.poll.options)) {
      activePoll = saved.poll;
      if (Array.isArray(saved.votedKeys)) {
        for (const k of saved.votedKeys) {
          if (typeof k === 'string' && pollVoters.size < 100000) pollVoters.add(k);
        }
      }
    }
  } catch {
    // ignore corrupted poll file
  }
}
loadPollFromDisk();

function buildPollDiskPayload() {
  return JSON.stringify({
    poll: activePoll,
    votedKeys: Array.from(pollVoters)
  });
}

function savePollToDisk(sync = false) {
  pollDirty = false;
  try {
    if (sync) {
      fs.writeFileSync(POLL_FILE, buildPollDiskPayload(), 'utf8');
    } else {
      fs.writeFile(POLL_FILE, buildPollDiskPayload(), 'utf8', () => {});
    }
  } catch {
    // ignore write errors
  }
}

function flushPollToDisk(sync = false) {
  if (!pollDirty && !sync) return;
  savePollToDisk(sync);
}

function getPublicPollPayload() {
  if (!activePoll) return null;
  const totalVotes = activePoll.options.reduce((sum, o) => sum + (Number(o.votes) || 0), 0);
  return {
    id: activePoll.id,
    question: activePoll.question,
    active: Boolean(activePoll.active),
    createdAt: activePoll.createdAt,
    totalVotes,
    options: activePoll.options.map((o) => {
      const votes = Number(o.votes) || 0;
      return {
        id: o.id,
        label: o.label,
        votes,
        percent: totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0
      };
    })
  };
}

try {
  if (fs.existsSync(ADMIN_PIN_FILE)) {
    const saved = JSON.parse(fs.readFileSync(ADMIN_PIN_FILE, 'utf8'));
    if (saved && typeof saved.pin === 'string' && saved.pin.trim().length >= 6) {
      currentAdminPin = saved.pin.trim();
    }
  }
} catch {
  // Fallback to default PIN
}

function getBDDateKey() {
  const bdNow = new Date(Date.now() + 6 * 60 * 60 * 1000);
  return bdNow.toISOString().slice(0, 10);
}

let visitStats = {
  totalVisits: 0,
  todayDate: getBDDateKey(),
  todayVisits: 0
};
const todayUniqueIps = new Set();
let visitsDirty = false;

function loadVisitsFromDisk() {
  const candidates = [VISITS_FILE, path.join(__dirname, 'visits.json')];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (typeof saved.totalVisits === 'number') visitStats.totalVisits = saved.totalVisits;
      if (saved.todayDate === visitStats.todayDate) {
        if (typeof saved.todayVisits === 'number') visitStats.todayVisits = saved.todayVisits;
        if (Array.isArray(saved.todayUniqueIps)) {
          for (const ip of saved.todayUniqueIps) {
            if (typeof ip === 'string' && todayUniqueIps.size < 50000) todayUniqueIps.add(ip);
          }
        }
      }
      break;
    } catch {
      // ignore corrupted file
    }
  }
}
loadVisitsFromDisk();

function buildVisitsPayload() {
  return JSON.stringify({
    totalVisits: visitStats.totalVisits,
    todayDate: visitStats.todayDate,
    todayVisits: visitStats.todayVisits,
    todayUniqueIps: Array.from(todayUniqueIps)
  });
}

function flushVisitsToDisk(sync = false) {
  if (!visitsDirty && !sync) return;
  visitsDirty = false;
  try {
    if (sync) {
      fs.writeFileSync(VISITS_FILE, buildVisitsPayload());
    } else {
      fs.writeFile(VISITS_FILE, buildVisitsPayload(), () => {});
    }
  } catch {
    // ignore write errors
  }
}
setInterval(() => { flushVisitsToDisk(false); flushPollToDisk(false); }, 10000).unref();
process.on('SIGTERM', () => { flushVisitsToDisk(true); flushPollToDisk(true); process.exit(0); });
process.on('SIGINT', () => { flushVisitsToDisk(true); flushPollToDisk(true); process.exit(0); });

function recordSocketVisit(clientIp) {
  const todayKey = getBDDateKey();
  if (visitStats.todayDate !== todayKey) {
    visitStats.todayDate = todayKey;
    visitStats.todayVisits = 0;
    todayUniqueIps.clear();
  }

  visitStats.totalVisits += 1;
  visitStats.todayVisits += 1;
  if (clientIp && todayUniqueIps.size < 500000) {
    todayUniqueIps.add(clientIp);
  }
  visitsDirty = true;
}

function getBaseUrl(req) {
  if (SITE_URL) return SITE_URL;
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${proto}://${host}`;
}

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.type('text/html; charset=utf-8').send(renderedIndexHtml);
});

app.get('/about', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'about.html')));
app.get('/contact', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'contact.html')));
app.get('/privacy', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'privacy.html')));
app.get('/terms', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'terms.html')));
app.get('/guidelines', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'guidelines.html')));

app.get('/admin', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

function requireAdminPin(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const pin = String(req.headers['x-admin-pin'] || '').trim();
  if (pin !== currentAdminPin) {
    res.status(401).json({ error: 'Invalid PIN' });
    return false;
  }
  return true;
}

app.get('/api/admin/panel', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  res.sendFile(path.join(__dirname, 'views', 'admin-panel.html'));
});

app.post('/api/admin/change-pin', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const newPin = String((req.body && req.body.newPin) || '').trim();
  if (newPin.length < 6 || newPin.length > 32) {
    return res.status(400).json({ error: 'PIN must be 6 to 32 characters' });
  }
  currentAdminPin = newPin;
  try {
    fs.writeFileSync(ADMIN_PIN_FILE, JSON.stringify({ pin: newPin, updatedAt: Date.now() }), 'utf8');
  } catch {
    // Ignore disk write failure; still active in memory
  }
  return res.json({ ok: true });
});

app.get('/api/admin/stats', (req, res) => {
  if (!requireAdminPin(req, res)) return;

  const now = Date.now();
  let quietZoneActive = 0;
  for (const rec of ipModeration.values()) {
    if (rec.quietUntil > now) quietZoneActive += 1;
  }

  const waitingGlobal = waitingQueue.filter((e) => e.region === 'global').length;
  const waitingBD = waitingQueue.filter((e) => e.region === 'bd').length;

  const todayKey = getBDDateKey();
  if (visitStats.todayDate !== todayKey) {
    visitStats.todayDate = todayKey;
    visitStats.todayVisits = 0;
    todayUniqueIps.clear();
  }

  const openManualReportsCount = reportedIncidents.filter((r) => r.status === 'open' && r.source === 'manual').length;
  const openAutoFlagsCount = reportedIncidents.filter((r) => r.status === 'open' && r.source !== 'manual').length;
  const openReportsCount = openManualReportsCount + openAutoFlagsCount;

  return res.json({
    realOnline: io.engine.clientsCount,
    displayedOnline: getDisplayedOnlineCount(),
    totalVisits: visitStats.totalVisits,
    todayVisits: visitStats.todayVisits,
    todayUnique: todayUniqueIps.size,
    activeRooms: activeRooms.size,
    realChatting: activeRooms.size * 2,
    waitingTotal: waitingQueue.length,
    waitingGlobal,
    waitingBD,
    quietZoneActive,
    openReportsCount,
    openManualReportsCount,
    openAutoFlagsCount,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    poll: getPublicPollPayload(),
    socialBarEnabled: adConfig.socialBarEnabled,
    nativeBannerEnabled: adConfig.nativeBannerEnabled
  });
});

app.get('/api/admin/reports', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const q = String(req.query.q || '').trim().toLowerCase();
  const type = String(req.query.type || 'all').trim().toLowerCase(); // 'manual' | 'auto' | 'all'
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 20));

  let filtered = reportedIncidents;
  if (type === 'manual') {
    filtered = filtered.filter((r) => r.source === 'manual');
  } else if (type === 'auto') {
    filtered = filtered.filter((r) => r.source !== 'manual');
  }

  if (q) {
    filtered = filtered.filter((r) => {
      const hay = [
        r.id,
        r.roomId,
        r.reason,
        r.reportedIp,
        r.reporterIp,
        r.reportedCountry,
        r.reporterCountry,
        r.status,
        ...r.messages.map((m) => m.text)
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const total = filtered.length;
  const start = (page - 1) * limit;
  const slice = filtered.slice(start, start + limit).map((r) => ({
    id: r.id,
    source: r.source || 'auto',
    roomId: r.roomId,
    reason: r.reason,
    reportedIp: r.reportedIp,
    reportedCountry: r.reportedCountry,
    reporterIp: r.reporterIp,
    reporterCountry: r.reporterCountry,
    timestamp: r.timestamp,
    status: r.status,
    messageCount: r.messages.length
  }));

  return res.json({
    reports: slice,
    total,
    page,
    limit,
    hasMore: start + limit < total
  });
});

app.get('/api/admin/reports/:id', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const item = reportedIncidents.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Report not found' });
  return res.json({ report: item });
});

app.post('/api/admin/reports/:id/resolve', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const item = reportedIncidents.find((r) => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Report not found' });
  const status = req.body && req.body.status === 'banned' ? 'banned' : 'dismissed';
  item.status = status;
  return res.json({ ok: true, report: item });
});

app.get('/api/admin/rooms', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const q = String(req.query.q || '').trim().toLowerCase();
  const now = Date.now();
  const rooms = [];
  for (const [roomId, room] of activeRooms.entries()) {
    const users = (room.users || []).map((sid) => {
      const st = userState.get(sid);
      return {
        ip: st ? st.ip : 'unknown',
        country: st && st.country ? st.country : 'Global',
        region: st ? st.region : 'bd'
      };
    });
    const entry = {
      roomId,
      createdAt: room.createdAt,
      durationSeconds: Math.max(0, Math.floor((now - room.createdAt) / 1000)),
      msgCount: room.msgCount || 0,
      users
    };
    if (!q) {
      rooms.push(entry);
    } else {
      const hay = [roomId, ...users.map((u) => `${u.ip} ${u.country} ${u.region}`)].join(' ').toLowerCase();
      if (hay.includes(q)) rooms.push(entry);
    }
  }
  rooms.sort((a, b) => b.createdAt - a.createdAt);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 25));
  const total = rooms.length;
  const start = (page - 1) * limit;
  return res.json({
    rooms: rooms.slice(start, start + limit),
    total,
    page,
    limit,
    hasMore: start + limit < total
  });
});

app.post('/api/admin/rooms/:roomId/end', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const room = activeRooms.get(req.params.roomId);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  const firstUser = room.users && room.users[0];
  if (firstUser) {
    leaveCurrentRoom(firstUser, true, 'stranger_left');
    const firstSock = io.sockets.sockets.get(firstUser);
    if (firstSock) firstSock.emit('partner_disconnected', { reason: 'stranger_left' });
  } else {
    activeRooms.delete(req.params.roomId);
  }
  return res.json({ ok: true });
});

app.get('/api/admin/bans', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const q = String(req.query.q || '').trim().toLowerCase();
  const now = Date.now();
  const bans = [];
  for (const [ip, rec] of ipModeration.entries()) {
    if (rec.quietUntil > now) {
      if (!q || ip.toLowerCase().includes(q)) {
        bans.push({
          ip,
          reports: rec.reports || 0,
          remainingSeconds: Math.ceil((rec.quietUntil - now) / 1000),
          until: rec.quietUntil
        });
      }
    }
  }
  bans.sort((a, b) => b.remainingSeconds - a.remainingSeconds);
  return res.json({ bans });
});

app.post('/api/admin/ban', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const ip = String((req.body && req.body.ip) || '').trim();
  if (!ip) return res.status(400).json({ error: 'IP required' });
  const minutes = Math.max(1, Math.min(43200, Number((req.body && req.body.minutes) || 60)));
  const durationMs = minutes * 60 * 1000;
  const rec = getModerationRecord(ip);
  rec.quietUntil = Date.now() + durationMs;
  rec.reports = Math.max(rec.reports, REPORTS_FOR_QUIET_ZONE);

  applyHardBan(ip, '', durationMs);
  for (const [sid, st] of userState.entries()) {
    if (st.ip === ip) {
      if (st.deviceId) applyHardBan(ip, st.deviceId, durationMs);
      removeFromQueue(sid);
      leaveCurrentRoom(sid, true, 'stranger_removed');
      const s = io.sockets.sockets.get(sid);
      if (s) {
        s.emit('quiet_zone', { remainingMs: durationMs });
        try { s.disconnect(true); } catch {}
      }
    }
  }
  return res.json({ ok: true, ip, minutes });
});

app.post('/api/admin/unban', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const ip = String((req.body && req.body.ip) || '').trim();
  if (!ip) return res.status(400).json({ error: 'IP required' });
  const rec = ipModeration.get(ip);
  if (rec) {
    rec.quietUntil = 0;
    rec.reports = 0;
  }
  removeHardBan(ip);
  return res.json({ ok: true, ip });
});

const pendingWarnings = new Map(); // ip -> { message, ts }
const PENDING_WARNING_TTL_MS = 30 * 60 * 1000;

app.post('/api/admin/warn', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const ip = String((req.body && req.body.ip) || '').trim();
  if (!ip) return res.status(400).json({ error: 'IP required' });
  const rawMsg = String((req.body && req.body.message) || '').trim().slice(0, 280);
  const message =
    rawMsg ||
    'Admin Warning: Your recent chat was reported. Please follow community guidelines or your IP may be temporarily banned.';
  const reportId = String((req.body && req.body.reportId) || '').trim();

  const now = Date.now();
  let deliveredTo = 0;
  for (const [sid, st] of userState.entries()) {
    if (st.ip === ip) {
      const s = io.sockets.sockets.get(sid);
      if (s) {
        s.emit('admin_warning', { message, timestamp: now });
        deliveredTo += 1;
      }
    }
  }

  if (deliveredTo === 0) {
    if (pendingWarnings.size >= 2000) {
      for (const [k, v] of pendingWarnings.entries()) {
        if (now - v.ts > PENDING_WARNING_TTL_MS) pendingWarnings.delete(k);
      }
      if (pendingWarnings.size >= 2000) {
        const oldestKey = pendingWarnings.keys().next().value;
        if (oldestKey) pendingWarnings.delete(oldestKey);
      }
    }
    pendingWarnings.set(ip, { message, ts: now });
  }

  if (reportId) {
    const rep = reportedIncidents.find((r) => r.id === reportId);
    if (rep) {
      rep.status = 'warned';
      reportsDirty = true;
    }
  }

  return res.json({ ok: true, ip, deliveredTo, queued: deliveredTo === 0 });
});

app.post('/api/admin/broadcast', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const message = String((req.body && req.body.message) || '').trim().slice(0, 280);
  if (!message) return res.status(400).json({ error: 'Message required' });
  io.emit('admin_announcement', { message, timestamp: Date.now() });
  return res.json({ ok: true, deliveredTo: io.engine.clientsCount });
});

app.post('/api/admin/poll', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  const question = String((req.body && req.body.question) || '').trim().slice(0, 200);
  const rawOptions = Array.isArray(req.body && req.body.options) ? req.body.options : [];
  const cleanOpts = rawOptions
    .map((o) => String(o || '').trim().slice(0, 80))
    .filter((o) => o.length > 0)
    .slice(0, 4);
  if (!question) return res.status(400).json({ error: 'Question required' });
  if (cleanOpts.length < 2) return res.status(400).json({ error: 'At least 2 options required' });

  activePoll = {
    id: `poll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    question,
    options: cleanOpts.map((label, idx) => ({ id: `opt_${idx}`, label, votes: 0 })),
    active: true,
    createdAt: Date.now()
  };
  pollVoters.clear();
  savePollToDisk(false);
  const payload = getPublicPollPayload();
  io.emit('poll_update', payload);
  return res.json({ ok: true, poll: payload, deliveredTo: io.engine.clientsCount });
});

app.post('/api/admin/poll/close', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  if (activePoll) {
    activePoll.active = false;
    savePollToDisk(false);
    io.emit('poll_closed', { id: activePoll.id });
  }
  return res.json({ ok: true, poll: getPublicPollPayload() });
});

app.get('/api/ads-config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    socialBarEnabled: Boolean(adConfig.socialBarEnabled),
    socialBarSrc: adConfig.socialBarEnabled ? SOCIAL_BAR_SCRIPT_SRC : '',
    nativeBannerEnabled: Boolean(adConfig.nativeBannerEnabled),
    nativeBannerKey: adConfig.nativeBannerEnabled ? NATIVE_BANNER_KEY : '',
    nativeBannerSrc: adConfig.nativeBannerEnabled ? NATIVE_BANNER_SRC : ''
  });
});

app.post('/api/admin/ads/social-bar', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  adConfig.socialBarEnabled = Boolean(req.body && req.body.enabled);
  saveAdConfigToDisk();
  return res.json({ ok: true, socialBarEnabled: adConfig.socialBarEnabled });
});

app.post('/api/admin/ads/native-banner', (req, res) => {
  if (!requireAdminPin(req, res)) return;
  adConfig.nativeBannerEnabled = Boolean(req.body && req.body.enabled);
  saveAdConfigToDisk();
  return res.json({ ok: true, nativeBannerEnabled: adConfig.nativeBannerEnabled });
});

app.get('/ads.txt', (_req, res) => {
  if (!ADSENSE_PUB_NUM) {
    return res
      .type('text/plain')
      .send('# Set ADSENSE_PUB_ID in environment variables to activate ads.txt\n');
  }
  res.type('text/plain').send(`google.com, ${ADSENSE_PUB_NUM}, DIRECT, f08c47fec0942fa0\n`);
});

app.get('/robots.txt', (req, res) => {
  const base = getBaseUrl(req);
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /socket.io/',
      'Disallow: /health',
      '',
      `Sitemap: ${base}/sitemap.xml`
    ].join('\n')
  );
});

app.get('/sitemap.xml', (req, res) => {
  const base = getBaseUrl(req);
  const lastmod = new Date().toISOString().split('T')[0];
  const pages = [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
    { loc: '/about', changefreq: 'monthly', priority: '0.7' },
    { loc: '/contact', changefreq: 'monthly', priority: '0.6' },
    { loc: '/guidelines', changefreq: 'monthly', priority: '0.6' },
    { loc: '/privacy', changefreq: 'monthly', priority: '0.5' },
    { loc: '/terms', changefreq: 'monthly', priority: '0.5' }
  ];
  const urlsXml = pages
    .map(
      (p) =>
        `  <url>\n    <loc>${base}${p.loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
    )
    .join('\n');

  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>`
  );
});

app.use(
  express.static(path.join(__dirname, 'public'), {
    etag: true,
    setHeaders: (res, filePath) => {
      if (/\.(html|css|js)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  })
);

// --- Ephemeral In-Memory Matchmaking & Moderation ---
const waitingQueue = [];
const activeRooms = new Map();
const userState = new Map();
const ipModeration = new Map();
const reportedIncidents = [];
const MAX_REPORT_HISTORY = 3000;
const MAX_ROOM_BUFFER_MSGS = 200;
let reportsDirty = false;

try {
  if (fs.existsSync(REPORTS_FILE)) {
    const saved = JSON.parse(fs.readFileSync(REPORTS_FILE, 'utf8'));
    if (Array.isArray(saved)) {
      reportedIncidents.push(...saved.slice(0, MAX_REPORT_HISTORY));
    }
  }
} catch {
  // Start fresh if file unreadable
}

function flushReportsToDisk() {
  if (!reportsDirty) return;
  reportsDirty = false;
  try {
    fs.writeFile(REPORTS_FILE, JSON.stringify(reportedIncidents), 'utf8', () => {});
  } catch {
    // Ignore disk write error
  }
}

setInterval(flushReportsToDisk, 15000);
process.on('SIGTERM', () => { flushReportsToDisk(); });
process.on('SIGINT', () => { flushReportsToDisk(); });

const QUIET_ZONE_DURATION_MS = 24 * 60 * 60 * 1000;
const REPORTS_FOR_QUIET_ZONE = 3;
const MAX_MSG_LENGTH = 1000;
const RATE_LIMIT_WINDOW_MS = 5000;
const RATE_LIMIT_MAX_MSGS = 6;

function normalizeForStrictFilter(text) {
  const raw = String(text || '').replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');
  const deSplit = raw.replace(/([A-Za-z\u0980-\u09FF])["'`*_~•·\-./\\|%]+(?=[A-Za-z\u0980-\u09FF])/g, '$1');
  const hashAsD = deSplit.toLowerCase().replace(/#/g, 'd');
  const leet = hashAsD.replace(/0/g, 'o').replace(/3/g, 'e').replace(/@/g, 'a').replace(/\$/g, 's').replace(/1/g, 'i').replace(/!/g, 'i');
  const squeezed = leet.replace(/([a-z])\1{2,}/g, '$1');
  return { raw, deSplit, hashAsD, leet, squeezed };
}

const STRICT_LATIN_RE = /\b(bal|baal|baler|baaler|sauwa|shauwa|sawa|shawa|hawwar|hauwar|magi|maagi|magir|mgi|mgir|khanki|khankir|khnki|khnkir|cuda|cudi|coda|codi|chuda|chudi|choda|chodo|chodu|chudu|chud|chudai|chudbo|chuida|maranir|chudmaran\w*|madarcod|madarchod|madarchud|banchod|bainchod|bokachoda|voda|bhoda|buda|vh9cd|bh9cd|vhcd|bhcd|gud|guder|dhon|nunu|bara|kuttar|haramjada|randi|besha|beshya|nangta|nengta|dud|dudh|dudu|choti|bichi|pacha|lingo|joni|ston|hostomoithun|sx|sex|sexy|sexi|saxy|sxy|sexx|sexchat|sext|sexting|nude|nudes|naked|horny|hrny|horni|porn|porno|pornhub|xvideos|xnxx|xhamster|brazzers|xxx|nsfw|boob|boobs|tits|nipple|pussy|dick|cock|penis|vagina|clit|cunt|anal|blowjob|handjob|cum|cumshot|sperm|semen|orgasm|masturbat\w*|fap|boner|fuck|fck|fk|fuk|fucked|fucking|fucker|motherfucker|bitch|slut|whore|prostitut\w*|escort|dildo|onlyfans|hijla|hijra|putki|bhosdike|chutiya|lauda|gaand|inbx)\b/i;
const STRICT_BANGLA_STEM_RE = /(চুদা|চুদি|চোদা|চোদি|চুদে|চোদনা|চোদন|চুদ|চোদ|চূদ|ঠাপা|ঠাপি|ঠাপ|মাদারচোদ|বাইনচোদ|বোকাচোদা|মাগি|মাগী|খানকি|খানকী|ভোদা|ভুদা|গুদের|গুদ|বাঁড়া|বাড়া|বালের|ধোন|রান্ডি|রাণ্ডি|বেশ্যা|সাওয়া|শাওয়া|শালার|হারামি|হারামজাদা|কুত্তার|শুয়োর|শুওর|হিজলা|হিজড়া|হিলাই|হিলাও|পর্ণ|পর্ন|সেক্স|ন্যুড|নগ্ন|পুটকি|দুদু|গোপনাঙ্গ|সুডোল|যৌনাঙ্গ|পুরুষাঙ্গ|স্তন|হস্তমৈথুন|স্বপ্নদোষ|বীর্য|লিঙ্গ|যোনি)/;
const STRICT_BANGLISH_STEM_RE = /(chuda|chudi|choda|chodi|chude|chodu|chudu|chuida|chodna|chudmaran|maranir|madarchod|maderchod|bainchod|behenchod|bokachoda|khanki|khanky|khnkir|khnki|mgir|hawwar|bhoda|voda|vh[09o*]cd|bh[09o*]cd|guder|baler|randi|beshya|harami|haramjada|kuttar|shuor|hijla|hijra|hilai|hilao|putki|bhosdike|chutiya|lauda|gaand|sexchat|horny|farabi[\s'’._-]*s?[\s._-]*bot|bot\s+here|fariya.*(http|www\.|\.com|\.xyz|t\.me|wa\.me))/i;
const STRICT_HYBRID_RE = /(চু\s*d|চো\s*d|চ\s*u\s*d|মা\s*g\s*i|খা\s*n\s*k|ভো\s*d|ভু\s*d|গু\s*d|বাঁ\s*r|রা\s*n\s*d|বে\s*s\s*h|chu\s*দ|cho\s*দ|ma\s*গি|khan\s*কি|vo\s*দা)/i;
const STRICT_SOLICIT_RE = /(18\s*\+|21\s*\+|dirty\s*(?:girl|gril|boy|woman|meye|chele|chat|talk|fun|mind|story)|nasty\s*(?:girl|gril|boy|woman|meye|chele|chat|talk|fun)|(?:open\s*minded|unfiltered|raw)\s*(?:girl|gril|meye|chat|talk|fun)|unfiltered\s*raw|bad\s*intention|dark\s*(?:chat|talk|fun)|adult\s*(?:chat|fun|talk|girl|gril|boy|video|pic)|hot\s*(?:girl|gril|boy|chat|call|pic|pics|photo|photos|video|videos|talk|story|aunty|bhabi|vabi|mom)|private\s*(?:photo|photos|pic|pics|video|videos|chat|fun|part|show)|body\s*show|cam\s*show|video\s*call|vc\s*(?:kor|korbo|fun|girl|paid)|room\s*date|hotel\s*date|night\s*(?:fun|stand|partner|chat)|paid\s*(?:fun|service|vc|chat|meet|girl)|sugar\s*(?:daddy|baby|mommy)|sharirik\s*(?:chahida|somporko|sukh|milon)|voice\s*(?:sex|fun|moan)|need\s+(?:a\s+)?(?:18\+?\s*|hot\s*|adult\s*|hrny\s*|horny\s*|naughty\s*|dirty\s*|nasty\s*)?(?:gir[ls]{1,3}|gril[s]?|bhabi|aunty)|looking\s+for\s+(?:a\s+)?(?:18\+?\s*|hot\s*|adult\s*|hrny\s*|horny\s*|naughty\s*|dirty\s*|nasty\s*)?(?:gir[ls]{1,3}|gril[s]?|bhabi|aunty)|searching\s+for\s+(?:a\s+)?(?:18\+?\s*|hot\s*|adult\s*|hrny\s*|horny\s*|naughty\s*|dirty\s*|nasty\s*)?(?:gir[ls]{1,3}|gril[s]?|bhabi|aunty)|apu\s*need|come\s*to\s*inb?o?x)/i;
const STRICT_LINK_BLOCK_RE = /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com\/|youtu\.be\/|[a-z0-9-]+\.(com|net|org|xyz|top|site|click|shop|vip|xxx|sex|porn|live|website|online|info|me|io|tv|dev|app)\b)/i;

function isStrictlyBlockedChatMsg(text) {
  const { raw, deSplit, hashAsD, leet, squeezed } = normalizeForStrictFilter(text);
  const low = raw.toLowerCase();
  if (STRICT_LINK_BLOCK_RE.test(low) && !low.includes('twostrangersplus.com')) return true;
  if (
    STRICT_LATIN_RE.test(raw) || STRICT_LATIN_RE.test(deSplit) || STRICT_LATIN_RE.test(hashAsD) || STRICT_LATIN_RE.test(leet) || STRICT_LATIN_RE.test(squeezed)
    || STRICT_BANGLA_STEM_RE.test(raw) || STRICT_BANGLA_STEM_RE.test(deSplit)
    || STRICT_BANGLISH_STEM_RE.test(raw) || STRICT_BANGLISH_STEM_RE.test(deSplit) || STRICT_BANGLISH_STEM_RE.test(hashAsD) || STRICT_BANGLISH_STEM_RE.test(leet) || STRICT_BANGLISH_STEM_RE.test(squeezed)
    || STRICT_HYBRID_RE.test(raw) || STRICT_HYBRID_RE.test(deSplit)
    || STRICT_SOLICIT_RE.test(raw) || STRICT_SOLICIT_RE.test(deSplit) || STRICT_SOLICIT_RE.test(hashAsD) || STRICT_SOLICIT_RE.test(leet) || STRICT_SOLICIT_RE.test(squeezed)
  ) return true;
  return false;
}

const BLOCKED_PATTERNS = [
  { test: (t) => isStrictlyBlockedChatMsg(t) }
];

const AUTO_FLAG_LINK_RE = /(https?:\/\/[^\s]+|\bwww\.[^\s]+|\b(?:t\.me|wa\.me|bit\.ly|tinyurl\.com|instagram\.com|facebook\.com|fb\.com|snapchat\.com|telegram\.me)\/[^\s]*|\b[a-z0-9-]+\.(?:com|net|org|xyz|live|online|website|site|shop|info|top|me|gg|io|bd)\b)/i;
const AUTO_FLAG_PHONE_RE = /(?:\+?88[\s.-]?)?01[3-9]\d[\s.-]?\d{3}[\s.-]?\d{4}\b|\b(?:\+?\d[\s.-]?){10,14}\b/;
const AUTO_FLAG_SOCIAL_RE = /\b(whatsapp|whats\s*app|wapp|wp|instagram|insta|ig|facebook|fb|messenger|tiktok|tik\s*tok|telegram|tg|snapchat|snap|imo|viber|discord|skype|wechat|signal|twitter|youtube)\b|@[a-z0-9._]{3,}/i;

function createAutoReport(room, senderSocketId, senderState, partnerState, reason) {
  if (!room || !senderState) return;
  const now = Date.now();
  const existing = reportedIncidents.find(
    (r) => r.roomId === senderState.roomId && r.reason === reason && now - r.timestamp < 120000
  );
  const snapshotMsgs = Array.isArray(room.recentMessages)
    ? room.recentMessages.map((m) => ({
        role: m.senderSocketId === senderSocketId ? 'reported' : 'reporter',
        text: m.text,
        timestamp: m.timestamp
      }))
    : [];

  if (existing) {
    existing.messages = snapshotMsgs;
    existing.timestamp = now;
    return;
  }

  reportedIncidents.unshift({
    id: `auto_${now}_${Math.random().toString(36).slice(2, 6)}`,
    source: 'auto',
    roomId: senderState.roomId || '',
    reason,
    reportedIp: senderState.ip || 'unknown',
    reportedCountry: senderState.country || 'Global',
    reporterIp: partnerState ? partnerState.ip : 'system',
    reporterCountry: (partnerState && partnerState.country) || 'Auto-Filter',
    timestamp: now,
    status: 'open',
    messages: snapshotMsgs
  });
  // Keep up to MAX_AUTO_REPORTS auto-flags separately so they never push out manual reports
  reportsDirty = true;
  let autoCount = 0;
  for (let i = 0; i < reportedIncidents.length; i++) {
    if (reportedIncidents[i].source !== 'manual') {
      autoCount++;
      if (autoCount > MAX_AUTO_REPORTS) {
        reportedIncidents.splice(i, 1);
        i--;
      }
    }
  }
}

const regionNameDisplay = new Intl.DisplayNames(['en'], { type: 'region' });

function countryCodeToFlag(code) {
  if (!code || code.length !== 2) return '';
  return code
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

const ipCountryCache = new Map(); // ip -> { country, ts }

function formatCountryCode(code) {
  const raw = String(code || '').trim().toUpperCase();
  if (!raw || raw.length !== 2 || raw === 'XX' || raw === 'T1') return '';
  try {
    return regionNameDisplay.of(raw) || raw;
  } catch {
    return raw;
  }
}

function getClientCountry(socket) {
  const h = socket.handshake.headers || {};
  const raw = h['cf-ipcountry'] || h['x-vercel-ip-country'] || h['x-country-code'] || '';
  return formatCountryCode(raw);
}

function hydrateCountryByIp(ip, socketId) {
  const cleanIp = String(ip || '').replace(/^::ffff:/, '').trim();
  if (!cleanIp || cleanIp === '127.0.0.1' || cleanIp === '::1' || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(cleanIp)) return;
  const cached = ipCountryCache.get(cleanIp);
  if (cached && Date.now() - cached.ts < 24 * 60 * 60 * 1000) {
    const st = userState.get(socketId);
    if (st && !st.country && cached.country) st.country = cached.country;
    return;
  }
  if (typeof fetch !== 'function') return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  fetch(`https://ipwho.is/${encodeURIComponent(cleanIp)}?fields=success,country_code,country`, { signal: controller.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !data.success) return;
      const formatted = formatCountryCode(data.country_code) || String(data.country || '').trim();
      if (!formatted) return;
      if (ipCountryCache.size > 5000) ipCountryCache.clear();
      ipCountryCache.set(cleanIp, { country: formatted, ts: Date.now() });
      const st = userState.get(socketId);
      if (st && !st.country) st.country = formatted;
    })
    .catch(() => {})
    .finally(() => clearTimeout(timer));
}

function getClientIp(socket) {
  const cfIp = socket.handshake.headers['cf-connecting-ip'];
  if (cfIp) return String(cfIp).trim();
  const realIp = socket.handshake.headers['x-real-ip'];
  if (realIp) return String(realIp).trim();
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return socket.handshake.address || socket.id;
}

function getModerationRecord(ip) {
  let rec = ipModeration.get(ip);
  if (!rec) {
    rec = { reports: 0, quietUntil: 0 };
    ipModeration.set(ip, rec);
  }
  return rec;
}

function isInQuietZone(ip) {
  const rec = getModerationRecord(ip);
  if (rec.quietUntil > Date.now()) return rec.quietUntil - Date.now();
  if (rec.quietUntil > 0 && rec.quietUntil <= Date.now()) {
    rec.quietUntil = 0;
    rec.reports = 0;
  }
  return 0;
}

function sanitizeInterests(rawInterests) {
  if (!Array.isArray(rawInterests)) return [];
  return rawInterests
    .map((t) => String(t).trim().toLowerCase().slice(0, 24))
    .filter((t) => t.length > 0)
    .slice(0, 5);
}

function getSharedInterests(a, b) {
  if (!a.length || !b.length) return [];
  const setB = new Set(b);
  return a.filter((tag) => setB.has(tag));
}

let statsTimer = null;
function broadcastStats(immediate = false) {
  const emitNow = () => {
    statsTimer = null;
    io.emit('stats', { online: getDisplayedOnlineCount() });
  };
  if (immediate) {
    if (statsTimer) clearTimeout(statsTimer);
    emitNow();
    return;
  }
  if (!statsTimer) {
    statsTimer = setTimeout(emitNow, 800);
  }
}

function removeFromQueue(socketId) {
  const idx = waitingQueue.findIndex((entry) => entry.socketId === socketId);
  if (idx !== -1) waitingQueue.splice(idx, 1);
}

function leaveCurrentRoom(socketId, notifyPartner = true, reason = 'stranger_left') {
  const state = userState.get(socketId);
  if (!state || !state.roomId) return;

  const roomId = state.roomId;
  const partnerId = state.partnerId;

  const socket = io.sockets.sockets.get(socketId);
  if (socket) socket.leave(roomId);

  state.roomId = null;
  state.partnerId = null;
  state.lastPartnerId = partnerId;
  activeRooms.delete(roomId);

  if (partnerId) {
    const partnerState = userState.get(partnerId);
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.leave(roomId);
      if (notifyPartner) partnerSocket.emit('partner_disconnected', { reason });
    }
    if (partnerState) {
      partnerState.roomId = null;
      partnerState.partnerId = null;
      partnerState.lastPartnerId = socketId;
    }
  }
  broadcastStats();
}

function tryMatch(entry) {
  const now = Date.now();
  let bestIdx = -1;
  let bestScore = -1;

  for (let i = 0; i < waitingQueue.length; i++) {
    const candidate = waitingQueue[i];
    if (candidate.socketId === entry.socketId) continue;
    if (!io.sockets.sockets.has(candidate.socketId)) continue;

    const recentlyPaired =
      entry.lastPartnerId === candidate.socketId ||
      candidate.lastPartnerId === entry.socketId;
    const waitedMs = now - Math.min(entry.joinedAt, candidate.joinedAt);
    if (recentlyPaired && waitedMs < 2000) continue;

    const shared = getSharedInterests(entry.interests, candidate.interests);
    let score = 10 + shared.length * 25;
    if (entry.region === candidate.region) score += 15;
    if (recentlyPaired) score -= 8;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx === -1) return false;

  const partner = waitingQueue.splice(bestIdx, 1)[0];
  removeFromQueue(entry.socketId);

  const socketA = io.sockets.sockets.get(entry.socketId);
  const socketB = io.sockets.sockets.get(partner.socketId);
  if (!socketA || !socketB) return false;

  const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  socketA.join(roomId);
  socketB.join(roomId);

  activeRooms.set(roomId, {
    users: [entry.socketId, partner.socketId],
    createdAt: Date.now(),
    msgCount: 0,
    recentMessages: []
  });

  const stateA = userState.get(entry.socketId);
  const stateB = userState.get(partner.socketId);
  if (stateA) {
    stateA.roomId = roomId;
    stateA.partnerId = partner.socketId;
  }
  if (stateB) {
    stateB.roomId = roomId;
    stateB.partnerId = entry.socketId;
  }

  const sharedInterests = getSharedInterests(entry.interests, partner.interests);
  socketA.emit('matched', {
    roomId,
    region: entry.region,
    partnerCountry: stateB?.country || '',
    sharedInterests
  });
  socketB.emit('matched', {
    roomId,
    region: partner.region,
    partnerCountry: stateA?.country || '',
    sharedInterests
  });
  broadcastStats();
  return true;
}

setInterval(() => {
  for (let i = waitingQueue.length - 1; i >= 0; i--) {
    if (!io.sockets.sockets.has(waitingQueue[i].socketId)) {
      waitingQueue.splice(i, 1);
    }
  }
  if (waitingQueue.length < 2) return;

  let attempts = 0;
  const maxAttempts = Math.min(waitingQueue.length, 50);
  for (let i = 0; i < waitingQueue.length && attempts < maxAttempts; i++) {
    attempts += 1;
    const entry = waitingQueue[i];
    if (!entry) continue;
    if (tryMatch(entry)) {
      i = Math.max(-1, i - 1);
    }
  }
}, 1500);

setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of ipModeration.entries()) {
    if (rec.quietUntil <= now && rec.reports < REPORTS_FOR_QUIET_ZONE) {
      ipModeration.delete(ip);
    }
  }
}, 10 * 60 * 1000);

const onlineByClientKey = new Map(); // clientKey -> socketId
const pendingReconnects = new Map(); // roomId -> { partnerSocketId, disconnectedSocketId, roomSnapshot, timer }
const resumeWaiting = new Map(); // roomId -> { socketId, timer } (server restart recovery)
const RECONNECT_GRACE_MS = 10000;

function cancelPendingForSocket(socketId) {
  for (const [rId, p] of pendingReconnects.entries()) {
    if (p.partnerSocketId === socketId) {
      clearTimeout(p.timer);
      pendingReconnects.delete(rId);
    }
  }
  for (const [rId, w] of resumeWaiting.entries()) {
    if (w.socketId === socketId) {
      clearTimeout(w.timer);
      resumeWaiting.delete(rId);
    }
  }
}

io.on('connection', (socket) => {
  const clientIp = getClientIp(socket);
  const clientDevId = getDeviceIdFromCookieHeader(socket.handshake && socket.handshake.headers && socket.handshake.headers.cookie);
  const hardLeft = isHardBanned(clientIp, clientDevId);
  if (hardLeft > 0) {
    socket.emit('quiet_zone', { remainingMs: hardLeft });
    try { socket.disconnect(true); } catch {}
    return;
  }
  const clientCountry = getClientCountry(socket);
  recordSocketVisit(clientIp);

  userState.set(socket.id, {
    roomId: null,
    partnerId: null,
    lastPartnerId: null,
    region: 'bd',
    interests: [],
    msgTimestamps: [],
    strikes: 0,
    ip: clientIp,
    deviceId: clientDevId,
    country: clientCountry,
    clientKey: null
  });

  if (!clientCountry) {
    hydrateCountryByIp(clientIp, socket.id);
  }

  if (activePoll && activePoll.active) {
    socket.emit('poll_update', getPublicPollPayload());
  }

  const pendingWarn = pendingWarnings.get(clientIp);
  if (pendingWarn) {
    pendingWarnings.delete(clientIp);
    if (Date.now() - pendingWarn.ts < PENDING_WARNING_TTL_MS) {
      socket.emit('admin_warning', { message: pendingWarn.message, timestamp: Date.now() });
    }
  }

  socket.on('vote_poll', (payload = {}) => {
    if (!activePoll || !activePoll.active) return;
    const pollId = String(payload.pollId || '').trim();
    const optionId = String(payload.optionId || '').trim();
    if (pollId !== activePoll.id) return;
    const option = activePoll.options.find((o) => o.id === optionId);
    if (!option) return;

    const state = userState.get(socket.id);
    const voterKey = (state && state.clientKey) || clientIp || socket.id;
    if (!pollVoters.has(voterKey)) {
      if (pollVoters.size < 100000) pollVoters.add(voterKey);
      option.votes = (Number(option.votes) || 0) + 1;
      pollDirty = true;
    }
    socket.emit('poll_voted', { poll: getPublicPollPayload(), chosenOptionId: option.id });
  });

  socket.on('register_client', (payload = {}) => {
    const key = String(payload.clientKey || '').trim().slice(0, 40);
    if (!key) return;
    const state = userState.get(socket.id);
    if (!state) return;
    if (state.clientKey && onlineByClientKey.get(state.clientKey) === socket.id) {
      onlineByClientKey.delete(state.clientKey);
    }
    state.clientKey = key;
    onlineByClientKey.set(key, socket.id);
  });

  socket.on('check_friends_online', (payload = {}) => {
    const keys = Array.isArray(payload.keys) ? payload.keys.slice(0, 100) : [];
    const online = keys.filter((k) => {
      const sid = onlineByClientKey.get(String(k));
      return Boolean(sid && io.sockets.sockets.has(sid));
    });
    socket.emit('friends_online_status', { online });
  });

  socket.on('friend_request', () => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const partnerSocket = io.sockets.sockets.get(state.partnerId);
    if (!partnerSocket) return;
    partnerSocket.emit('friend_request_received', {
      fromKey: state.clientKey || socket.id,
      fromCountry: state.country || ''
    });
    socket.emit('friend_request_sent');
  });

  socket.on('friend_request_accept', () => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const partnerState = userState.get(state.partnerId);
    const partnerSocket = io.sockets.sockets.get(state.partnerId);
    if (!partnerSocket || !partnerState) return;

    socket.emit('friend_accepted', {
      friendKey: partnerState.clientKey || state.partnerId,
      friendCountry: partnerState.country || ''
    });
    partnerSocket.emit('friend_accepted', {
      friendKey: state.clientKey || socket.id,
      friendCountry: state.country || ''
    });
  });

  socket.on('friend_request_decline', () => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const partnerSocket = io.sockets.sockets.get(state.partnerId);
    if (partnerSocket) partnerSocket.emit('friend_declined');
  });

  socket.on('friend_direct_invite', (payload = {}) => {
    const targetKey = String(payload.targetKey || '').trim();
    const state = userState.get(socket.id);
    if (!targetKey || !state) return;
    const targetSid = onlineByClientKey.get(targetKey);
    const targetSocket = targetSid ? io.sockets.sockets.get(targetSid) : null;
    if (!targetSocket || targetSid === socket.id) {
      socket.emit('friend_invite_offline', { targetKey });
      return;
    }
    targetSocket.emit('friend_direct_invite_received', {
      fromKey: state.clientKey || socket.id,
      fromCountry: state.country || ''
    });
    socket.emit('friend_invite_sent', { targetKey });
  });

  socket.on('friend_direct_accept', (payload = {}) => {
    const fromKey = String(payload.fromKey || '').trim();
    const state = userState.get(socket.id);
    const partnerSid = onlineByClientKey.get(fromKey);
    const partnerSocket = partnerSid ? io.sockets.sockets.get(partnerSid) : null;
    const partnerState = partnerSid ? userState.get(partnerSid) : null;
    if (!state || !partnerSocket || !partnerState || partnerSid === socket.id) {
      socket.emit('friend_invite_offline', { targetKey: fromKey });
      return;
    }

    removeFromQueue(socket.id);
    removeFromQueue(partnerSid);
    cancelPendingForSocket(socket.id);
    cancelPendingForSocket(partnerSid);
    leaveCurrentRoom(socket.id, true, 'stranger_left');
    leaveCurrentRoom(partnerSid, true, 'stranger_left');

    const roomId = `friend_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    socket.join(roomId);
    partnerSocket.join(roomId);
    activeRooms.set(roomId, { users: [socket.id, partnerSid], createdAt: Date.now() });

    state.roomId = roomId;
    state.partnerId = partnerSid;
    partnerState.roomId = roomId;
    partnerState.partnerId = socket.id;

    socket.emit('matched', {
      roomId,
      region: state.region,
      partnerCountry: partnerState.country || '',
      sharedInterests: [],
      isFriendChat: true
    });
    partnerSocket.emit('matched', {
      roomId,
      region: partnerState.region,
      partnerCountry: state.country || '',
      sharedInterests: [],
      isFriendChat: true
    });
    broadcastStats();
  });

  const microStep = 3 + Math.floor(Math.random() * 16);
  const microDir = Math.random() < 0.5 ? 1 : -1;
  displayBaseOnline = Math.max(
    DISPLAY_MIN,
    Math.min(DISPLAY_MAX, displayBaseOnline + microDir * microStep)
  );

  socket.emit('stats', { online: getDisplayedOnlineCount() });
  broadcastStats();

  const remainingQuiet = isInQuietZone(clientIp);
  if (remainingQuiet > 0) {
    socket.emit('quiet_zone', { remainingMs: remainingQuiet });
  }

  socket.on('find_stranger', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state) return;

    const quietMs = isInQuietZone(state.ip);
    if (quietMs > 0) {
      socket.emit('quiet_zone', { remainingMs: quietMs });
      return;
    }

    cancelPendingForSocket(socket.id);
    leaveCurrentRoom(socket.id, true, 'stranger_left');
    removeFromQueue(socket.id);

    const region = payload.region === 'global' ? 'global' : 'bd';
    const interests = sanitizeInterests(payload.interests);

    state.region = region;
    state.interests = interests;

    const entry = {
      socketId: socket.id,
      region,
      interests,
      joinedAt: Date.now(),
      lastPartnerId: state.lastPartnerId
    };

    const matched = tryMatch(entry);
    if (!matched) {
      waitingQueue.push(entry);
      socket.emit('searching', { region, interests });
      broadcastStats();
    }
  });

  socket.on('cancel_search', () => {
    removeFromQueue(socket.id);
    socket.emit('search_cancelled');
    broadcastStats();
  });

  socket.on('send_message', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;

    const quietMs = isInQuietZone(state.ip);
    if (quietMs > 0) {
      leaveCurrentRoom(socket.id, true, 'stranger_left');
      socket.emit('quiet_zone', { remainingMs: quietMs });
      return;
    }

    const rawText = typeof payload.text === 'string' ? payload.text : '';
    const text = rawText.trim().slice(0, MAX_MSG_LENGTH);
    if (!text) return;

    const clientMsgId = typeof payload.clientMsgId === 'string' ? payload.clientMsgId.slice(0, 32) : null;

    const now = Date.now();
    state.msgTimestamps = state.msgTimestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (state.msgTimestamps.length >= RATE_LIMIT_MAX_MSGS) {
      socket.emit('system_warning', { code: 'rate_limit', clientMsgId });
      return;
    }
    state.msgTimestamps.push(now);

    const isFlagged = BLOCKED_PATTERNS.some((regex) => regex.test(text));
    if (isFlagged) {
      socket.emit('system_warning', { code: 'profanity', clientMsgId });
      return;
    }

    const partnerSocket = io.sockets.sockets.get(state.partnerId);
    if (!partnerSocket) {
      leaveCurrentRoom(socket.id, false);
      socket.emit('partner_disconnected', { reason: 'stranger_left' });
      return;
    }

    const room = activeRooms.get(state.roomId);
    if (room) {
      room.msgCount = (room.msgCount || 0) + 1;
      if (!Array.isArray(room.recentMessages)) room.recentMessages = [];
      room.recentMessages.push({
        senderSocketId: socket.id,
        senderIp: state.ip,
        text,
        timestamp: now
      });
      if (room.recentMessages.length > MAX_ROOM_BUFFER_MSGS) {
        room.recentMessages.shift();
      }

      const partnerState = userState.get(state.partnerId);
      if (AUTO_FLAG_LINK_RE.test(text)) {
        createAutoReport(room, socket.id, state, partnerState, 'auto_link');
      } else if (AUTO_FLAG_PHONE_RE.test(text)) {
        createAutoReport(room, socket.id, state, partnerState, 'auto_phone');
      } else if (AUTO_FLAG_SOCIAL_RE.test(text)) {
        createAutoReport(room, socket.id, state, partnerState, 'auto_social');
      } else {
        // If this room already has an open auto-report, keep its transcript up to date
        const existingOpen = reportedIncidents.find(
          (r) => r.roomId === state.roomId && r.status === 'open'
        );
        if (existingOpen && existingOpen.messages.length < MAX_ROOM_BUFFER_MSGS) {
          existingOpen.messages.push({
            role: state.ip === existingOpen.reportedIp ? 'reported' : 'reporter',
            text,
            timestamp: now
          });
        }
      }
    }

    let replyTo = null;
    if (payload.replyTo && typeof payload.replyTo === 'object') {
      const rText = String(payload.replyTo.text || '').trim().slice(0, 140);
      if (rText) {
        replyTo = {
          id: String(payload.replyTo.id || '').slice(0, 40),
          sender: payload.replyTo.sender === 'me' ? 'stranger' : 'me',
          text: rText
        };
      }
    }

    const msgId = clientMsgId || `s_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const messageData = { id: msgId, text, timestamp: now, replyTo };
    partnerSocket.emit('receive_message', messageData);
    socket.emit('message_ack', { clientMsgId: msgId, timestamp: now });
  });

  const ALLOWED_REACTIONS = new Set(['❤️', '😂', '😮', '👍', '']);
  socket.on('react_message', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state || !state.roomId || !state.partnerId) return;
    const msgId = String(payload.msgId || '').trim().slice(0, 48);
    const emoji = String(payload.emoji || '').trim();
    if (!msgId || !ALLOWED_REACTIONS.has(emoji)) return;
    const partnerSocket = io.sockets.sockets.get(state.partnerId);
    if (partnerSocket) {
      partnerSocket.emit('message_reaction', { msgId, emoji });
    }
  });

  socket.on('typing', (isTyping) => {
    const state = userState.get(socket.id);
    if (!state || !state.partnerId) return;
    const partnerSocket = io.sockets.sockets.get(state.partnerId);
    if (partnerSocket) partnerSocket.emit('partner_typing', Boolean(isTyping));
  });

  socket.on('leave_chat', () => {
    cancelPendingForSocket(socket.id);
    removeFromQueue(socket.id);
    leaveCurrentRoom(socket.id, true, 'stranger_left');
  });

  socket.on('report_stranger', (payload = {}) => {
    const state = userState.get(socket.id);
    if (!state || !state.partnerId) return;

    const partnerId = state.partnerId;
    const partnerState = userState.get(partnerId);
    const reason = String(payload.reason || 'other').slice(0, 40);
    const room = state.roomId ? activeRooms.get(state.roomId) : null;

    const snapshotMsgs =
      room && Array.isArray(room.recentMessages)
        ? room.recentMessages.map((m) => ({
            role: m.senderSocketId === socket.id ? 'reporter' : 'reported',
            text: m.text,
            timestamp: m.timestamp
          }))
        : [];

    reportedIncidents.unshift({
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source: 'manual',
      roomId: state.roomId || '',
      reason,
      reportedIp: partnerState ? partnerState.ip : 'unknown',
      reportedCountry: (partnerState && partnerState.country) || 'Global',
      reporterIp: state.ip,
      reporterCountry: state.country || 'Global',
      timestamp: Date.now(),
      status: 'open',
      messages: snapshotMsgs
    });
    // Keep up to MAX_MANUAL_REPORTS manual user reports (persisted to disk)
    reportsDirty = true;
    let manualCount = 0;
    for (let i = 0; i < reportedIncidents.length; i++) {
      if (reportedIncidents[i].source === 'manual') {
        manualCount++;
        if (manualCount > MAX_MANUAL_REPORTS) {
          reportedIncidents.splice(i, 1);
          i--;
        }
      }
    }

    if (partnerState) {
      const rec = getModerationRecord(partnerState.ip);
      rec.reports += 1;
      if (rec.reports >= REPORTS_FOR_QUIET_ZONE) {
        rec.quietUntil = Date.now() + QUIET_ZONE_DURATION_MS;
        applyHardBan(partnerState.ip, partnerState.deviceId || '', QUIET_ZONE_DURATION_MS);
        const partnerSocket = io.sockets.sockets.get(partnerId);
        if (partnerSocket) {
          partnerSocket.emit('quiet_zone', { remainingMs: QUIET_ZONE_DURATION_MS });
          try { partnerSocket.disconnect(true); } catch {}
        }
      }
    }

    leaveCurrentRoom(socket.id, true, 'reported');
    socket.emit('report_confirmed', { reason });
  });

  socket.on('resume_room', (payload = {}) => {
    const roomId = String(payload.roomId || '').trim().slice(0, 64);
    const state = userState.get(socket.id);
    if (!roomId || !state || state.roomId) return;

    // Case 1: Partner stayed online during a brief network blip
    const pending = pendingReconnects.get(roomId);
    if (pending && pending.partnerSocketId !== socket.id) {
      clearTimeout(pending.timer);
      pendingReconnects.delete(roomId);
      const partnerSocket = io.sockets.sockets.get(pending.partnerSocketId);
      const partnerState = userState.get(pending.partnerSocketId);
      const partnerBusy =
        !partnerState ||
        Boolean(partnerState.roomId) ||
        waitingQueue.some((e) => e.socketId === pending.partnerSocketId);
      if (partnerSocket && partnerState && !partnerBusy) {
        const snap = pending.roomSnapshot;
        const restoredMsgs = snap && Array.isArray(snap.recentMessages) ? snap.recentMessages : [];
        if (pending.disconnectedSocketId) {
          for (const m of restoredMsgs) {
            if (m.senderSocketId === pending.disconnectedSocketId) {
              m.senderSocketId = socket.id;
            }
          }
        }
        socket.join(roomId);
        partnerSocket.join(roomId);
        activeRooms.set(roomId, {
          users: [socket.id, partnerSocket.id],
          createdAt: snap ? snap.createdAt : Date.now(),
          msgCount: snap ? snap.msgCount : 0,
          recentMessages: restoredMsgs
        });
        state.roomId = roomId;
        state.partnerId = partnerSocket.id;
        partnerState.roomId = roomId;
        partnerState.partnerId = socket.id;
        socket.emit('room_resumed', { roomId, partnerCountry: partnerState.country || '' });
        partnerSocket.emit('room_resumed', { roomId, partnerCountry: state.country || '' });
        broadcastStats();
        return;
      }
      socket.emit('partner_disconnected', { reason: 'stranger_left' });
      return;
    }

    // Case 2: Both users reconnecting after a server restart/deploy
    const waiting = resumeWaiting.get(roomId);
    if (waiting && waiting.socketId !== socket.id) {
      clearTimeout(waiting.timer);
      resumeWaiting.delete(roomId);
      const partnerSocket = io.sockets.sockets.get(waiting.socketId);
      const partnerState = userState.get(waiting.socketId);
      const partnerBusy =
        !partnerState ||
        Boolean(partnerState.roomId) ||
        waitingQueue.some((e) => e.socketId === waiting.socketId);
      if (partnerSocket && partnerState && !partnerBusy) {
        socket.join(roomId);
        partnerSocket.join(roomId);
        activeRooms.set(roomId, {
          users: [socket.id, partnerSocket.id],
          createdAt: Date.now(),
          msgCount: 0,
          recentMessages: []
        });
        state.roomId = roomId;
        state.partnerId = partnerSocket.id;
        partnerState.roomId = roomId;
        partnerState.partnerId = socket.id;
        socket.emit('room_resumed', { roomId, partnerCountry: partnerState.country || '' });
        partnerSocket.emit('room_resumed', { roomId, partnerCountry: state.country || '' });
        broadcastStats();
        return;
      }
      socket.emit('partner_disconnected', { reason: 'stranger_left' });
      return;
    }

    // First user back after server restart — wait up to 10s for partner to reconnect
    if (waiting) clearTimeout(waiting.timer);
    const timer = setTimeout(() => {
      const w = resumeWaiting.get(roomId);
      if (w && w.socketId === socket.id) {
        resumeWaiting.delete(roomId);
        const stNow = userState.get(socket.id);
        const inQueue = waitingQueue.some((e) => e.socketId === socket.id);
        if (stNow && !stNow.roomId && !inQueue) {
          socket.emit('partner_disconnected', { reason: 'stranger_left' });
        }
      }
    }, RECONNECT_GRACE_MS);
    resumeWaiting.set(roomId, { socketId: socket.id, timer });
  });

  socket.on('disconnect', () => {
    const state = userState.get(socket.id);
    if (state && state.clientKey && onlineByClientKey.get(state.clientKey) === socket.id) {
      onlineByClientKey.delete(state.clientKey);
    }
    cancelPendingForSocket(socket.id);
    removeFromQueue(socket.id);

    // Grace period for active room so brief network drops don't kill the chat!
    if (state && state.roomId && state.partnerId) {
      const roomId = state.roomId;
      const partnerId = state.partnerId;
      const partnerSocket = io.sockets.sockets.get(partnerId);
      const partnerState = userState.get(partnerId);
      const prevRoom = activeRooms.get(roomId);
      const roomSnapshot = prevRoom
        ? {
            createdAt: prevRoom.createdAt,
            msgCount: prevRoom.msgCount || 0,
            recentMessages: Array.isArray(prevRoom.recentMessages) ? prevRoom.recentMessages : []
          }
        : null;
      activeRooms.delete(roomId);
      if (partnerSocket && partnerState) {
        partnerState.roomId = null;
        partnerState.partnerId = null;
        partnerSocket.emit('partner_reconnecting');

        const existing = pendingReconnects.get(roomId);
        if (existing) clearTimeout(existing.timer);
        const timer = setTimeout(() => {
          const p = pendingReconnects.get(roomId);
          if (p && p.partnerSocketId === partnerId) {
            pendingReconnects.delete(roomId);
            const ps = io.sockets.sockets.get(partnerId);
            const pst = userState.get(partnerId);
            const inQueue = waitingQueue.some((e) => e.socketId === partnerId);
            if (ps && pst && !pst.roomId && !inQueue) {
              ps.leave(roomId);
              ps.emit('partner_disconnected', { reason: 'stranger_left' });
            }
          }
        }, RECONNECT_GRACE_MS);
        pendingReconnects.set(roomId, {
          partnerSocketId: partnerId,
          disconnectedSocketId: socket.id,
          roomSnapshot,
          timer
        });
      }
    }

    userState.delete(socket.id);
    broadcastStats();
  });
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

server.listen(LISTEN_TARGET, () => {
  console.log(`Two Strangers BD server listening on ${LISTEN_TARGET}`);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
