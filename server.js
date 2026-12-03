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

  // Camera (HDMI Capture Card — Zero-Delay) & Session Timer Settings
  cameraMode: 'hdmi',            // 'hdmi' | 'webcam' | 'simulation'
  hdmiResolution: '1080p',       // '1080p' (1920x1080) | '720p' (1280x720) | '4k' (3840x2160)
  hdmiTargetFps: 60,             // Target FPS stream HDMI (60 / 30 fps untuk preview mulus tanpa lag)
  selectedVideoDeviceId: '',     // ID perangkat HDMI Capture Card spesifik (kosong = deteksi otomatis HDMI)
  selectedVideoDeviceLabel: '',  // Nama perangkat HDMI Capture Card yang dipilih Admin
  autoTrimHdmiBars: true,        // Otomatis potong tepi hitam (pillarbox/letterbox) dari output HDMI DSLR
  hdmiZoomPercent: 0,            // Crop/zoom tambahan (0-20%) jika ingin membuang border info tepi layar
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

function normalizeConfig(cfg) {
  const merged = { ...DEFAULT_CONFIG, ...cfg };
  // Migrate legacy USB Mini-B modes ('hybrid' / 'digicam') to 'hdmi'
  if (merged.cameraMode === 'hybrid' || merged.cameraMode === 'digicam' || !merged.cameraMode) {
    merged.cameraMode = 'hdmi';
  }
  delete merged.digicamHost;
  delete merged.digicamCmdPath;
  return merged;
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      const normalized = normalizeConfig(parsed);
      if (parsed.cameraMode === 'hybrid' || parsed.cameraMode === 'digicam') {
        saveConfig(normalized);
      }
      return normalized;
    }
  } catch (err) {
    console.error('Gagal membaca config.json, menggunakan default:', err.message);
  }
  saveConfig(DEFAULT_CONFIG);
  return { ...DEFAULT_CONFIG };
}

function saveConfig(newConfig) {
  try {
    const merged = normalizeConfig(newConfig);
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

// Helper: Classify Windows UVC / Video Capture PnP devices (HDMI Capture Card vs Internal Laptop Webcam)
function isInternalLaptopWebcam(name, instanceId) {
  const desc = String(name || '');
  const id = String(instanceId || '');
  if (/User\s*Facing|Integrated|Internal|Built-?in|Front|Rear|IR\s*Camera|FaceTime|Azurewave|OV9734|Chicony|EasyCamera|TrueVision|Wide\s*Vision/i.test(desc)) {
    return true;
  }
  // Common OEM internal laptop webcam USB Vendor IDs (Quanta, Chicony, AzureWave, Bison, Realtek-cam)
  if (/VID_(0408|04F2|13D3|5986|0BDA)/i.test(id) && !/HDMI|Capture|Cam\s*Link/i.test(desc)) {
    return true;
  }
  return false;
}

function isHdmiCaptureDevice(name, instanceId) {
  const desc = String(name || '');
  const id = String(instanceId || '');
  // Explicit HDMI Capture Card chipsets (MacroSilicon MS2109/MS2130, Elgato, AVerMedia, Ezcap, etc.) & UVC names
  if (/HDMI|Capture|Cam\s*Link|USB\s*Video|USB3\.?0|FHD|Elgato|AVerMedia|Ezcap|Ugreen|Vention|MS2109|MS2130/i.test(desc)) {
    return !isInternalLaptopWebcam(desc, id);
  }
  if (/VID_(534D|345F|0FD9|07CA|1B80|2955|32ED)/i.test(id)) {
    return true;
  }
  // Any external USB UVC camera that is not an internal laptop webcam
  if (/^USB\\/i.test(id) && !isInternalLaptopWebcam(desc, id)) {
    return true;
  }
  return false;
}

function enumPnpClassDevices(className) {
  return new Promise((resolve) => {
    execFile('pnputil.exe', ['/enum-devices', '/connected', '/class', className], { timeout: 3500 }, (err, stdout) => {
      if (err || !stdout) return resolve([]);
      const results = [];
      const blocks = stdout.split(/\r?\n\r?\n/);
      for (const blk of blocks) {
        const idMatch = /Instance ID:\s*(.+)/i.exec(blk);
        const descMatch = /Device Description:\s*(.+)/i.exec(blk);
        if (idMatch && descMatch) {
          const instanceId = idMatch[1].trim();
          const name = descMatch[1].trim();
          results.push({
            name,
            instanceId,
            isHdmiCapture: isHdmiCaptureDevice(name, instanceId),
            isInternalWebcam: isInternalLaptopWebcam(name, instanceId)
          });
        }
      }
      resolve(results);
    });
  });
}

// Check HDMI Capture Card & Video Input status on Windows (No USB Mini-B tethering)
async function checkCameraStatus() {
  const config = loadConfig();
  const [camDevices, imgDevices] = await Promise.all([
    enumPnpClassDevices('Camera'),
    enumPnpClassDevices('Image')
  ]);

  const seen = new Set();
  const allVideoDevices = [];
  for (const dev of [...camDevices, ...imgDevices]) {
    // Ignore scanners/printers in Image class (e.g. EPSON scanner)
    if (/Scanner|EPSON|HP\s*Laser|Canon\s*IJ|Brother|Pixma/i.test(dev.name)) continue;
    const key = dev.instanceId || dev.name;
    if (!seen.has(key)) {
      seen.add(key);
      allVideoDevices.push(dev);
    }
  }

  const hdmiDevices = allVideoDevices.filter((d) => d.isHdmiCapture);

  return {
    connectionType: 'hdmi',
    zeroDelayMode: true,
    hdmiCaptureDetected: hdmiDevices.length > 0,
    cameraName: hdmiDevices[0]?.name || (allVideoDevices[0]?.name || null),
    hdmiDevices,
    videoDevices: allVideoDevices,
    hdmiResolution: config.hdmiResolution || '1080p',
    hdmiTargetFps: config.hdmiTargetFps || 60,
    mode: config.cameraMode || 'hdmi'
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

    // 2. GET /api/camera/status (HDMI Capture Card & UVC Device Status)
    if (pathname === '/api/camera/status' && req.method === 'GET') {
      const status = await checkCameraStatus();
      return sendJson(res, 200, status);
    }

    // 3. POST /api/camera/test-capture (Save test HDMI frame captured in browser with 0ms delay)
    if (pathname === '/api/camera/test-capture' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      if (!body.frameDataUrl) {
        return sendJson(res, 400, { success: false, error: 'Data frame HDMI tidak ditemukan' });
      }
      const filename = `hdmi_test_${Date.now()}.jpg`;
      const targetPath = path.join(CAPTURES_DIR, filename);
      saveDataUrlToFile(body.frameDataUrl, targetPath);
      return sendJson(res, 200, {
        success: true,
        method: 'hdmi-instant-frame',
        imageUrl: `/storage/captures/${filename}`,
        savedPath: targetPath,
        width: body.width || 1920,
        height: body.height || 1080,
        captureMs: body.captureMs || 0
      });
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
    body { margin:0; font-family: system-ui, sans-serif; background:#f5ede2; color:#2c1d13; display:flex; flex-direction:column; align-items:center; padding:24px; }
    .card { max-width:440px; width:100%; background:#fbf7f1; border:1px solid #d6c3ad; border-radius:18px; padding:22px; text-align:center; box-shadow:0 16px 36px rgba(44,29,19,0.16); }
    img { max-width:100%; border-radius:8px; margin:16px 0; box-shadow:0 8px 24px rgba(44,29,19,0.18); }
    .btn { display:inline-block; background:#6b4226; color:#fbf7f1; text-decoration:none; font-weight:700; padding:13px 26px; border-radius:10px; margin-top:10px; }
    .poses { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; margin-top:16px; }
  </style>
</head>
<body>
  <div class="card">
    <h2 style="margin:0 0 4px 0;">${config.studioName}</h2>
    <p style="margin:0;color:#7c604c;font-size:14px;">ID Sesi: ${meta.sessionId}</p>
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
  console.log('==========================================================');
  console.log('  PHOTOBOX STUDIO SERVER AKTIF (MODE HDMI TANPA DELAY)');
  console.log('==========================================================');
  console.log(`  Lokal Kiosk URL : http://localhost:${PORT}`);
  console.log(`  Wi-Fi LAN URL   : http://${localIp}:${PORT}`);
  console.log(`  Mode Kamera     : HDMI Capture Card (Zero-Delay 1080p)`);
  console.log(`  Folder Foto     : ${SESSIONS_DIR}`);
  console.log('==========================================================');

  if (process.argv.includes('--kiosk')) {
    const url = `http://localhost:${PORT}`;
    exec(`start "" chrome --app="${url}" --start-fullscreen || start "" msedge --app="${url}" --start-fullscreen || start "" "${url}"`);
  }
});

