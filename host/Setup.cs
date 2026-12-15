using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using Microsoft.Win32;

namespace Castaway;

/// <summary>
/// Installing it for other people. The release build (build-installer.ps1, CastawayPackage=true) is one
/// self-contained exe with the scene and the WebView2 loader embedded. Started from anywhere else (Downloads), it is
/// the setup: it copies itself to %LOCALAPPDATA%\Programs\Castaway Desktop, unpacks the scene next to it, adds a
/// Start menu shortcut and an entry under Settings > Apps, and starts with Windows if the box stays ticked. No admin
/// rights, nothing outside the user's profile. "Castaway.exe --uninstall" from that folder (what Settings > Apps runs)
/// takes it all away again; the island in %LOCALAPPDATA%\Castaway stays unless the user ticks the box.
/// </summary>
internal static class Setup
{
    public const string NAME = "Castaway Desktop";
    private const string UNINSTALL_KEY = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\CastawayDesktop";
    public const string WEBVIEW2_URL = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
    // The WebView2 runtime's client id: present under EdgeUpdate when the runtime is installed.
    private const string WEBVIEW2_CLIENT = @"Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";

    public static readonly string InstallDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", NAME);
    private static string InstalledExe => Path.Combine(InstallDir, "Castaway.exe");
    private static string ShortcutPath => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), NAME + ".lnk");

    public static string Version
    {
        get { var v = Assembly.GetExecutingAssembly().GetName().Version; return v == null ? "?" : $"{v.Major}.{v.Minor}.{v.Build}"; }
    }

    // Embedded files: "scene/..." goes into the scene folder, "bin/..." next to the exe.
    private static string[] Embedded(string prefix) =>
        Assembly.GetExecutingAssembly().GetManifestResourceNames().Where(n => n.StartsWith(prefix, StringComparison.Ordinal)).ToArray();

    private static bool HasSceneFolder => Directory.Exists(Path.Combine(AppContext.BaseDirectory, "scene"));

    /// <summary>This exe carries the scene but has none next to it, and isn't the installed copy: act as the setup.</summary>
    public static bool IsSetup => !HasSceneFolder && !IsInstalledCopy && Embedded("scene/").Length > 0;

    /// <summary>Running from the install folder.</summary>
    public static bool IsInstalledCopy =>
        string.Equals(Path.TrimEndingDirectorySeparator(Path.GetFullPath(AppContext.BaseDirectory)), InstallDir, StringComparison.OrdinalIgnoreCase);

    /// <summary>The installed copy lost its scene folder (someone tidied up): unpack it again.</summary>
    public static void RepairIfNeeded()
    {
        if (!IsInstalledCopy || HasSceneFolder || Embedded("scene/").Length == 0) return;
        Log.Write("setup: scene folder missing, unpacking it again");
        Unpack("scene/", Path.Combine(InstallDir, "scene"));
    }

    private static string? InstalledVersion()
    {
        using var k = Registry.CurrentUser.OpenSubKey(UNINSTALL_KEY);
        return k?.GetValue("DisplayVersion") as string;
    }

    /// <summary>Is the Edge WebView2 runtime on this PC (machine-wide or for this user)? Built into Windows 11.</summary>
    public static bool HasWebView2()
    {
        static bool Has(RegistryKey root, string path)
        {
            using var k = root.OpenSubKey(path);
            return k?.GetValue("pv") is string pv && pv.Length > 0 && pv != "0.0.0.0";
        }
        return Has(Registry.LocalMachine, @"SOFTWARE\WOW6432Node\" + WEBVIEW2_CLIENT)
            || Has(Registry.LocalMachine, @"SOFTWARE\" + WEBVIEW2_CLIENT)
            || Has(Registry.CurrentUser, @"Software\" + WEBVIEW2_CLIENT);
    }

    public static void OpenUrl(string url)
    {
        try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }
        catch (Exception ex) { Log.Write("could not open " + url + ": " + ex.Message); }
    }

    private static Icon AppIcon() => Icon.ExtractAssociatedIcon(Environment.ProcessPath!) ?? SystemIcons.Application;

    // ---- install ------------------------------------------------------------------------------------------------

    /// <summary>The setup. --silent installs without asking, --no-autostart leaves autostart off, --no-launch doesn't start it.</summary>
    public static int Run(string[] args)
    {
        bool silent = args.Contains("--silent");
        bool autostart = !args.Contains("--no-autostart");
        if (!silent)
        {
            var choice = Ask(InstalledVersion(), HasWebView2());
            if (choice == null) return 1;
            autostart = choice.Value;
        }
        try
        {
            Install(autostart);
        }
        catch (Exception ex)
        {
            Log.Write("setup failed: " + ex);
            if (!silent) MessageBox.Show("Setup could not finish:\n\n" + ex.Message, NAME, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 2;
        }
        if (!args.Contains("--no-launch"))
            Process.Start(new ProcessStartInfo(InstalledExe, "--welcome") { UseShellExecute = false, WorkingDirectory = InstallDir });
        return 0;
    }

    // The setup dialog. Returns the "Start with Windows" choice, or null when cancelled.
    private static bool? Ask(string? installed, bool webView2)
    {
        var install = new TaskDialogButton(installed == null ? "Install" : installed == Version ? "Reinstall" : "Update");
        var text = "A castaway moves onto your desktop wallpaper, behind your icons. He fishes, builds a hut, keeps a logbook, "
            + "and his island follows your PC: the time of day, how busy it is, the free disk space and the Recycle Bin.\n\n"
            + "It installs just for you (no admin rights needed) in:\n" + InstallDir;
        if (installed != null) text += "\n\nYour island stays as it is.";
        var page = new TaskDialogPage
        {
            Caption = NAME + " setup",
            Heading = installed == null ? $"Install {NAME} {Version}?"
                : installed == Version ? $"Reinstall {NAME} {Version}?"
                : $"Update {NAME} {installed} to {Version}?",
            Text = text,
            Icon = new TaskDialogIcon(AppIcon()),
            AllowCancel = true,
            EnableLinks = true,
            Verification = new TaskDialogVerificationCheckBox("Start with Windows", true),
            Buttons = { install, TaskDialogButton.Cancel },
            DefaultButton = install,
        };
        if (!webView2)
            page.Footnote = new TaskDialogFootnote
            {
                Icon = TaskDialogIcon.Warning,
                Text = $"It needs the Microsoft Edge WebView2 Runtime, which isn't on this PC yet. <a href=\"{WEBVIEW2_URL}\">Get it from Microsoft</a>",
            };
        page.LinkClicked += (_, e) => OpenUrl(e.LinkHref);
        var result = TaskDialog.ShowDialog(page, TaskDialogStartupLocation.CenterScreen);
        return result == install ? page.Verification.Checked : null;
    }

    private static void Install(bool autostart)
    {
        Log.Write($"setup: installing {Version} into {InstallDir}");
        StopRunning();
        Directory.CreateDirectory(InstallDir);
        var tmp = InstalledExe + ".new";
        File.Copy(Environment.ProcessPath!, tmp, true);
        Retry(() => File.Move(tmp, InstalledExe, true));
        Unpack("bin/", InstallDir);
        var scene = Path.Combine(InstallDir, "scene");
        if (Directory.Exists(scene)) Retry(() => Directory.Delete(scene, true));
        Unpack("scene/", scene);
        MakeShortcut(ShortcutPath, InstalledExe);
        WriteUninstallEntry();
        Autostart.Set(autostart ? InstalledExe : null);
        Log.Write("setup: done");
    }

    private static void Unpack(string prefix, string dir)
    {
        var asm = Assembly.GetExecutingAssembly();
        var root = Path.GetFullPath(dir) + Path.DirectorySeparatorChar;
        foreach (var name in Embedded(prefix))
        {
            var path = Path.GetFullPath(Path.Combine(root, name[prefix.Length..].Replace('/', '\\')));
            if (!path.StartsWith(root, StringComparison.OrdinalIgnoreCase)) continue; // never outside the target folder
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            using var src = asm.GetManifestResourceStream(name)!;
            Retry(() =>
            {
                using var dst = File.Create(path);
                src.Position = 0;
                src.CopyTo(dst);
            });
        }
    }

    private static void WriteUninstallEntry()
    {
        using var k = Registry.CurrentUser.CreateSubKey(UNINSTALL_KEY);
        k.SetValue("DisplayName", NAME);
        k.SetValue("DisplayVersion", Version);
        k.SetValue("DisplayIcon", InstalledExe + ",0");
        k.SetValue("InstallLocation", InstallDir);
        k.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
        k.SetValue("UninstallString", $"\"{InstalledExe}\" --uninstall");
        k.SetValue("QuietUninstallString", $"\"{InstalledExe}\" --uninstall --silent");
        k.SetValue("NoModify", 1, RegistryValueKind.DWord);
        k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        long bytes = new DirectoryInfo(InstallDir).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length);
        k.SetValue("EstimatedSize", (int)(bytes / 1024), RegistryValueKind.DWord);
    }

    // ---- uninstall ----------------------------------------------------------------------------------------------

    /// <summary>"Castaway.exe --uninstall" from the install folder. --silent: no questions, keep the island.</summary>
    public static int Uninstall(bool silent)
    {
        bool wipe = false;
        if (!silent)
        {
            var remove = new TaskDialogButton("Remove");
            var page = new TaskDialogPage
            {
                Caption = NAME,
                Heading = $"Remove {NAME}?",
                Text = "This removes the app, its Start menu entry and starting with Windows.",
                Icon = new TaskDialogIcon(AppIcon()),
                AllowCancel = true,
                Verification = new TaskDialogVerificationCheckBox("Also delete my island (what he built, his catches and his logbook)", false),
                Buttons = { remove, TaskDialogButton.Cancel },
                DefaultButton = TaskDialogButton.Cancel,
            };
            if (TaskDialog.ShowDialog(page, TaskDialogStartupLocation.CenterScreen) != remove) return 1;
            wipe = page.Verification.Checked;
        }
        Log.Write("setup: uninstalling" + (wipe ? " and deleting the island" : ""));
        StopRunning();
        Autostart.RemoveIfIn(InstallDir);
        try { File.Delete(ShortcutPath); } catch (IOException) { }
        Registry.CurrentUser.DeleteSubKeyTree(UNINSTALL_KEY, false);
        // A running exe can't delete itself: a hidden cmd removes the folder(s) a moment after we've exited.
        var rd = $"rd /s /q \"{InstallDir}\"" + (wipe ? $" & rd /s /q \"{Log.Folder}\"" : "");
        Process.Start(new ProcessStartInfo("cmd.exe", $"/d /c ping -n 3 127.0.0.1 >nul & {rd}")
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = Path.GetTempPath(),
        });
        return 0;
    }

    // ---- helpers ------------------------------------------------------------------------------------------------

    /// <summary>Ask a running Castaway (installed or not) to leave, and wait until it has.</summary>
    private static void StopRunning()
    {
        if (!EventWaitHandle.TryOpenExisting(Program.EXIT_EVENT, out var ev)) return;
        Log.Write("setup: asking the running island to close");
        using (ev) ev.Set();
        using var m = new Mutex(false, Program.MUTEX);
        try { if (m.WaitOne(20000)) m.ReleaseMutex(); }
        catch (AbandonedMutexException) { m.ReleaseMutex(); }
        Thread.Sleep(800); // the process itself is still on its way out
    }

    private static void Retry(Action a)
    {
        for (int i = 0; ; i++)
        {
            try { a(); return; }
            catch (Exception ex) when ((ex is IOException || ex is UnauthorizedAccessException) && i < 20) { Thread.Sleep(250); }
        }
    }

    private static void MakeShortcut(string lnk, string exe)
    {
        var link = (IShellLinkW)new ShellLink();
        link.SetPath(exe);
        link.SetWorkingDirectory(Path.GetDirectoryName(exe)!);
        link.SetDescription("A castaway on your desktop wallpaper");
        link.SetIconLocation(exe, 0);
        Directory.CreateDirectory(Path.GetDirectoryName(lnk)!);
        ((IPersistFile)link).Save(lnk, true);
        Marshal.FinalReleaseComObject(link);
    }

    [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
    private class ShellLink { }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
    private interface IShellLinkW
    {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszFile, int cchMaxPath, IntPtr pfd, uint fFlags);
        void GetIDList(out IntPtr ppidl);
        void SetIDList(IntPtr pidl);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszName, int cchMaxName);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string pszName);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszDir, int cchMaxPath);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string pszDir);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszArgs, int cchMaxPath);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string pszArgs);
        void GetHotkey(out short pwHotkey);
        void SetHotkey(short wHotkey);
        void GetShowCmd(out int piShowCmd);
        void SetShowCmd(int iShowCmd);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszIconPath, int cchIconPath, out int piIcon);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string pszIconPath, int iIcon);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string pszPathRel, uint dwReserved);
        void Resolve(IntPtr hwnd, uint fFlags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string pszFile);
    }
}
