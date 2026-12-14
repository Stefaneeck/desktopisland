using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Castaway;

/// <summary>
/// A normal window with his logbook (scene\logbook.html). It runs on the same WebView2 profile and origin as the
/// scene, so the page reads the island's save straight from localStorage and follows it as it changes.
/// </summary>
internal sealed class LogbookForm : Form
{
    private readonly WebView2 m_Web;
    private readonly CoreWebView2Environment? m_Env;

    public LogbookForm(CoreWebView2Environment? env)
    {
        m_Env = env;
        Text = "Castaway's logbook";
        Icon = TrayIcon.Make();
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(52, 36, 26);
        MinimumSize = new Size(520, 480);
        m_Web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor };
        Controls.Add(m_Web);
    }

    protected override async void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        float k = DeviceDpi / 96f;
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        var size = new Size(Math.Min((int)(980 * k), area.Width - 40), Math.Min((int)(900 * k), area.Height - 40));
        Bounds = new Rectangle(area.Left + (area.Width - size.Width) / 2, area.Top + (area.Height - size.Height) / 2, size.Width, size.Height);
        try
        {
            var env = m_Env ?? await CoreWebView2Environment.CreateAsync(null, Path.Combine(Log.Folder, "WebView2"));
            await m_Web.EnsureCoreWebView2Async(env);
            var core = m_Web.CoreWebView2;
            core.Settings.AreDevToolsEnabled = Environment.GetCommandLineArgs().Contains("--devtools");
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = true;
            core.SetVirtualHostNameToFolderMapping("castaway.scene", Path.Combine(AppContext.BaseDirectory, "scene"), CoreWebView2HostResourceAccessKind.Allow);
            core.Navigate("https://castaway.scene/logbook.html");
        }
        catch (Exception ex)
        {
            Log.Write("logbook failed: " + ex.Message);
            Close();
        }
    }
}
