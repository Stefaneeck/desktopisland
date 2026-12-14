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
        set
        {
            using var k = Registry.CurrentUser.CreateSubKey(KEY);
            if (value) k.SetValue(NAME, $"\"{Environment.ProcessPath}\"");
            else k.DeleteValue(NAME, false);
        }
    }
}
