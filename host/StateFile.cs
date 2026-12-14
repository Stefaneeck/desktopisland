using System.Text.Json;

namespace Castaway;

/// <summary>
/// The scene's save (what he built, caught and was doing), kept as %LOCALAPPDATA%\Castaway\state.json.
/// A second copy next to the WebView2 localStorage, written through to disk, so a power cut or a hard
/// shutdown loses at most the last few seconds. The page keeps whichever copy is newer.
/// </summary>
internal static class StateFile
{
    private const int MAX_BYTES = 256 * 1024;
    private static readonly string s_File = Path.Combine(Log.Folder, "state.json");
    private static readonly object s_Lock = new();

    /// <summary>The saved JSON object, or null when there is none (or it is unreadable).</summary>
    public static string? Read()
    {
        try
        {
            lock (s_Lock)
            {
                if (!File.Exists(s_File) || new FileInfo(s_File).Length > MAX_BYTES) return null;
                var json = File.ReadAllText(s_File);
                using var doc = JsonDocument.Parse(json);
                return doc.RootElement.ValueKind == JsonValueKind.Object ? json : null;
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
        {
            Log.Write("state.json unreadable: " + ex.Message);
            return null;
        }
    }

    /// <summary>Replaces the file atomically: write a temp file through to disk, then move it over.</summary>
    public static void Write(string json)
    {
        if (json.Length > MAX_BYTES) { Log.Write($"state too large ({json.Length} chars), not saved"); return; }
        try
        {
            lock (s_Lock)
            {
                Directory.CreateDirectory(Log.Folder);
                var tmp = s_File + ".tmp";
                using (var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough))
                using (var sw = new StreamWriter(fs))
                {
                    sw.Write(json);
                    sw.Flush();
                    fs.Flush(true);
                }
                File.Move(tmp, s_File, true);
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            Log.Write("state.json write failed: " + ex.Message);
        }
    }
}
