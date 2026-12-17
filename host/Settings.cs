using System.Text.Json;

namespace Castaway;

/// <summary>Choices made in the tray menu, kept in %LOCALAPPDATA%\Castaway\settings.json.</summary>
internal static class Settings
{
    private static readonly string s_File = Path.Combine(Log.Folder, "settings.json");

    /// <summary>Day and night follow the sun; off = always daytime on the island.</summary>
    public static bool DayNight { get; set; } = true;

    /// <summary>Who lives on the island: "male" or "female".</summary>
    public static string Gender { get; set; } = "male";

    /// <summary>The castaway's name (empty: none). Upper case, letters, digits, spaces and dashes, at most 12.</summary>
    public static string Name { get; set; } = "";

    public static string CleanName(string? s)
    {
        var chars = (s ?? "").ToUpperInvariant().Where(c => (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == ' ' || c == '-').ToArray();
        var n = new string(chars).Trim();
        while (n.Contains("  ")) n = n.Replace("  ", " ");
        return n.Length > 12 ? n[..12].TrimEnd() : n;
    }

    public static void Load()
    {
        try
        {
            if (!File.Exists(s_File)) return;
            using var doc = JsonDocument.Parse(File.ReadAllText(s_File));
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return;
            if (root.TryGetProperty("dayNight", out var v) && v.ValueKind is JsonValueKind.True or JsonValueKind.False)
                DayNight = v.GetBoolean();
            if (root.TryGetProperty("gender", out var gd) && gd.ValueKind == JsonValueKind.String && gd.GetString() is "male" or "female")
                Gender = gd.GetString()!;
            if (root.TryGetProperty("name", out var nm) && nm.ValueKind == JsonValueKind.String)
                Name = CleanName(nm.GetString());
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
        {
            Log.Write("settings.json unreadable: " + ex.Message);
        }
    }

    public static void Save()
    {
        try
        {
            Directory.CreateDirectory(Log.Folder);
            File.WriteAllText(s_File, JsonSerializer.Serialize(new { dayNight = DayNight, gender = Gender, name = Name }, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            Log.Write("settings.json write failed: " + ex.Message);
        }
    }

    /// <summary>The message the scene gets (before the first readings, and after every change).</summary>
    public static string ToMessage() => JsonSerializer.Serialize(new { type = "settings", dayNight = DayNight, gender = Gender, name = Name });
}
