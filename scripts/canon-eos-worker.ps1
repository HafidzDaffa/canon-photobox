param(
  [string]$CapturesDir = "e:\Project\photobox-canon\storage\captures",
  [switch]$CompileOnly
)

$ErrorActionPreference = "Stop"

$dccDir = "C:\Program Files (x86)\digiCamControl"
Set-Location $dccDir
[System.Environment]::CurrentDirectory = $dccDir

Add-Type -AssemblyName System.Windows.Forms
[System.Reflection.Assembly]::LoadFrom("$dccDir\Canon.Eos.Framework.dll") | Out-Null
[System.Reflection.Assembly]::LoadFrom("$dccDir\CameraControl.Devices.dll") | Out-Null
if (Test-Path "$dccDir\PortableDeviceLib.dll") {
  [System.Reflection.Assembly]::LoadFrom("$dccDir\PortableDeviceLib.dll") | Out-Null
}

$cSharpCode = @"
using System;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using CameraControl.Devices;
using CameraControl.Devices.Canon;
using CameraControl.Devices.Classes;
using Canon.Eos.Framework;

public class CanonDccBridge
{
    public static int FrameCount = 0;
    public static string LastCaptureFile = null;
    public static string LastError = null;
    private static string _capturesDir;
    private static string _livePath;
    private static string _liveTmpPath;
    private static string _statusPath;

    private static bool IsWebcamName(string name)
    {
        string dn = (name ?? "").ToLowerInvariant();
        return dn.Contains("azurewave") || dn.Contains("webcam") || dn.Contains("integrated") || dn.Contains("ov9734") || dn.Contains("usb video");
    }

    private static ICameraDevice PickCanonDslr(CameraDeviceManager mgr)
    {
        if (mgr == null || mgr.ConnectedDevices == null) return null;
        // 1. Prefer CanonSDKBase instance directly
        foreach (ICameraDevice dev in mgr.ConnectedDevices)
        {
            if (dev != null && dev.IsConnected && (dev is CanonSDKBase))
            {
                return dev;
            }
        }
        // 2. Fallback: any connected device that is NOT the laptop webcam
        foreach (ICameraDevice dev in mgr.ConnectedDevices)
        {
            if (dev == null || !dev.IsConnected) continue;
            if (IsWebcamName(dev.DeviceName)) continue;
            return dev;
        }
        return null;
    }

    public static void RunWorker(string capturesDir)
    {
        _capturesDir = capturesDir;
        if (!Directory.Exists(_capturesDir)) Directory.CreateDirectory(_capturesDir);
        _livePath = Path.Combine(_capturesDir, "liveview_latest.jpg");
        _liveTmpPath = Path.Combine(_capturesDir, "liveview_tmp.jpg");
        _statusPath = Path.Combine(_capturesDir, "eos_status.json");
        string reqPath = Path.Combine(_capturesDir, "capture_req.txt");
        string resPath = Path.Combine(_capturesDir, "capture_res.txt");

        var mgr = new CameraDeviceManager();
        mgr.StartInNewThread = false;
        mgr.DetectWebcams = false;
        mgr.UseExperimentalDrivers = true;
        mgr.LoadWiaDevices = false;
        mgr.DisableNativeDrivers = false;

        mgr.PhotoCaptured += OnPhotoCaptured;

        while (true)
        {
            try
            {
                Application.DoEvents();

                ICameraDevice cam = PickCanonDslr(mgr);
                if (cam == null || !cam.IsConnected)
                {
                    WriteStatus(false, "Mencari Kamera DSLR di USB...");
                    mgr.DetectWebcams = false;
                    mgr.ConnectToCamera();

                    // Also invoke private AddCanonCameras via reflection if needed
                    try
                    {
                        MethodInfo addCanon = typeof(CameraDeviceManager).GetMethod("AddCanonCameras", BindingFlags.NonPublic | BindingFlags.Instance);
                        if (addCanon != null) addCanon.Invoke(mgr, null);
                    }
                    catch { }

                    for (int i = 0; i < 20; i++)
                    {
                        Application.DoEvents();
                        Thread.Sleep(50);
                    }
                    cam = PickCanonDslr(mgr);

                    // Direct EosCamera fallback if ConnectedDevices still didn't populate CanonSDKBase
                    if (cam == null)
                    {
                        try
                        {
                            foreach (EosCamera eosCam in mgr.GetEosCameras())
                            {
                                var sdk = new CanonSDKBase();
                                if (sdk.Init(eosCam))
                                {
                                    sdk.PhotoCaptured += OnPhotoCaptured;
                                    mgr.ConnectedDevices.Add(sdk);
                                    cam = sdk;
                                    break;
                                }
                            }
                        }
                        catch (Exception ex)
                        {
                            LastError = ex.Message;
                        }
                    }
                }

                if (cam == null || !cam.IsConnected)
                {
                    Thread.Sleep(1000);
                    continue;
                }

                mgr.SelectedCameraDevice = cam;
                cam.CaptureInSdRam = true;
                WriteStatus(true, cam.DeviceName ?? "Canon EOS 750D");

                // Ensure LiveView is started
                try
                {
                    cam.StartLiveView();
                    for (int i = 0; i < 15; i++)
                    {
                        Application.DoEvents();
                        Thread.Sleep(40);
                    }
                }
                catch (Exception ex)
                {
                    LastError = ex.Message;
                }

                int idleLoops = 0;
                while (cam.IsConnected)
                {
                    Application.DoEvents();

                    // Grab LiveView frame from Canon 750D sensor
                    try
                    {
                        LiveViewData lv = cam.GetLiveViewImage();
                        if (lv != null && lv.ImageData != null && lv.ImageData.Length > lv.ImageDataPosition + 500)
                        {
                            int offset = Math.Max(0, lv.ImageDataPosition);
                            int count = lv.ImageData.Length - offset;
                            using (var fs = new FileStream(_liveTmpPath, FileMode.Create, FileAccess.Write, FileShare.None))
                            {
                                fs.Write(lv.ImageData, offset, count);
                            }
                            File.Copy(_liveTmpPath, _livePath, true);
                            FrameCount++;
                        }
                        else
                        {
                            idleLoops++;
                            if (idleLoops % 35 == 0)
                            {
                                try { cam.StartLiveView(); } catch { }
                            }
                        }
                    }
                    catch { }

                    Application.DoEvents();

                    // Check if user requested shutter capture
                    if (File.Exists(reqPath))
                    {
                        try { File.Delete(reqPath); } catch { }
                        LastCaptureFile = null;
                        LastError = null;

                        try
                        {
                            try
                            {
                                cam.CapturePhoto();
                            }
                            catch
                            {
                                cam.CapturePhotoNoAf();
                            }

                            // Wait up to 7 seconds for PhotoCaptured event & USB transfer
                            for (int w = 0; w < 140; w++)
                            {
                                Application.DoEvents();
                                if (!string.IsNullOrEmpty(LastCaptureFile)) break;
                                Thread.Sleep(50);
                            }

                            if (!string.IsNullOrEmpty(LastCaptureFile))
                            {
                                File.WriteAllText(resPath, "OK:" + LastCaptureFile);
                            }
                            else if (File.Exists(_livePath))
                            {
                                // Fallback: high-res liveview frame if lens AF prevented mechanical shutter
                                string snapName = "canon750d_" + DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() + ".jpg";
                                File.Copy(_livePath, Path.Combine(_capturesDir, snapName), true);
                                File.WriteAllText(resPath, "OK:" + snapName);
                            }
                            else
                            {
                                File.WriteAllText(resPath, "ERR:" + (LastError ?? "Timeout menunggu shutter kamera"));
                            }
                        }
                        catch (Exception ex)
                        {
                            File.WriteAllText(resPath, "ERR:" + ex.Message);
                        }

                        // Resume LiveView immediately after capture
                        try
                        {
                            Thread.Sleep(300);
                            Application.DoEvents();
                            cam.StartLiveView();
                        }
                        catch { }
                    }

                    if (FrameCount % 25 == 0)
                    {
                        WriteStatus(true, cam.DeviceName ?? "Canon EOS 750D");
                    }

                    Thread.Sleep(45);
                }
            }
            catch (Exception outerEx)
            {
                LastError = outerEx.Message;
                WriteStatus(false, "Reconnect: " + outerEx.Message);
                Thread.Sleep(1200);
            }
        }
    }

    private static void OnPhotoCaptured(object sender, PhotoCapturedEventArgs e)
    {
        try
        {
            if (e == null) return;
            string outName = "canon750d_" + DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() + ".jpg";
            string outFull = Path.Combine(_capturesDir, outName);

            if (e.CameraDevice != null && e.Handle != null)
            {
                e.CameraDevice.TransferFile(e.Handle, outFull);
                e.CameraDevice.IsBusy = false;
            }
            else
            {
                e.Transfer(outFull);
            }

            if (File.Exists(outFull))
            {
                LastCaptureFile = outName;
            }
        }
        catch (Exception ex)
        {
            LastError = ex.Message;
        }
    }

    private static void WriteStatus(bool connected, string name)
    {
        try
        {
            string safeName = (name ?? "").Replace("\"", "").Replace("\\", "/");
            string json = "{\"connected\":" + (connected ? "true" : "false") +
                          ",\"cameraName\":\"" + safeName + "\"" +
                          ",\"frames\":" + FrameCount +
                          ",\"updatedAt\":" + DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() + "}";
            File.WriteAllText(_statusPath, json);
        }
        catch { }
    }
}
"@

$refs = @(
  "System.dll",
  "System.Core.dll",
  "System.Xml.dll",
  "System.Windows.Forms.dll",
  "System.Drawing.dll",
  "$dccDir\Canon.Eos.Framework.dll",
  "$dccDir\CameraControl.Devices.dll"
)
if (Test-Path "$dccDir\PortableDeviceLib.dll") {
  $refs += "$dccDir\PortableDeviceLib.dll"
}

Add-Type -TypeDefinition $cSharpCode -ReferencedAssemblies $refs

if ($CompileOnly) {
  Write-Output "COMPILE_OK"
  exit 0
}

# Stop CameraControl.exe if running so it doesn't lock the Canon 750D USB session
Get-Process -Name "CameraControl" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

# Stop any previous canon-eos-worker instance recorded in worker_pid.txt
$pidFile = Join-Path $CapturesDir "worker_pid.txt"
if (Test-Path $pidFile) {
  try {
    $oldPid = [int](Get-Content $pidFile -ErrorAction SilentlyContinue)
    if ($oldPid -gt 0 -and $oldPid -ne $PID) {
      Stop-Process -Id $oldPid -Force -ErrorAction SilentlyContinue
    }
  } catch {}
}
try {
  if (-not (Test-Path $CapturesDir)) { New-Item -ItemType Directory -Path $CapturesDir -Force | Out-Null }
  Set-Content -Path $pidFile -Value $PID -Encoding Ascii -Force
} catch {}

Start-Sleep -Milliseconds 400

[CanonDccBridge]::RunWorker($CapturesDir)
