using static Castaway.Native;

namespace Castaway;

/// <summary>
/// Puts a window behind the desktop icons. Handles both Explorer layouts:
/// classic (icons in a top-level WorkerW, wallpaper in the WorkerW after it) and
/// Windows 11 24H2+ "raised desktop" (icons and wallpaper WorkerW are both children of Progman).
/// </summary>
internal sealed class DesktopAttach
{
    public IntPtr Parent { get; private set; }
    public IntPtr Progman { get; private set; }
    public IntPtr DefView { get; private set; }
    public IntPtr WorkerW { get; private set; }
    public bool Raised { get; private set; }

    public bool Attach(IntPtr hwnd, Rectangle screen, bool layered, Action<string> log)
    {
        Progman = FindWindow("Progman", null);
        if (Progman == IntPtr.Zero) { log("Progman not found"); return false; }

        // Ask Explorer to create the WorkerW that sits behind the icons.
        SendMessageTimeout(Progman, 0x052C, new IntPtr(0xD), new IntPtr(0x1), 0, 1000, out _);
        SendMessageTimeout(Progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0, 1000, out _);

        DefView = FindWindowEx(Progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        WorkerW = IntPtr.Zero;
        Raised = false;
        if (DefView != IntPtr.Zero)
        {
            WorkerW = FindWindowEx(Progman, IntPtr.Zero, "WorkerW", null);
            Raised = WorkerW != IntPtr.Zero;
        }
        if (!Raised)
        {
            IntPtr found = IntPtr.Zero;
            EnumWindows((top, _) =>
            {
                var dv = FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (dv != IntPtr.Zero)
                {
                    DefView = dv;
                    found = FindWindowEx(IntPtr.Zero, top, "WorkerW", null);
                }
                return true;
            }, IntPtr.Zero);
            WorkerW = found;
        }
        log($"layout={(Raised ? "raised(24H2+)" : "classic")} progman=0x{Progman:X} defview=0x{DefView:X} workerw=0x{WorkerW:X}");

        // Become a borderless child window.
        long style = Style(hwnd, GWL_STYLE);
        style = (style & ~(WS_POPUP | WS_CAPTION | WS_THICKFRAME)) | WS_CHILD;
        SetWindowLongPtr(hwnd, GWL_STYLE, new IntPtr(style));
        long ex = Style(hwnd, GWL_EXSTYLE) & ~WS_EX_APPWINDOW;
        if (layered) ex |= WS_EX_LAYERED;
        SetWindowLongPtr(hwnd, GWL_EXSTYLE, new IntPtr(ex));
        if (layered) SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);

        if (Raised)
        {
            Parent = Progman;
            SetParent(hwnd, Progman);
            Place(hwnd, screen, DefView);
            // Keep the original wallpaper window below us.
            SetWindowPos(WorkerW, hwnd, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
        else
        {
            Parent = WorkerW != IntPtr.Zero ? WorkerW : Progman;
            SetParent(hwnd, Parent);
            Place(hwnd, screen, IntPtr.Zero);
        }
        log($"attached to 0x{Parent:X} (layered={layered})");
        return true;
    }

    public void Place(IntPtr hwnd, Rectangle screen, IntPtr insertAfter)
    {
        var r = new RECT { Left = screen.Left, Top = screen.Top, Right = screen.Right, Bottom = screen.Bottom };
        MapWindowPoints(IntPtr.Zero, Parent, ref r, 2);
        uint flags = SWP_NOACTIVATE | SWP_SHOWWINDOW | (insertAfter == IntPtr.Zero ? SWP_NOZORDER : 0);
        SetWindowPos(hwnd, insertAfter, r.Left, r.Top, r.Right - r.Left, r.Bottom - r.Top, flags);
    }

    /// <summary>
    /// 24H2+ layout: Explorer sometimes replaces its wallpaper window (a new Spotlight or slideshow picture)
    /// and puts the new one above ours, which hides the scene. Push any wallpaper WorkerW that is above us
    /// back below. Returns the window it moved, or zero when the order was fine.
    /// </summary>
    public IntPtr KeepAboveWallpaper(IntPtr hwnd)
    {
        if (!Raised || Progman == IntPtr.Zero || !IsWindow(Progman)) return IntPtr.Zero;
        var sb = new System.Text.StringBuilder(64);
        // Children of Progman from the top of the z-order down to ours.
        for (var c = GetWindow(Progman, GW_CHILD); c != IntPtr.Zero && c != hwnd; c = GetWindow(c, GW_HWNDNEXT))
        {
            sb.Clear();
            GetClassName(c, sb, sb.Capacity);
            if (sb.ToString() != "WorkerW") continue;
            SetWindowPos(c, hwnd, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            WorkerW = c;
            return c;
        }
        return IntPtr.Zero;
    }

    /// <summary>After we leave, make Explorer repaint its own wallpaper.</summary>
    public void RepaintWallpaper()
    {
        foreach (var h in new[] { WorkerW, Progman })
            if (h != IntPtr.Zero && IsWindow(h))
                RedrawWindow(h, IntPtr.Zero, IntPtr.Zero, RDW_INVALIDATE | RDW_ERASE | RDW_ALLCHILDREN | RDW_UPDATENOW | RDW_FRAME);
    }
}
