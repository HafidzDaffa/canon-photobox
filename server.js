const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec, execFile, spawn } = require('child_process');
const os = require('os');

const PORT = process.env.PORT || 3030;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const STORAGE_DIR = path.join(ROOT_DIR, 'storage');
const SESSIONS_DIR = path.join(STORAGE_DIR, 'sessions');
const CAPTURES_DIR = path.join(STORAGE_DIR, 'captures');
const TEMPLATES_DIR = path.join(STORAGE_DIR, 'templates');
const CONFIG_FILE = path.join(STORAGE_DIR, 'config.json');

// Ensure storage directories exist
[STORAGE_DIR, SESSIONS_DIR, CAPTURES_DIR, TEMPLATES_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Default Admin Configuration
const DEFAULT_CONFIG = {
  studioName: 'PHOTOBOX STUDIO',
  eventSubtitle: 'Capture Your Best Moments',
  adminPin: '1234',

  // Print Settings (Admin Configurable)
  defaultPrintCount: 1,          // 1 lembar 4R = 2 kertas Photostrip (5x15cm) isi 6 foto berbeda
  allowUserChangePrintCount: true, // Apakah user boleh mengubah jumlah print di layar akhir
  maxPrintCount: 6,              // Batas maksimal print jika user diizinkan memilih
  autoPrintOnFinish: false,      // Langsung cetak saat klik selesai atau konfirmasi dulu
  selectedPrinter: 'Default',    // Nama printer Windows ("Default" = printer utama Windows)
  silentPrint: true,             // Cetak langsung dari server Windows tanpa dialog browser
  paperSize: '4R',               // Kertas 4R (10x15 cm) berisi 2 Photostrip (5x15 cm / 2x6 inci)
  duplicateStripOn4R: true,      // Cetak 2 strip (5x15 cm) berdampingan di 1 lembar kertas 4R

  // Camera & Session Timer Settings
  cameraMode: 'hybrid',          // 'digicam' | 'webcam' | 'hybrid' | 'simulation'
  digicamHost: 'http://127.0.0.1:5513',
  digicamCmdPath: 'C:\\Program Files (x86)\\digiCamControl\\CameraControlCmd.exe',
  sessionDurationMinutes: 6,     // Durasi waktu sesi pemotretan (6 menit, bebas retake tanpa batas jumlah)
  reviewDurationSeconds: 5,      // Durasi tampil preview foto besar setelah tiap jepretan
  countdownSeconds: 5,           // Durasi hitung mundur per jepretan (5 detik agar user siap-siap)
  delayBetweenPosesMs: 1500,     // Jeda antar jepretan (ms)
  mirrorLiveView: true,          // Cerminkan live preview seperti kaca
  allowRetake: true,             // Izinkan foto ulang (retake) tanpa batas selama waktu 6 menit masih ada
  maxRetakes: 999,               // Tidak ada batas maksimal jepretan (menggunakan batas waktu 6 menit)
  enableFlashEffect: true,       // Efek blitz layar putih saat jepret
  enableSoundEffects: true,      // Suara beep countdown & shutter kamera

  // Output & Sharing
  saveRawPoses: true,            // Simpan foto mentah tiap pose
  enableQrDownload: true,        // Tampilkan QR Code untuk unduh softcopy via Wi-Fi lokal
  footerWatermark: 'Photobox Studio'
};

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch (err) {
    console.error('Gagal membaca config.json, menggunakan default:', err.message);
  }
  saveConfig(DEFAULT_CONFIG);
  return { ...DEFAULT_CONFIG };
}

function saveConfig(newConfig) {
  try {
    const merged = { ...DEFAULT_CONFIG, ...newConfig };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2), 'utf8');
    return merged;
  } catch (err) {
    console.error('Gagal menyimpan config.json:', err.message);
    return newConfig;
  }
}

function loadCustomTemplates() {
  const metaFile = path.join(TEMPLATES_DIR, 'custom_templates.json');
  try {
    if (fs.existsSync(metaFile)) {
      const raw = fs.readFileSync(metaFile, 'utf8').replace(/^\uFEFF/, '');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Gagal memuat custom templates:', e.message);
  }
  return [];
}

function saveCustomTemplates(list) {
  const metaFile = path.join(TEMPLATES_DIR, 'custom_templates.json');
  fs.writeFileSync(metaFile, JSON.stringify(list, null, 2), 'utf8');
}

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

// Helper: HTTP GET to digiCamControl local server
function httpGetBuffer(urlStr, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const req = http.get(urlStr, { timeout: timeoutMs }, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 400) {
        return reject(new Error(`HTTP status ${res.statusCode}`));
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ buffer: Buffer.concat(chunks), headers: res.headers }));
    });
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
    req.on('error', reject);
  });
}

// Helper: Resolve active digiCamControl Webserver URL & Session Folder
function getDigicamCandidates(config) {
  const candidates = new Set([
    config.digicamHost || 'http://127.0.0.1:5513',
    'http://localhost:5513',
    'http://127.0.0.1:5513',
    `http://${getLocalIpAddress()}:5513`
  ]);
  try {
    const dccSettingsPath = 'C:\\ProgramData\\digiCamControl\\settings.json';
    if (fs.existsSync(dccSettingsPath)) {
      const dccSettings = JSON.parse(fs.readFileSync(dccSettingsPath, 'utf8').replace(/^\uFEFF/, ''));
      if (dccSettings.Webaddress) candidates.add(dccSettings.Webaddress.replace(/\/$/, ''));
      if (Array.isArray(dccSettings.AvaiableWebAddresses)) {
        dccSettings.AvaiableWebAddresses.forEach((u) => u && candidates.add(u.replace(/\/$/, '')));
      }
    }
  } catch (_) {}
  return [...candidates];
}

function getDigicamSessionFolder() {
  try {
    const sessPath = 'C:\\ProgramData\\digiCamControl\\Sessions\\Session1.json';
    if (fs.existsSync(sessPath)) {
      const sess = JSON.parse(fs.readFileSync(sessPath, 'utf8').replace(/^\uFEFF/, ''));
      if (sess.Folder && fs.existsSync(sess.Folder)) return sess.Folder;
    }
  } catch (_) {}
  const fallback = path.join(os.homedir(), 'OneDrive', 'Pictures', 'digiCamControl', 'Session1');
  if (fs.existsSync(fallback)) return fallback;
  return null;
}

let activeDigicamHost = null;
let liveViewShowSent = false;
let eosWorkerProc = null;
let eosWorkerStarting = false;

const EOS_LIVE_FILE = path.join(CAPTURES_DIR, 'liveview_latest.jpg');
const EOS_STATUS_FILE = path.join(CAPTURES_DIR, 'eos_status.json');
const EOS_REQ_FILE = path.join(CAPTURES_DIR, 'capture_req.txt');
const EOS_RES_FILE = path.join(CAPTURES_DIR, 'capture_res.txt');

function ensureCanonEosWorker() {
  if (eosWorkerProc || eosWorkerStarting) return;
  const ps32 = 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe';
  const workerScript = path.join(ROOT_DIR, 'scripts', 'canon-eos-worker.ps1');
  if (!fs.existsSync(ps32) || !fs.existsSync(workerScript)) return;

  eosWorkerStarting = true;
  try {
    const child = spawn(
      ps32,
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', workerScript, '-CapturesDir', CAPTURES_DIR],
      {
        cwd: ROOT_DIR,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      }
    );
    eosWorkerProc = child;
    eosWorkerStarting = false;

    child.stdout.on('data', (d) => {
      const msg = d.toString().trim();
      if (msg) console.log('[EOS-Worker]', msg);
    });
    child.stderr.on('data', (d) => {
      const msg = d.toString().trim();
      if (msg) console.warn('[EOS-Worker Warn]', msg);
    });
    child.on('exit', () => {
      eosWorkerProc = null;
      eosWorkerStarting = false;
    });
  } catch (err) {
    console.error('Gagal menjalankan EOS worker:', err.message);
    eosWorkerProc = null;
    eosWorkerStarting = false;
  }
}

function getEosWorkerStatus() {
  try {
    if (fs.existsSync(EOS_STATUS_FILE)) {
      const raw = fs.readFileSync(EOS_STATUS_FILE, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      const camName = String(parsed.cameraName || '').toLowerCase();
      // Reject if an older worker instance accidentally attached to the laptop's internal webcam
      if (camName.includes('azurewave') || camName.includes('ov9734') || camName.includes('webcam')) {
        if (eosWorkerProc) {
          try { eosWorkerProc.kill(); } catch (_) {}
          eosWorkerProc = null;
        }
        return { connected: false, isFresh: false };
      }
      const isFresh = (Date.now() - (parsed.updatedAt || 0)) < 15000;
      return { ...parsed, isFresh };
    }
  } catch (_) {}
  return { connected: false, isFresh: false };
}

async function findWorkingDigicamHost(config) {
  const list = activeDigicamHost
    ? [activeDigicamHost, ...getDigicamCandidates(config).filter((x) => x !== activeDigicamHost)]
    : getDigicamCandidates(config);
  for (const host of list) {
    try {
      await httpGetBuffer(`${host}/`, 900);
      activeDigicamHost = host;
      return host;
    } catch (_) {}
  }
  activeDigicamHost = null;
  return null;
}

// Check Canon 750D USB & EOS Worker / digiCamControl status
async function checkCameraStatus() {
  const config = loadConfig();
  ensureCanonEosWorker();

  const status = {
    digicamWebServer: false,
    eosWorkerActive: false,
    digicamCliInstalled: fs.existsSync(config.digicamCmdPath),
    usbCanonDetected: false,
    cameraName: null,
    liveViewUrl: '/api/camera/liveview',
    mode: config.cameraMode
  };

  // 1. Check USB PnP devices on Windows using pnputil (works without CIM/WMI restrictions)
  await new Promise((resolve) => {
    exec('pnputil /enum-devices /connected', { timeout: 4000 }, (err, stdout) => {
      if (!err && stdout) {
        const blocks = stdout.split(/\r?\n\r?\n/);
        for (const blk of blocks) {
          if (/VID_04A9|Canon|750D|EOS/i.test(blk)) {
            status.usbCanonDetected = true;
            const descMatch = /Device Description:\s*(.+)/i.exec(blk);
            status.cameraName = descMatch ? descMatch[1].trim() : 'Kamera Studio USB';
            break;
          }
        }
      }
      resolve();
    });
  });

  // 2. Check our 32-bit Canon EOS LiveView & Shutter Worker
  const eosState = getEosWorkerStatus();
  if (eosState.connected && eosState.isFresh) {
    status.eosWorkerActive = true;
    status.usbCanonDetected = true;
    status.digicamWebServer = true;
    if (!status.cameraName) {
      status.cameraName = 'Kamera Studio DSLR';
    }
  } else if (fs.existsSync(EOS_LIVE_FILE)) {
    try {
      const st = fs.statSync(EOS_LIVE_FILE);
      if (Date.now() - st.mtimeMs < 10000 && st.size > 1000) {
        status.eosWorkerActive = true;
        status.usbCanonDetected = true;
        status.digicamWebServer = true;
      }
    } catch (_) {}
  }

  // 3. Fallback: Check digiCamControl HTTP Webserver across candidate addresses
  if (!status.eosWorkerActive) {
    const workingHost = await findWorkingDigicamHost(config);
    if (workingHost) {
      status.digicamWebServer = true;
      if (!status.cameraName) {
        status.cameraName = 'Kamera Studio (digiCamControl Aktif)';
      }
    }
  }

  return status;
}

// Helper: Find newest JPG in digiCamControl Session folder created after `sinceMs`
function getNewestSessionPhoto(sinceMs) {
  const folder = getDigicamSessionFolder();
  if (!folder || !fs.existsSync(folder)) return null;
  try {
    const files = fs.readdirSync(folder)
      .filter((f) => /\.(jpg|jpeg)$/i.test(f))
      .map((f) => {
        const full = path.join(folder, f);
        const stat = fs.statSync(full);
        return { full, mtimeMs: stat.mtimeMs, size: stat.size };
      })
      .filter((item) => item.mtimeMs >= sinceMs - 2000 && item.size > 5000)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    return files.length > 0 ? files[0].full : null;
  } catch (_) {
    return null;
  }
}

// Trigger Canon 750D Shutter via Canon EOS Worker, digiCamControl HTTP, RemoteCmd, or CLI
async function triggerCanonShutter() {
  const config = loadConfig();
  const timestamp = Date.now();
  const filename = `canon750d_${timestamp}.jpg`;
  const targetPath = path.join(CAPTURES_DIR, filename);
  const remoteCmdPath = 'C:\\Program Files (x86)\\digiCamControl\\CameraControlRemoteCmd.exe';

  ensureCanonEosWorker();

  // Method 0: Direct 32-bit Canon EOS Worker (CameraControl.Devices.dll / EDSDK)
  const eosState = getEosWorkerStatus();
  const hasRecentLiveFile = fs.existsSync(EOS_LIVE_FILE) && (Date.now() - fs.statSync(EOS_LIVE_FILE).mtimeMs < 15000);
  if ((eosState.connected && eosState.isFresh) || hasRecentLiveFile) {
    try {
      if (fs.existsSync(EOS_RES_FILE)) {
        try { fs.unlinkSync(EOS_RES_FILE); } catch (_) {}
      }
      fs.writeFileSync(EOS_REQ_FILE, String(timestamp), 'utf8');

      for (let i = 0; i < 85; i++) {
        await new Promise((r) => setTimeout(r, 100));
        if (fs.existsSync(EOS_RES_FILE)) {
          const resText = fs.readFileSync(EOS_RES_FILE, 'utf8').trim();
          try { fs.unlinkSync(EOS_RES_FILE); } catch (_) {}
          if (resText.startsWith('OK:')) {
            const capFile = resText.slice(3).trim();
            return {
              success: true,
              method: 'canon-eos-sdk',
              imageUrl: `/storage/captures/${capFile}`
            };
          }
          break;
        }
      }

      // If shutter AF timed out in indoor lighting, grab the latest LiveView frame immediately
      if (fs.existsSync(EOS_LIVE_FILE)) {
        fs.copyFileSync(EOS_LIVE_FILE, targetPath);
        return {
          success: true,
          method: 'canon-eos-liveframe',
          imageUrl: `/storage/captures/${filename}`
        };
      }
    } catch (_) {}
  }

  // Method A: digiCamControl HTTP WebServer (Port 5513)
  const host = await findWorkingDigicamHost(config);
  if (host) {
    try {
      await httpGetBuffer(`${host}/?CMD=Capture`, 8000);
      // Wait for DSLR mirror shutter & USB transfer to complete
      for (let attempt = 0; attempt < 10; attempt++) {
        await new Promise((r) => setTimeout(r, 450));
        const newestFile = getNewestSessionPhoto(timestamp);
        if (newestFile) {
          fs.copyFileSync(newestFile, targetPath);
          return {
            success: true,
            method: 'digicam-session-file',
            imageUrl: `/storage/captures/${filename}`
          };
        }
      }
      // Fallback 1: Fetch /preview.jpg from digiCamControl WebServer
      try {
        const { buffer } = await httpGetBuffer(`${host}/preview.jpg`, 4000);
        if (buffer && buffer.length > 2000) {
          fs.writeFileSync(targetPath, buffer);
          return {
            success: true,
            method: 'digicam-preview-http',
            imageUrl: `/storage/captures/${filename}`
          };
        }
      } catch (_) {}

      // Fallback 2: Fetch /liveview.jpg from digiCamControl WebServer
      try {
        const { buffer } = await httpGetBuffer(`${host}/liveview.jpg`, 3000);
        if (buffer && buffer.length > 2000) {
          fs.writeFileSync(targetPath, buffer);
          return {
            success: true,
            method: 'digicam-liveview-http',
            imageUrl: `/storage/captures/${filename}`
          };
        }
      } catch (_) {}
    } catch (_) {}
  }

  // Method B: CameraControlRemoteCmd.exe (Named Pipe to running digiCamControl GUI)
  if (fs.existsSync(remoteCmdPath)) {
    const pipeRes = await new Promise((resolve) => {
      execFile(
        remoteCmdPath,
        ['/clean', '/c', 'capture'],
        { timeout: 10000 },
        async (err) => {
          if (!err) {
            for (let attempt = 0; attempt < 8; attempt++) {
              await new Promise((r) => setTimeout(r, 450));
              const newestFile = getNewestSessionPhoto(timestamp);
              if (newestFile) {
                fs.copyFileSync(newestFile, targetPath);
                return resolve({
                  success: true,
                  method: 'digicam-remote-pipe',
                  imageUrl: `/storage/captures/${filename}`
                });
              }
            }
          }
          resolve(null);
        }
      );
    });
    if (pipeRes) return pipeRes;
  }

  // Method C: Standalone CameraControlCmd.exe CLI
  if (fs.existsSync(config.digicamCmdPath)) {
    return new Promise((resolve) => {
      execFile(
        config.digicamCmdPath,
        ['/filename', targetPath, '/capture'],
        { timeout: 12000 },
        (err) => {
          if (!err && fs.existsSync(targetPath)) {
            return resolve({
              success: true,
              method: 'digicam-cli',
              imageUrl: `/storage/captures/${filename}`
            });
          }
          resolve({
            success: false,
            error: 'Kamera belum merespons lewat digiCamControl.'
          });
        }
      );
    });
  }

  return {
    success: false,
    error: 'Kamera belum terdeteksi di USB atau digiCamControl belum terhubung ke kamera.'
  };
}

// Get Installed Windows Printers using .NET System.Drawing.Printing.PrinterSettings
function getWindowsPrinters() {
  return new Promise((resolve) => {
    const scriptPath = path.join(ROOT_DIR, 'scripts', 'list-printers.ps1');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      { timeout: 8000 },
      (err, stdout) => {
        if (err || !stdout || !stdout.trim()) {
          return resolve([{ Name: 'Default', PrinterStatus: 'Normal', Default: true }]);
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          const list = Array.isArray(parsed) ? parsed : [parsed];
          resolve(list);
        } catch (_) {
          resolve([{ Name: 'Default', PrinterStatus: 'Normal', Default: true }]);
        }
      }
    );
  });
}

// Print Image Directly on Windows using scripts/print-photo.ps1
function printImageWindows(imagePath, printerName, copies = 1, paperSize = '4R') {
  return new Promise((resolve) => {
    const scriptPath = path.join(ROOT_DIR, 'scripts', 'print-photo.ps1');
    const numCopies = Math.max(1, Math.min(20, parseInt(copies, 10) || 1));
    const targetPrinter = printerName || 'Default';

    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        scriptPath,
        '-ImagePath',
        imagePath,
        '-PrinterName',
        targetPrinter,
        '-Copies',
        String(numCopies),
        '-PaperSize',
        paperSize || '4R'
      ],
      { timeout: 45000 },
      (err, stdout, stderr) => {
        if (err) {
          console.error('Print Error:', stderr || err.message);
          return resolve({
            success: false,
            error: (stderr || err.message || 'Gagal mengirim dokumen ke printer').trim()
          });
        }
        resolve({
          success: true,
          copies: numCopies,
          printer: targetPrinter,
          output: (stdout || '').trim()
        });
      }
    );
  });
}

// Parse JSON request body (supports large base64 images up to 50MB)
function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    const MAX_BYTES = 50 * 1024 * 1024;
    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BYTES) {
        req.destroy();
        return reject(new Error('Payload terlalu besar (maks 50MB)'));
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const str = Buffer.concat(chunks).toString('utf8');
        resolve(str ? JSON.parse(str) : {});
      } catch (e) {
        reject(new Error('Format JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function serveStaticFile(res, filePath) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 File Tidak Ditemukan');
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

// Save DataURL image to disk
function saveDataUrlToFile(dataUrl, destPath) {
  const matches = /^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/.exec(dataUrl);
  if (!matches) {
    throw new Error('DataURL gambar tidak valid');
  }
  const buffer = Buffer.from(matches[2], 'base64');
  fs.writeFileSync(destPath, buffer);
  return buffer.length;
}

// Create HTTP Server
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  try {
    // 1. GET / POST /api/config
    if (pathname === '/api/config' && req.method === 'GET') {
      const config = loadConfig();
      return sendJson(res, 200, {
        config,
        serverInfo: {
          localIp: getLocalIpAddress(),
          port: PORT,
          storagePath: SESSIONS_DIR
        }
      });
    }

    if (pathname === '/api/config' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const updated = saveConfig(body);
      return sendJson(res, 200, { success: true, config: updated });
    }

    // 2. GET /api/camera/status
    if (pathname === '/api/camera/status' && req.method === 'GET') {
      const status = await checkCameraStatus();
      return sendJson(res, 200, status);
    }

    // 3. GET /api/camera/liveview (Direct Canon EOS Worker frame or Proxy from digiCamControl)
    if (pathname === '/api/camera/liveview' && req.method === 'GET') {
      ensureCanonEosWorker();

      // Primary: Serve latest LiveView JPEG streamed by canon-eos-worker.ps1
      if (fs.existsSync(EOS_LIVE_FILE)) {
        try {
          const stat = fs.statSync(EOS_LIVE_FILE);
          if (stat.size > 500 && (Date.now() - stat.mtimeMs < 12000)) {
            const buf = fs.readFileSync(EOS_LIVE_FILE);
            if (buf && buf.length > 500) {
              res.writeHead(200, {
                'Content-Type': 'image/jpeg',
                'Cache-Control': 'no-store, no-cache, must-revalidate'
              });
              return res.end(buf);
            }
          }
        } catch (_) {}
      }

      const config = loadConfig();
      const host = await findWorkingDigicamHost(config);
      if (!host) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Menyiapkan sensor LiveView Kamera Studio...' }));
      }
      try {
        if (!liveViewShowSent) {
          liveViewShowSent = true;
          httpGetBuffer(`${host}/?CMD=LiveViewWnd_Show`, 1500).catch(() => {});
        }
        const { buffer } = await httpGetBuffer(`${host}/liveview.jpg`, 2000);
        if (!buffer || buffer.length < 500) {
          httpGetBuffer(`${host}/?CMD=LiveViewWnd_Show`, 1500).catch(() => {});
          throw new Error('Frame LiveView kosong');
        }
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'no-store, no-cache, must-revalidate'
        });
        return res.end(buffer);
      } catch (err) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'LiveView Kamera Studio sedang pemanasan' }));
      }
    }

    // 4. POST /api/camera/capture (Trigger Canon 750D shutter)
    if (pathname === '/api/camera/capture' && req.method === 'POST') {
      const result = await triggerCanonShutter();
      return sendJson(res, result.success ? 200 : 503, result);
    }

    // 5. GET /api/printers & POST /api/printers/test
    if (pathname === '/api/printers' && req.method === 'GET') {
      const printers = await getWindowsPrinters();
      return sendJson(res, 200, { printers });
    }

    if (pathname === '/api/printers/test' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const config = loadConfig();
      const targetPrinter = body.printerName || config.selectedPrinter || 'Default';
      const testImg = path.join(TEMPLATES_DIR, 'png_strip3_wedding_gold.png');
      if (!fs.existsSync(testImg)) {
        return sendJson(res, 404, { success: false, error: 'File tes cetak tidak ditemukan' });
      }
      const printResult = await printImageWindows(testImg, targetPrinter, 1, config.paperSize || '4R');
      return sendJson(res, printResult.success ? 200 : 500, printResult);
    }

    // 6. GET / POST / DELETE /api/templates (Custom Frame Overlay PNGs)
    if (pathname === '/api/templates' && req.method === 'GET') {
      return sendJson(res, 200, { customTemplates: loadCustomTemplates() });
    }

    if (pathname === '/api/templates/rebuild' && req.method === 'POST') {
      const genScript = path.join(ROOT_DIR, 'scripts', 'generate-templates.ps1');
      await new Promise((resolve) => {
        execFile(
          'powershell.exe',
          ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', genScript],
          { timeout: 25000 },
          () => resolve()
        );
      });
      return sendJson(res, 200, { success: true, customTemplates: loadCustomTemplates() });
    }

    if (pathname === '/api/templates' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      if (!body.name || !body.overlayDataUrl) {
        return sendJson(res, 400, { error: 'Nama template dan file PNG wajib diisi' });
      }
      const id = `custom_${Date.now()}`;
      const filename = `${id}.png`;
      const filePath = path.join(TEMPLATES_DIR, filename);
      saveDataUrlToFile(body.overlayDataUrl, filePath);

      const list = loadCustomTemplates();
      const newTpl = {
        id,
        name: body.name,
        category: body.category || 'Custom Admin',
        layoutId: body.layoutId || 'strip-3',
        overlayUrl: `/storage/templates/${filename}`,
        bgColor: body.bgColor || '#ffffff',
        textColor: body.textColor || '#1e293b',
        createdAt: new Date().toISOString()
      };
      list.unshift(newTpl);
      saveCustomTemplates(list);
      return sendJson(res, 200, { success: true, template: newTpl, customTemplates: list });
    }

    if (pathname.startsWith('/api/templates/') && req.method === 'DELETE') {
      const tplId = pathname.replace('/api/templates/', '');
      let list = loadCustomTemplates();
      const found = list.find((t) => t.id === tplId);
      if (found && found.overlayUrl) {
        const fp = path.join(ROOT_DIR, found.overlayUrl.replace(/^\//, ''));
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      }
      list = list.filter((t) => t.id !== tplId);
      saveCustomTemplates(list);
      return sendJson(res, 200, { success: true, customTemplates: list });
    }

    // 7. POST /api/session/save-and-print
    if (pathname === '/api/session/save-and-print' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const config = loadConfig();
      const dateFolder = new Date().toISOString().slice(0, 10);
      const sessionId = `PB-${Date.now().toString(36).toUpperCase()}`;
      const sessionDir = path.join(SESSIONS_DIR, dateFolder, sessionId);
      fs.mkdirSync(sessionDir, { recursive: true });

      // Save final composite photo
      const finalFileName = `${sessionId}_FINAL.png`;
      const finalFilePath = path.join(sessionDir, finalFileName);
      saveDataUrlToFile(body.compositeDataUrl, finalFilePath);

      // Save print sheet (e.g. duplicated strip on 4R if provided)
      let printFilePath = finalFilePath;
      if (body.printSheetDataUrl) {
        const sheetFileName = `${sessionId}_PRINT_SHEET.png`;
        printFilePath = path.join(sessionDir, sheetFileName);
        saveDataUrlToFile(body.printSheetDataUrl, printFilePath);
      }

      // Save raw poses if enabled
      const savedPoses = [];
      if (config.saveRawPoses && Array.isArray(body.rawPoses)) {
        body.rawPoses.forEach((poseDataUrl, idx) => {
          if (poseDataUrl && poseDataUrl.startsWith('data:image/')) {
            const poseName = `pose_${idx + 1}.jpg`;
            const posePath = path.join(sessionDir, poseName);
            saveDataUrlToFile(poseDataUrl, posePath);
            savedPoses.push(`/storage/sessions/${dateFolder}/${sessionId}/${poseName}`);
          }
        });
      }

      // Determine print copies based on Admin config
      let requestedCopies = parseInt(body.copies, 10);
      if (isNaN(requestedCopies) || requestedCopies < 0) {
        requestedCopies = config.defaultPrintCount;
      }
      if (!config.allowUserChangePrintCount) {
        requestedCopies = config.defaultPrintCount;
      } else {
        requestedCopies = Math.min(requestedCopies, config.maxPrintCount || 10);
      }

      // Save session metadata
      const meta = {
        sessionId,
        dateFolder,
        createdAt: new Date().toISOString(),
        templateId: body.templateId || 'default',
        templateName: body.templateName || 'Standard',
        layoutId: body.layoutId || 'strip-3',
        copiesPrinted: body.doPrint ? requestedCopies : 0,
        finalImageUrl: `/storage/sessions/${dateFolder}/${sessionId}/${finalFileName}`,
        poses: savedPoses
      };
      fs.writeFileSync(path.join(sessionDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');

      // Trigger Windows Silent Print if requested and silentPrint is active
      let printResult = { skipped: true };
      if (body.doPrint && requestedCopies > 0 && config.silentPrint) {
        printResult = await printImageWindows(
          printFilePath,
          config.selectedPrinter,
          requestedCopies,
          config.paperSize || '4R'
        );
      }

      const localIp = getLocalIpAddress();
      const downloadUrl = `http://${localIp}:${PORT}/download/${dateFolder}/${sessionId}`;

      return sendJson(res, 200, {
        success: true,
        session: meta,
        printResult,
        copies: requestedCopies,
        downloadUrl,
        savedPath: sessionDir
      });
    }

    // 8. POST /api/session/reprint (Admin Reprint)
    if (pathname === '/api/session/reprint' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const config = loadConfig();
      const relPath = (body.imageUrl || '').replace(/^\//, '');
      const fullPath = path.join(ROOT_DIR, relPath);
      if (!fs.existsSync(fullPath)) {
        return sendJson(res, 404, { error: 'File foto tidak ditemukan di penyimpanan' });
      }
      const copies = Math.max(1, parseInt(body.copies, 10) || config.defaultPrintCount || 1);
      const printResult = await printImageWindows(fullPath, config.selectedPrinter, copies, config.paperSize || '4R');
      return sendJson(res, 200, { success: printResult.success, printResult });
    }

    // 9. GET /api/sessions (Admin Gallery & Stats)
    if (pathname === '/api/sessions' && req.method === 'GET') {
      const sessions = [];
      let totalPrintedToday = 0;
      const todayStr = new Date().toISOString().slice(0, 10);

      if (fs.existsSync(SESSIONS_DIR)) {
        const dateDirs = fs.readdirSync(SESSIONS_DIR).sort().reverse();
        for (const dDir of dateDirs) {
          const fullDateDir = path.join(SESSIONS_DIR, dDir);
          if (!fs.statSync(fullDateDir).isDirectory()) continue;
          const sessDirs = fs.readdirSync(fullDateDir).sort().reverse();
          for (const sDir of sessDirs) {
            const metaPath = path.join(fullDateDir, sDir, 'meta.json');
            if (fs.existsSync(metaPath)) {
              try {
                const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
                if (dDir === todayStr) {
                  totalPrintedToday += (m.copiesPrinted || 0);
                }
                if (sessions.length < 40) {
                  sessions.push(m);
                }
              } catch (_) {}
            }
          }
        }
      }

      return sendJson(res, 200, {
        sessions,
        stats: {
          totalSessionsLoaded: sessions.length,
          totalPrintedToday
        }
      });
    }

    // 10. Mobile QR Download Page (/download/:date/:sessionId)
    if (pathname.startsWith('/download/') && req.method === 'GET') {
      const parts = pathname.split('/').filter(Boolean);
      const dateFolder = parts[1];
      const sessionId = parts[2];
      const metaPath = path.join(SESSIONS_DIR, dateFolder || '', sessionId || '', 'meta.json');
      if (!fs.existsSync(metaPath)) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end('<h2>Sesi foto tidak ditemukan</h2>');
      }
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const config = loadConfig();
      const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Unduh Foto - ${config.studioName}</title>
  <style>
    body { margin:0; font-family: system-ui, sans-serif; background:#121417; color:#f3f4f6; display:flex; flex-direction:column; align-items:center; padding:24px; }
    .card { max-width:440px; width:100%; background:#1f242b; border:1px solid #2e3540; border-radius:18px; padding:22px; text-align:center; box-shadow:0 16px 36px rgba(0,0,0,0.45); }
    img { max-width:100%; border-radius:8px; margin:16px 0; box-shadow:0 8px 24px rgba(0,0,0,0.35); }
    .btn { display:inline-block; background:#f97316; color:#fff; text-decoration:none; font-weight:700; padding:13px 26px; border-radius:10px; margin-top:10px; }
    .poses { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; margin-top:16px; }
  </style>
</head>
<body>
  <div class="card">
    <h2 style="margin:0 0 4px 0;">${config.studioName}</h2>
    <p style="margin:0;color:#94a3b8;font-size:14px;">ID Sesi: ${meta.sessionId}</p>
    <img src="${meta.finalImageUrl}" alt="Hasil Photobox" />
    <div>
      <a class="btn" href="${meta.finalImageUrl}" download="${meta.sessionId}.png">Unduh Foto Bingkai</a>
    </div>
    ${meta.poses && meta.poses.length ? `<h4 style="margin:24px 0 8px;">Foto Mentah (Original)</h4><div class="poses">${meta.poses.map((p, i) => `<a href="${p}" download="${meta.sessionId}_pose${i + 1}.jpg"><img src="${p}" style="margin:0;" /></a>`).join('')}</div>` : ''}
  </div>
</body>
</html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }

    // 11. Serve Storage Files (/storage/...)
    if (pathname.startsWith('/storage/')) {
      const rel = pathname.replace(/^\/storage\//, '');
      const safePath = path.normalize(path.join(STORAGE_DIR, rel));
      if (!safePath.startsWith(STORAGE_DIR)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      return serveStaticFile(res, safePath);
    }

    // 12. Serve Frontend Static Files (/public/...)
    let staticTarget = pathname === '/' ? '/index.html' : pathname;
    const safePublicPath = path.normalize(path.join(PUBLIC_DIR, staticTarget));
    if (!safePublicPath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    return serveStaticFile(res, safePublicPath);
  } catch (err) {
    console.error('Server Error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const localIp = getLocalIpAddress();
  ensureCanonEosWorker();
  console.log('==========================================================');
  console.log('  PHOTOBOX STUDIO SERVER AKTIF');
  console.log('==========================================================');
  console.log(`  Lokal Kiosk URL : http://localhost:${PORT}`);
  console.log(`  Wi-Fi LAN URL   : http://${localIp}:${PORT}`);
  console.log(`  Folder Foto     : ${SESSIONS_DIR}`);
  console.log('==========================================================');

  if (process.argv.includes('--kiosk')) {
    const url = `http://localhost:${PORT}`;
    exec(`start "" chrome --app="${url}" --start-fullscreen || start "" msedge --app="${url}" --start-fullscreen || start "" "${url}"`);
  }
});

