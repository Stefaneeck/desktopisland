using static Castaway.Native;

namespace Castaway;

/// <summary>Is the desktop on this screen hidden behind a maximized or fullscreen window?</summary>
internal static class Coverage
{
    private static readonly HashSet<string> s_Ignore = new(StringComparer.Ordinal)
    {
        "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "NotifyIconOverflowWindow",
        "Windows.UI.Core.CoreWindow", "XamlExplorerHostIslandWindow", "TopLevelWindowForOverflowXamlIsland",
    };

    public static bool IsCovered(Rectangle screen, out string? by)
    {
        by = null;
        var fg = GetForegroundWindow();
        var fgClass = ClassOf(fg);
        if (fgClass is "Progman" or "WorkerW") return false; // Win+D / desktop has focus

        if (SHQueryUserNotificationState(out int state) == 0 && state is 2 or 3 or 4)
        {
            by = $"fullscreen state {state}";
            return true;
        }

        string? hit = null;
        EnumWindows((h, _) =>
        {
            if (!IsWindowVisible(h) || IsIconic(h)) return true;
            if (DwmGetWindowAttribute(h, DWMWA_CLOAKED, out int cloaked, sizeof(int)) == 0 && cloaked != 0) return true;
            long ex = Style(h, GWL_EXSTYLE);
            if ((ex & (WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT)) != 0) return true;
            var cls = ClassOf(h);
            if (s_Ignore.Contains(cls)) return true;
            if (DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, out RECT r, System.Runtime.InteropServices.Marshal.SizeOf<RECT>()) != 0 && !GetWindowRect(h, out r)) return true;
            var rect = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
            var inter = Rectangle.Intersect(rect, screen);
            if (inter.IsEmpty) return true;
            bool zoomed = IsZoomed(h) && inter.Width * inter.Height > screen.Width * screen.Height / 2;
            bool fills = rect.Left <= screen.Left + 2 && rect.Top <= screen.Top + 2 && rect.Right >= screen.Right - 2 && rect.Bottom >= screen.Bottom - 50;
            if (zoomed || fills)
            {
                hit = $"{cls} \"{TitleOf(h)}\"";
                return false;
            }
            return true;
        }, IntPtr.Zero);
        by = hit;
        return hit != null;
    }
}
