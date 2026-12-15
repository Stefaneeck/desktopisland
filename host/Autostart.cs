using Microsoft.Win32;

namespace Castaway;

/// <summary>"Start with Windows" via the per-user Run key.</summary>
internal static class Autostart
{
    private const string KEY = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string NAME = "CastawayDesktop";

    public static bool Enabled
    {
        get
        {
            using var k = Registry.CurrentUser.OpenSubKey(KEY);
            return k?.GetValue(NAME) is string s && s.Contains(Environment.ProcessPath ?? "", StringComparison.OrdinalIgnoreCase);
        }
        set => Set(value ? Environment.ProcessPath : null);
    }

    /// <summary>Start this exe with Windows, or (null) nothing.</summary>
    public static void Set(string? exe)
    {
        using var k = Registry.CurrentUser.CreateSubKey(KEY);
        if (exe != null) k.SetValue(NAME, $"\"{exe}\"");
        else k.DeleteValue(NAME, false);
    }

    /// <summary>Uninstalling: drop the entry if it starts something in that folder (and leave any other copy's alone).</summary>
    public static void RemoveIfIn(string dir)
    {
        using var k = Registry.CurrentUser.OpenSubKey(KEY, true);
        if (k?.GetValue(NAME) is string s && s.Contains(dir, StringComparison.OrdinalIgnoreCase)) k.DeleteValue(NAME, false);
    }
}
