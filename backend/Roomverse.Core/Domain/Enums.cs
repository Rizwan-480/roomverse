namespace Roomverse.Core.Domain;

/// <summary>
/// Customizable atmospheric themes synchronized across every participant in a room.
/// </summary>
public static class RoomThemes
{
    public const string Cinema = "cinema";
    public const string Cozy = "cozy";
    public const string Neon = "neon";
    public const string Rainy = "rainy";
    public const string Space = "space";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Cinema, Cozy, Neon, Rainy, Space
    };

    public static string Normalize(string? theme) =>
        !string.IsNullOrWhiteSpace(theme) && All.Contains(theme.Trim())
            ? theme.Trim().ToLowerInvariant()
            : Cinema;
}

/// <summary>
/// Active synchronized room experience mode.
/// </summary>
public static class RoomModes
{
    public const string Lounge = "Lounge";
    public const string Theatre = "Theatre";
    public const string Game = "Game";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Lounge, Theatre, Game
    };
}

/// <summary>
/// Participant approval and moderation status persisted in SQL Server.
/// </summary>
public static class ParticipantStatuses
{
    public const string Approved = "Approved";
    public const string Pending = "Pending";
    public const string Rejected = "Rejected";
    public const string Kicked = "Kicked";
    public const string Banned = "Banned";
    public const string Left = "Left";
}

/// <summary>
/// Supported multiplayer game keys.
/// </summary>
public static class GameTypes
{
    public const string Uno = "uno";
    public const string TicTacToe = "tictactoe";
    public const string TruthOrDare = "truthordare";
    public const string WouldYouRather = "wouldyourather";
    public const string NeverHaveIEver = "neverhaveiever";
    public const string CoupleQuiz = "couplequiz";
    public const string Friendship = "friendship";
    public const string Trivia = "trivia";
    public const string Song = "song";
    public const string Pictionary = "pictionary";
    public const string Charades = "charades";
    public const string Memory = "memory";
    public const string Reaction = "reaction";
    public const string Story = "story";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Uno, TicTacToe, TruthOrDare, WouldYouRather, NeverHaveIEver,
        CoupleQuiz, Friendship, Trivia, Song, Pictionary, Charades,
        Memory, Reaction, Story
    };
}
