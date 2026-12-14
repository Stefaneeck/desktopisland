using System.Text.Json;

namespace Castaway;

/// <summary>Choices made in the tray menu, kept in %LOCALAPPDATA%\Castaway\settings.json.</summary>
internal static class Settings
{
    private static readonly string s_File = Path.Combine(Log.Folder, "settings.json");

    /// <summary>Day and night follow the sun; off = always daytime on the island.</summary>
    public static bool DayNight { get; set; } = true;

    public static void Load()
    {
        try
        {
            if (!File.Exists(s_File)) return;
            using var doc = JsonDocument.Parse(File.ReadAllText(s_File));
            if (doc.RootElement.ValueKind == JsonValueKind.Object && doc.RootElement.TryGetProperty("dayNight", out var v)
                && v.ValueKind is JsonValueKind.True or JsonValueKind.False)
                DayNight = v.GetBoolean();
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
            File.WriteAllText(s_File, JsonSerializer.Serialize(new { dayNight = DayNight }, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            Log.Write("settings.json write failed: " + ex.Message);
        }
    }

    /// <summary>The message the scene gets (before the first readings, and after every change).</summary>
    public static string ToMessage() => JsonSerializer.Serialize(new { type = "settings", dayNight = DayNight });
}
