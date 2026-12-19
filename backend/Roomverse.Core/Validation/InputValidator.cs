using System.Text.RegularExpressions;

namespace Roomverse.Core.Validation;

/// <summary>
/// Server-side input sanitization & validation helpers.
/// Always run on the backend regardless of client-side validation.
/// </summary>
public static partial class InputValidator
{
    private static readonly string[] AllowedAvatarColors =
    [
        "#f59e0b", "#ef4444", "#10b981", "#3b82f6",
        "#8b5cf6", "#ec4899", "#06b6d4", "#f97316",
        "#14b8a6", "#eab308", "#a855f7", "#fb7185"
    ];

    [GeneratedRegex(@"^[\p{L}\p{N}\s\-_'&!.,:]+$")]
    private static partial Regex SafeNameRegex();

    [GeneratedRegex(@"^#[0-9a-fA-F]{6}$")]
    private static partial Regex HexColorRegex();

    public static (bool IsValid, string Clean, string? Error) ValidateRoomName(string? raw)
    {
        string clean = (raw ?? string.Empty).Trim();
        if (clean.Length is < 2 or > 60)
            return (false, clean, "Room name must be between 2 and 60 characters.");
        if (!SafeNameRegex().IsMatch(clean))
            return (false, clean, "Room name contains unsupported characters.");
        return (true, clean, null);
    }

    public static (bool IsValid, string Clean, string? Error) ValidateDisplayName(string? raw)
    {
        string clean = (raw ?? string.Empty).Trim();
        if (clean.Length is < 2 or > 32)
            return (false, clean, "Display name must be between 2 and 32 characters.");
        if (!SafeNameRegex().IsMatch(clean))
            return (false, clean, "Display name contains unsupported characters.");
        return (true, clean, null);
    }

    public static (bool IsValid, string? Error) ValidatePassword(string? password)
    {
        if (string.IsNullOrEmpty(password)) return (true, null);
        if (password.Length is < 4 or > 64)
            return (false, "Room password must be between 4 and 64 characters.");
        return (true, null);
    }

    public static string SanitizeAvatarColor(string? color)
    {
        if (!string.IsNullOrWhiteSpace(color) && HexColorRegex().IsMatch(color.Trim()))
            return color.Trim().ToLowerInvariant();
        return AllowedAvatarColors[Random.Shared.Next(AllowedAvatarColors.Length)];
    }

    public static string SanitizeAvatarEmoji(string? emoji)
    {
        if (string.IsNullOrWhiteSpace(emoji)) return "star";
        string trimmed = emoji.Trim().ToLowerInvariant();
        var allowed = new HashSet<string>
        {
            "spark", "film", "moon", "audio", "compass",
            "rocket", "heart", "game", "gem", "music", "star", "flame"
        };
        return allowed.Contains(trimmed) ? trimmed : "star";
    }

    public static string SanitizeChatText(string? text, int maxLength = 1000)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;
        string cleaned = text.Trim();
        // Strip ASCII control characters except newline/tab.
        cleaned = new string(cleaned.Where(c => c >= 32 || c == '\n' || c == '\t').ToArray());
        return cleaned.Length > maxLength ? cleaned[..maxLength] : cleaned;
    }

    public static bool IsSafeHttpUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return false;
        if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri)) return false;
        return uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps;
    }

    /// <summary>
    /// Normalizes a Pictionary/Trivia guess for forgiving case- and punctuation-insensitive matching.
    /// </summary>
    public static string NormalizeGuess(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        return new string(input.Trim().ToLowerInvariant().Where(char.IsLetterOrDigit).ToArray());
    }
}
