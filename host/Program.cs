using System.Diagnostics;

namespace Castaway;

internal static class Program
{
    public const string MUTEX = @"Local\CastawayDesktop";
    public const string EXIT_EVENT = @"Local\CastawayDesktopExit";
    public const string LOGBOOK_EVENT = @"Local\CastawayDesktopLogbook";

    [STAThread]
    private static void Main(string[] args)
    {
        if (args.Contains("--exit"))
        {
            if (EventWaitHandle.TryOpenExisting(EXIT_EVENT, out var ev)) using (ev) ev.Set();
            return;
        }
        // The release build started from Downloads is the setup; the installed copy removes itself when asked.
        if (Setup.IsSetup)
        {
            ApplicationConfiguration.Initialize();
            Environment.ExitCode = Setup.Run(args);
            return;
        }
        if (args.Contains("--uninstall") && Setup.IsInstalledCopy)
        {
            ApplicationConfiguration.Initialize();
            Environment.ExitCode = Setup.Uninstall(args.Contains("--silent"));
            return;
        }
        Setup.RepairIfNeeded();
        // "Castaway.exe --logbook": open the logbook in the running instance (or start with it open).
        bool logbook = args.Contains("--logbook");
        if (logbook && EventWaitHandle.TryOpenExisting(LOGBOOK_EVENT, out var lb))
        {
            using (lb) lb.Set();
            return;
        }
        using var mutex = new Mutex(false, MUTEX);
        bool restarted = args.Contains("--restarted");
        try
        {
            if (!mutex.WaitOne(restarted ? 15000 : 0)) return; // already running
        }
        catch (AbandonedMutexException) { }

        ApplicationConfiguration.Initialize();
        if (args.Contains("--install")) Autostart.Enabled = true;
        if (args.Contains("--uninstall")) { Autostart.Enabled = false; return; }

        using var ctx = new CastawayContext(layered: !args.Contains("--no-layered") && (args.Contains("--layered") || Environment.OSVersion.Version.Build >= 26100), openLogbook: logbook, welcome: args.Contains("--welcome"));
        Application.Run(ctx);
        mutex.ReleaseMutex();
        if (ctx.RestartRequested)
            Process.Start(new ProcessStartInfo(Environment.ProcessPath!, "--restarted") { UseShellExecute = false });
    }
}

/// <summary>Tray icon + the wallpaper window + watching for Explorer restarts.</summary>
internal sealed class CastawayContext : ApplicationContext
{
    private readonly NotifyIcon m_Tray;
    private readonly WallpaperForm m_Form;
    private readonly ExplorerWatcher m_Watcher;
    private readonly System.Windows.Forms.Timer m_Watchdog = new() { Interval = 5000 };

    public bool RestartRequested { get; private set; }

    private static string NameLabel() => Settings.Name.Length > 0 ? "Name: " + Settings.Name + "..." : "Give a name...";

    /// <summary>A small box to type the castaway's name. Null when cancelled; "" clears it.</summary>
    private static string? AskName(string current)
    {
        using var form = new Form
        {
            Text = Setup.NAME, FormBorderStyle = FormBorderStyle.FixedDialog, StartPosition = FormStartPosition.CenterScreen,
            MinimizeBox = false, MaximizeBox = false, ShowInTaskbar = false, TopMost = true, AutoScaleMode = AutoScaleMode.Dpi,
            ClientSize = new Size(300, 118), Font = SystemFonts.MessageBoxFont,
        };
        var label = new Label { Text = "Name (up to 12 letters; empty for none):", AutoSize = true, Location = new Point(12, 12) };
        var box = new TextBox { Text = current, MaxLength = 12, CharacterCasing = CharacterCasing.Upper, Location = new Point(12, 36), Width = 276 };
        var ok = new Button { Text = "OK", DialogResult = DialogResult.OK, Location = new Point(132, 76), Width = 75 };
        var cancel = new Button { Text = "Cancel", DialogResult = DialogResult.Cancel, Location = new Point(213, 76), Width = 75 };
        form.Controls.AddRange(new Control[] { label, box, ok, cancel });
        form.AcceptButton = ok; form.CancelButton = cancel;
        return form.ShowDialog() == DialogResult.OK ? Settings.CleanName(box.Text) : null;
    }

    public CastawayContext(bool layered, bool openLogbook = false, bool welcome = false)
    {
        Log.Write($"--- start (build {Environment.OSVersion.Version.Build}, layered={layered})");
        Settings.Load();
        m_Form = new WallpaperForm(layered);
        m_Form.Show();

        var pause = new ToolStripMenuItem("Pause") { CheckOnClick = true };
        pause.CheckedChanged += (_, _) => m_Form.SetUserPaused(pause.Checked);
        var autostart = new ToolStripMenuItem("Start with Windows") { Checked = Autostart.Enabled, CheckOnClick = true };
        autostart.CheckedChanged += (_, _) => Autostart.Enabled = autostart.Checked;
        var dayNight = new ToolStripMenuItem("Day and night") { Checked = Settings.DayNight, CheckOnClick = true, ToolTipText = "Off: always daytime on the island" };
        dayNight.CheckedChanged += (_, _) =>
        {
            Settings.DayNight = dayNight.Checked;
            Settings.Save();
            Log.Write("day and night " + (dayNight.Checked ? "on" : "off"));
            m_Form.SendSettings();
        };
        // Who lives on the island, and their name.
        var who = new ToolStripMenuItem("Castaway");
        var man = new ToolStripMenuItem("Man") { Checked = Settings.Gender == "male" };
        var woman = new ToolStripMenuItem("Woman") { Checked = Settings.Gender == "female" };
        var nameItem = new ToolStripMenuItem(NameLabel());
        void SetGender(string gender)
        {
            if (Settings.Gender == gender) return;
            Settings.Gender = gender; Settings.Save();
            man.Checked = gender == "male"; woman.Checked = gender == "female";
            Log.Write("castaway: " + gender);
            m_Form.SendSettings();
        }
        man.Click += (_, _) => SetGender("male");
        woman.Click += (_, _) => SetGender("female");
        nameItem.Click += (_, _) =>
        {
            var name = AskName(Settings.Name);
            if (name == null || name == Settings.Name) return;
            Settings.Name = name; Settings.Save();
            nameItem.Text = NameLabel();
            Log.Write("castaway name: " + (name.Length > 0 ? name : "(none)"));
            m_Form.SendSettings();
        };
        who.DropDownItems.Add(man);
        who.DropDownItems.Add(woman);
        who.DropDownItems.Add(new ToolStripSeparator());
        who.DropDownItems.Add(nameItem);
        var place = new ToolStripMenuItem("") { Enabled = false, Visible = false };
        var menu = new ContextMenuStrip();
        menu.Items.Add(new ToolStripMenuItem(Setup.NAME + " " + Setup.Version) { Enabled = false });
        menu.Items.Add(new ToolStripSeparator());
        var logbook = new ToolStripMenuItem("Logbook", null, (_, _) => OpenLogbook());
        logbook.Font = new Font(logbook.Font, FontStyle.Bold);
        menu.Items.Add(logbook);
        menu.Items.Add(dayNight);
        menu.Items.Add(place);
        menu.Items.Add(who);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(pause);
        menu.Items.Add("Reload scene", null, (_, _) => m_Form.Reload());
        menu.Items.Add("Preview with test controls", null, (_, _) => OpenPreview());
        menu.Items.Add(autostart);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Exit", null, (_, _) => ExitThread());
        menu.Opening += (_, _) =>
        {
            autostart.Checked = Autostart.Enabled;
            place.Text = Settings.DayNight && m_Form.Place.Length > 0 ? "Sun and moon over " + m_Form.Place : "";
            place.Visible = place.Text.Length > 0;
        };

        m_Tray = new NotifyIcon { Icon = TrayIcon.Make(), Text = Setup.NAME, Visible = true, ContextMenuStrip = menu };
        m_Tray.DoubleClick += (_, _) => OpenLogbook();
        // Just installed: say where he is and where the menu is.
        if (welcome)
            m_Tray.ShowBalloonTip(10000, Setup.NAME, "He lives on your desktop now, behind your icons. Show the desktop (Win+D) to see him. Right-click the palm tree here for his logbook and settings.", ToolTipIcon.None);

        m_Watcher = new ExplorerWatcher(() => Restart("Explorer restarted"));
        m_Watchdog.Tick += (_, _) =>
        {
            var p = m_Form.Desktop.Parent;
            if (p != IntPtr.Zero && (!Native.IsWindow(p) || m_Form.IsDisposed)) Restart("desktop window vanished");
        };
        m_Watchdog.Start();

        // "Castaway.exe --exit" from another process asks us to leave cleanly.
        m_ExitEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.EXIT_EVENT);
        m_ExitWait = ThreadPool.RegisterWaitForSingleObject(m_ExitEvent, (_, _) => m_Form.BeginInvoke(ExitThread), null, Timeout.Infinite, true);
        // "Castaway.exe --logbook" from another process opens the logbook here.
        m_LogbookEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Program.LOGBOOK_EVENT);
        m_LogbookWait = ThreadPool.RegisterWaitForSingleObject(m_LogbookEvent, (_, _) => m_Form.BeginInvoke(OpenLogbook), null, Timeout.Infinite, false);
        if (openLogbook) OpenLogbookWhenReady();
    }

    private readonly EventWaitHandle m_ExitEvent;
    private readonly RegisteredWaitHandle m_ExitWait;
    private readonly EventWaitHandle m_LogbookEvent;
    private readonly RegisteredWaitHandle m_LogbookWait;

    // Started with --logbook: wait until the scene's browser is up, so both share one WebView2 environment.
    private void OpenLogbookWhenReady()
    {
        var t = new System.Windows.Forms.Timer { Interval = 500 };
        int tries = 0;
        t.Tick += (_, _) =>
        {
            if (m_Form.WebEnv == null && ++tries < 40) return;
            t.Stop();
            t.Dispose();
            if (!m_Exiting) OpenLogbook();
        };
        t.Start();
    }
    private LogbookForm? m_Logbook;

    // One logbook window; a fresh save first so the page shows the latest.
    private void OpenLogbook()
    {
        m_Form.RequestSave("logbook");
        if (m_Logbook is { IsDisposed: false })
        {
            if (m_Logbook.WindowState == FormWindowState.Minimized) m_Logbook.WindowState = FormWindowState.Normal;
            m_Logbook.Activate();
            return;
        }
        m_Logbook = new LogbookForm(m_Form.WebEnv);
        m_Logbook.FormClosed += (_, _) => m_Logbook = null;
        m_Logbook.Show();
        m_Logbook.Activate();
    }

    private static void OpenPreview()
    {
        var file = Path.Combine(AppContext.BaseDirectory, "scene", "index.html");
        var url = new Uri(file).AbsoluteUri + "?debug=1";
        try { Process.Start(new ProcessStartInfo("msedge", $"\"{url}\"") { UseShellExecute = true }); }
        catch (System.ComponentModel.Win32Exception) { Process.Start(new ProcessStartInfo(file) { UseShellExecute = true }); }
    }

    private void Restart(string why)
    {
        if (RestartRequested || m_Exiting) return;
        Log.Write("restart: " + why);
        RestartRequested = true;
        ExitThread();
    }

    private bool m_Exiting;

    protected override void ExitThreadCore()
    {
        // The save below pumps messages, which can deliver a second exit or restart request: run once.
        if (m_Exiting) return;
        m_Exiting = true;
        m_Watchdog.Stop();
        m_Tray.Visible = false;
        if (m_Logbook is { IsDisposed: false }) m_Logbook.Close();
        var desktop = m_Form.Desktop;
        if (!m_Form.IsDisposed) { m_Form.FlushSave(800, "exit"); m_Form.Close(); }
        desktop.RepaintWallpaper();
        m_Watcher.DestroyHandle();
        Log.Write("exit");
        base.ExitThreadCore();
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { m_ExitWait.Unregister(null); m_ExitEvent.Dispose(); m_LogbookWait.Unregister(null); m_LogbookEvent.Dispose(); m_Tray.Dispose(); m_Watchdog.Dispose(); }
        base.Dispose(disposing);
    }
}

/// <summary>Hidden top-level window: Explorer broadcasts "TaskbarCreated" when it (re)starts.</summary>
internal sealed class ExplorerWatcher : NativeWindow
{
    private readonly uint m_TaskbarCreated = Native.RegisterWindowMessage("TaskbarCreated");
    private readonly Action m_OnRestart;

    public ExplorerWatcher(Action onRestart)
    {
        m_OnRestart = onRestart;
        CreateHandle(new CreateParams { Caption = "CastawayExplorerWatcher" });
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == (int)m_TaskbarCreated) m_OnRestart();
        base.WndProc(ref m);
    }
}

internal static class Log
{
    public static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Castaway");
    private static readonly object s_Lock = new();

    public static void Write(string line)
    {
        try
        {
            lock (s_Lock)
            {
                Directory.CreateDirectory(Folder);
                var file = Path.Combine(Folder, "castaway.log");
                if (File.Exists(file) && new FileInfo(file).Length > 512 * 1024) File.Delete(file);
                File.AppendAllText(file, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {line}{Environment.NewLine}");
            }
        }
        catch (IOException) { }
    }
}

/// <summary>A little palm-on-an-island tray icon, drawn at runtime.</summary>
internal static class TrayIcon
{
    public static Icon Make()
    {
        using var bmp = new Bitmap(32, 32);
        using (var g = Graphics.FromImage(bmp))
        {
            g.Clear(Color.Transparent);
            using var sea = new SolidBrush(Color.FromArgb(40, 110, 180));
            using var sand = new SolidBrush(Color.FromArgb(232, 204, 140));
            using var trunk = new Pen(Color.FromArgb(120, 84, 50), 3);
            using var leaf = new Pen(Color.FromArgb(60, 150, 64), 3);
            g.FillRectangle(sea, 0, 24, 32, 8);
            g.FillEllipse(sand, 4, 20, 24, 10);
            g.DrawLine(trunk, 14, 24, 17, 9);
            g.DrawLine(leaf, 17, 9, 8, 12);
            g.DrawLine(leaf, 17, 9, 27, 12);
            g.DrawLine(leaf, 17, 9, 12, 5);
            g.DrawLine(leaf, 17, 9, 24, 5);
        }
        return Icon.FromHandle(bmp.GetHicon());
    }
}
