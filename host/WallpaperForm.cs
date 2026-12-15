using System.Diagnostics;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Castaway;

/// <summary>Borderless window behind the desktop icons, hosting the scene in WebView2.</summary>
internal sealed class WallpaperForm : Form
{
    private readonly WebView2 m_Web;
    private readonly SystemStats m_Stats = new();
    private readonly System.Windows.Forms.Timer m_StatsTimer = new() { Interval = 2000 };
    private readonly System.Windows.Forms.Timer m_CoverTimer = new() { Interval = 500 };
    private readonly DesktopAttach m_Desktop = new();
    private readonly IconWatcher m_Icons = new();
    private readonly System.Windows.Forms.Timer m_IconTimer = new() { Interval = 1000 };
    private readonly bool m_Layered;
    private bool m_Ready, m_Covered, m_Locked, m_UserPaused, m_SentPaused;
    // Saving: the page answers a "save" request with a "state" message.
    private readonly ManualResetEventSlim m_Saved = new(true);
    private bool m_LowBatterySaved, m_Flushing;
    private int m_BatteryTick;

    public WallpaperForm(bool layered)
    {
        m_Layered = layered;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(11, 26, 51);
        Bounds = Screen.PrimaryScreen!.Bounds;
        Text = "Castaway";
        m_Web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor };
        Controls.Add(m_Web);
        m_StatsTimer.Tick += (_, _) => { SendStats(); if (++m_BatteryTick % 15 == 0) CheckBattery(); };
        m_CoverTimer.Tick += (_, _) => CheckCoverage();
        m_IconTimer.Tick += (_, _) => SendIcons(false);
        Microsoft.Win32.SystemEvents.SessionSwitch += OnSessionSwitch;
        Microsoft.Win32.SystemEvents.DisplaySettingsChanged += OnDisplayChanged;
        Microsoft.Win32.SystemEvents.PowerModeChanged += OnPowerModeChanged;
        Microsoft.Win32.SystemEvents.SessionEnding += OnSessionEnding;
    }

    public DesktopAttach Desktop => m_Desktop;
    /// <summary>The scene's WebView2 environment (the logbook window shares it, and so its localStorage).</summary>
    public CoreWebView2Environment? WebEnv { get; private set; }
    /// <summary>Where the sky is, as the scene reports it (shown in the tray menu).</summary>
    public string Place { get; private set; } = "";
    public void SetUserPaused(bool paused) { m_UserPaused = paused; UpdatePause(); }

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= (int)(Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE);
            return cp;
        }
    }

    protected override bool ShowWithoutActivation => true;

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        if (!m_Desktop.Attach(Handle, Screen.PrimaryScreen!.Bounds, m_Layered, Log.Write))
            Log.Write("attach failed; running as a normal window");
        try
        {
            var dataDir = Path.Combine(Log.Folder, "WebView2");
            var env = await CoreWebView2Environment.CreateAsync(null, dataDir);
            WebEnv = env;
            await m_Web.EnsureCoreWebView2Async(env);
            var core = m_Web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = Environment.GetCommandLineArgs().Contains("--devtools");
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            var scene = Path.Combine(AppContext.BaseDirectory, "scene");
            core.SetVirtualHostNameToFolderMapping("castaway.scene", scene, CoreWebView2HostResourceAccessKind.Allow);
            core.WebMessageReceived += (_, a) =>
            {
                try
                {
                    using var doc = JsonDocument.Parse(a.WebMessageAsJson);
                    var type = doc.RootElement.TryGetProperty("type", out var t) ? t.GetString() : null;
                    if (type == "log" && doc.RootElement.TryGetProperty("text", out var text))
                        Log.Write("scene: " + text.GetString());
                    if (type == "place" && doc.RootElement.TryGetProperty("text", out var place))
                        Place = place.GetString() ?? "";
                    if (type == "state" && doc.RootElement.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object)
                    {
                        StateFile.Write(data.GetRawText());
                        m_Saved.Set();
                    }
                    if (type == "ready")
                    {
                        m_Ready = true;
                        SendSettings();
                        SendRestore(); // before the first stats: the page boots on those
                        SendStats();
                        SendIcons(true);
                        Log.Write($"page ready, {m_Icons.Count} desktop icons");
                        m_SentPaused = !Paused;
                        UpdatePause();
                    }
                }
                catch (JsonException) { }
            };
            core.ProcessFailed += (_, a) => Log.Write($"webview process failed: {a.ProcessFailedKind}");
            core.Navigate("https://castaway.scene/index.html");
            m_Stats.Sample();
            m_StatsTimer.Start();
            m_CoverTimer.Start();
            m_IconTimer.Start();
            Log.Write("scene loading from " + scene);
        }
        catch (WebView2RuntimeNotFoundException ex)
        {
            Log.Write("WebView2 runtime missing: " + ex.Message);
            if (MessageBox.Show("Castaway Desktop needs the Microsoft Edge WebView2 Runtime, which isn't on this PC yet.\n\nOpen Microsoft's download page?",
                    Setup.NAME, MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                Setup.OpenUrl(Setup.WEBVIEW2_URL);
        }
        catch (Exception ex)
        {
            Log.Write("WebView2 failed: " + ex);
        }
    }

    public void Reload()
    {
        m_Ready = false;
        m_Web.CoreWebView2?.Reload();
    }

    private bool Paused => m_Covered || m_Locked || m_UserPaused;

    /// <summary>Tray menu settings to the page (at load, and whenever one changes).</summary>
    public void SendSettings()
    {
        if (!m_Ready || m_Web.CoreWebView2 == null) return;
        m_Web.CoreWebView2.PostWebMessageAsJson(Settings.ToMessage());
    }

    // The host's copy of the save goes to the page at load; the page keeps the newer of it and localStorage.
    private void SendRestore()
    {
        var json = StateFile.Read();
        if (json == null || m_Web.CoreWebView2 == null) return;
        m_Web.CoreWebView2.PostWebMessageAsJson("{\"type\":\"restore\",\"data\":" + json + "}");
        Log.Write($"sent saved state ({json.Length / 1024.0:0.0} KB)");
    }

    /// <summary>Asks the page to snapshot everything now (it answers with a "state" message).</summary>
    public void RequestSave(string why)
    {
        if (!m_Ready || m_Web.CoreWebView2 == null) return;
        try
        {
            m_Saved.Reset();
            m_Web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "save" }));
            Log.Write("save requested: " + why);
        }
        catch (Exception ex)
        {
            // The browser process may be gone; never let a save request stop an exit or a restart.
            m_Saved.Set();
            Log.Write("save request failed: " + ex.Message);
        }
    }

    /// <summary>Requests a save and waits (pumping messages on the UI thread) until it is on disk, at most <paramref name="ms"/>.</summary>
    public void FlushSave(int ms, string why)
    {
        if (m_Flushing || IsDisposed) return;
        m_Flushing = true;
        try
        {
            if (InvokeRequired)
            {
                Invoke(() => RequestSave(why));
                m_Saved.Wait(ms);
                return;
            }
            RequestSave(why);
            var sw = Stopwatch.StartNew();
            while (!m_Saved.IsSet && sw.ElapsedMilliseconds < ms)
            {
                Application.DoEvents();
                Thread.Sleep(10);
            }
            if (!m_Saved.IsSet) Log.Write("save not confirmed in time");
        }
        finally { m_Flushing = false; }
    }

    // On battery at 10% or less: save once (again after it has been charged above 15%).
    private void CheckBattery()
    {
        var ps = SystemInformation.PowerStatus;
        if (ps.BatteryChargeStatus.HasFlag(BatteryChargeStatus.NoSystemBattery) || ps.BatteryChargeStatus.HasFlag(BatteryChargeStatus.Unknown)) return;
        bool low = ps.PowerLineStatus == PowerLineStatus.Offline && ps.BatteryLifePercent <= 0.10f;
        if (low && !m_LowBatterySaved) { m_LowBatterySaved = true; RequestSave($"battery low ({ps.BatteryLifePercent:P0})"); }
        else if (!low && (ps.PowerLineStatus == PowerLineStatus.Online || ps.BatteryLifePercent > 0.15f)) m_LowBatterySaved = false;
    }

    private void OnPowerModeChanged(object? sender, Microsoft.Win32.PowerModeChangedEventArgs e)
    {
        if (e.Mode == Microsoft.Win32.PowerModes.Suspend) FlushSave(800, "suspend");
        else if (e.Mode == Microsoft.Win32.PowerModes.StatusChange) BeginInvoke(CheckBattery);
    }

    private void OnSessionEnding(object? sender, Microsoft.Win32.SessionEndingEventArgs e) => FlushSave(1200, "session ending (" + e.Reason + ")");

    private void SendStats()
    {
        m_Stats.Sample();
        if (!m_Ready || m_Web.CoreWebView2 == null) return;
        m_Web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(m_Stats.ToMessage()));
    }

    // Icon positions: only while the desktop is visible; the first list after (re)load is the page's baseline.
    private void SendIcons(bool force)
    {
        if (!m_Ready || m_Web.CoreWebView2 == null || (Paused && !force)) return;
        var json = m_Icons.Poll(Screen.PrimaryScreen!.Bounds, m_Desktop.DefView, force);
        if (json != null) m_Web.CoreWebView2.PostWebMessageAsJson(json);
    }

    private void CheckCoverage()
    {
        var moved = m_Desktop.KeepAboveWallpaper(Handle);
        if (moved != IntPtr.Zero) Log.Write($"wallpaper window 0x{moved:X} was above the scene -> moved below");
        bool covered = Coverage.IsCovered(Screen.PrimaryScreen!.Bounds, out var by);
        if (covered != m_Covered)
        {
            m_Covered = covered;
            Log.Write(covered ? $"covered by {by} -> pause" : "desktop visible -> play");
            UpdatePause();
        }
    }

    private void UpdatePause()
    {
        if (!m_Ready || m_Web.CoreWebView2 == null || m_SentPaused == Paused) return;
        m_SentPaused = Paused;
        m_Web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { type = "pause", paused = Paused }));
        if (!Paused) SendStats();
    }

    private void OnSessionSwitch(object? sender, Microsoft.Win32.SessionSwitchEventArgs e)
    {
        if (e.Reason is Microsoft.Win32.SessionSwitchReason.SessionLock) m_Locked = true;
        else if (e.Reason is Microsoft.Win32.SessionSwitchReason.SessionUnlock) m_Locked = false;
        else return;
        BeginInvoke(UpdatePause);
    }

    private void OnDisplayChanged(object? sender, EventArgs e)
    {
        BeginInvoke(() => m_Desktop.Place(Handle, Screen.PrimaryScreen!.Bounds, m_Desktop.Raised ? m_Desktop.DefView : IntPtr.Zero));
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        Microsoft.Win32.SystemEvents.SessionSwitch -= OnSessionSwitch;
        Microsoft.Win32.SystemEvents.DisplaySettingsChanged -= OnDisplayChanged;
        Microsoft.Win32.SystemEvents.PowerModeChanged -= OnPowerModeChanged;
        Microsoft.Win32.SystemEvents.SessionEnding -= OnSessionEnding;
        m_StatsTimer.Stop();
        m_CoverTimer.Stop();
        m_IconTimer.Stop();
        base.OnFormClosed(e);
    }
}
