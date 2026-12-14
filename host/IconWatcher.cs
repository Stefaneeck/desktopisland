using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using static Castaway.Native;

namespace Castaway;

/// <summary>
/// Reads desktop icon names and positions through the Shell's own folder view
/// (IShellWindows → desktop IShellBrowser → IFolderView). Documented API, no access to Explorer's memory.
/// </summary>
internal sealed class IconWatcher
{
    private IFolderView? m_View;
    private IShellFolder? m_Folder;
    private string m_LastJson = "";

    public int Count { get; private set; }

    /// <summary>JSON message for the page, or null when nothing changed (unless forced).</summary>
    public string? Poll(Rectangle screen, IntPtr defView, bool force)
    {
        try
        {
            if (m_View == null) Acquire();
            var items = Read(screen, defView);
            var json = JsonSerializer.Serialize(new { type = "icons", items });
            if (!force && json == m_LastJson) return null;
            m_LastJson = json;
            return json;
        }
        catch (Exception ex) when (ex is COMException or InvalidCastException or InvalidComObjectException or NullReferenceException)
        {
            Log.Write("icons: " + ex.GetType().Name + " " + ex.Message);
            Release();
            return null;
        }
    }

    private void Acquire()
    {
        var windows = (IShellWindows)new CShellWindows();
        object loc = 0 /* CSIDL_DESKTOP */, root = null!;
        var sp = (IServiceProvider)windows.FindWindowSW(ref loc, ref root, 8 /* SWC_DESKTOP */, out _, 1 /* SWFO_NEEDDISPATCH */);
        Guid sid = new("4C96BE40-915C-11CF-99D3-00AA004AE837"), iid = typeof(IShellBrowser).GUID;
        var browser = (IShellBrowser)sp.QueryService(ref sid, ref iid);
        m_View = (IFolderView)browser.QueryActiveShellView();
        Guid iidFolder = typeof(IShellFolder).GUID;
        m_Folder = (IShellFolder)m_View.GetFolder(ref iidFolder);
    }

    private void Release()
    {
        m_View = null;
        m_Folder = null;
        m_LastJson = "";
    }

    private List<object> Read(Rectangle screen, IntPtr defView)
    {
        var view = m_View!;
        var lv = defView != IntPtr.Zero ? FindWindowEx(defView, IntPtr.Zero, "SysListView32", null) : IntPtr.Zero;
        int n = view.ItemCount(2 /* SVGIO_ALLVIEW */);
        view.GetSpacing(out var spacing);
        var list = new List<object>(n);
        var name = new StringBuilder(260);
        for (int i = 0; i < n; i++)
        {
            IntPtr pidl = view.Item(i);
            try
            {
                var pt = view.GetItemPosition(pidl);
                var r = new RECT { Left = pt.X, Top = pt.Y, Right = pt.X + spacing.X, Bottom = pt.Y + spacing.Y };
                if (lv != IntPtr.Zero) MapWindowPoints(lv, IntPtr.Zero, ref r, 2);
                m_Folder!.GetDisplayNameOf(pidl, 0 /* SHGDN_NORMAL */, out var s);
                name.Clear();
                StrRetToBuf(ref s, pidl, name, name.Capacity);
                list.Add(new { n = name.ToString(), x = r.Left - screen.Left, y = r.Top - screen.Top, w = spacing.X, h = spacing.Y });
            }
            finally { Marshal.FreeCoTaskMem(pidl); }
        }
        Count = n;
        return list;
    }

    // ---- COM interop ----------------------------------------------------------------------------

    [ComImport, Guid("9BA05972-F6A8-11CF-A442-00A0C90A8F39")] private class CShellWindows { }

    [ComImport, Guid("85CB6900-4D95-11CF-960C-0080C7F4EE85"), InterfaceType(ComInterfaceType.InterfaceIsDual)]
    private interface IShellWindows
    {
        int Count { get; }
        [return: MarshalAs(UnmanagedType.IDispatch)] object Item([In, Optional] object index);
        [return: MarshalAs(UnmanagedType.IUnknown)] object _NewEnum();
        int Register([MarshalAs(UnmanagedType.IDispatch)] object pid, int hwnd, int swClass);
        int RegisterPending(int threadId, ref object loc, ref object locRoot, int swClass);
        void Revoke(int cookie);
        void OnNavigate(int cookie, ref object loc);
        void OnActivated(int cookie, bool active);
        [return: MarshalAs(UnmanagedType.IDispatch)] object FindWindowSW(ref object loc, ref object locRoot, int swClass, out int hwnd, int options);
    }

    [ComImport, Guid("6D5140C1-7436-11CE-8034-00AA006009FA"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IServiceProvider { [return: MarshalAs(UnmanagedType.IUnknown)] object QueryService(ref Guid sid, ref Guid iid); }

    [ComImport, Guid("000214E2-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellBrowser
    {
        void GetWindow(out IntPtr hwnd); void ContextSensitiveHelp(bool f);
        void InsertMenusSB(IntPtr a, IntPtr b); void SetMenuSB(IntPtr a, IntPtr b, IntPtr c); void RemoveMenusSB(IntPtr a);
        void SetStatusTextSB(IntPtr a); void EnableModelessSB(bool f); void TranslateAcceleratorSB(IntPtr a, short b);
        void BrowseObject(IntPtr pidl, uint flags); void GetViewStateStream(uint mode, out IntPtr stream);
        void GetControlWindow(uint id, out IntPtr hwnd); void SendControlMsg(uint id, uint msg, IntPtr w, IntPtr l, out IntPtr ret);
        [return: MarshalAs(UnmanagedType.IUnknown)] object QueryActiveShellView();
    }

    [StructLayout(LayoutKind.Sequential)] private struct POINT { public int X, Y; }

    [ComImport, Guid("cde725b0-ccc9-4519-917e-325d72fab4ce"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IFolderView
    {
        void GetCurrentViewMode(out uint mode); void SetCurrentViewMode(uint mode);
        [return: MarshalAs(UnmanagedType.IUnknown)] object GetFolder(ref Guid iid);
        IntPtr Item(int index);
        int ItemCount(uint flags);
        [return: MarshalAs(UnmanagedType.IUnknown)] object Items(uint flags, ref Guid iid);
        int GetSelectionMarkedItem(); int GetFocusedItem();
        POINT GetItemPosition(IntPtr pidl);
        void GetSpacing(out POINT pt); void GetDefaultSpacing(out POINT pt);
        [PreserveSig] int GetAutoArrange();
    }

    [ComImport, Guid("000214E6-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellFolder
    {
        void ParseDisplayName(IntPtr hwnd, IntPtr bc, [MarshalAs(UnmanagedType.LPWStr)] string name, IntPtr eaten, out IntPtr pidl, IntPtr attrs);
        void EnumObjects(IntPtr hwnd, int flags, out IntPtr e);
        void BindToObject(IntPtr pidl, IntPtr bc, ref Guid iid, out IntPtr ppv);
        void BindToStorage(IntPtr pidl, IntPtr bc, ref Guid iid, out IntPtr ppv);
        [PreserveSig] int CompareIDs(IntPtr l, IntPtr a, IntPtr b);
        void CreateViewObject(IntPtr hwnd, ref Guid iid, out IntPtr ppv);
        void GetAttributesOf(uint n, IntPtr apidl, ref uint attrs);
        void GetUIObjectOf(IntPtr hwnd, uint n, IntPtr apidl, ref Guid iid, IntPtr r, out IntPtr ppv);
        void GetDisplayNameOf(IntPtr pidl, uint flags, out STRRET name);
    }

    [StructLayout(LayoutKind.Explicit, Size = 272)] private struct STRRET { [FieldOffset(0)] public uint uType; [FieldOffset(8)] public IntPtr p; }

    [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] private static extern int StrRetToBuf(ref STRRET s, IntPtr pidl, StringBuilder buf, int cch);
}
