namespace Roomverse.Core.Domain;

/// <summary>
/// Database projection for a watch-party room.
/// </summary>
public sealed class RoomRecord
{
    public Guid RoomId { get; set; }
    public string RoomName { get; set; } = string.Empty;
    public string RoomCode { get; set; } = string.Empty;
    public string InviteToken { get; set; } = string.Empty;
    public byte[]? PasswordHash { get; set; }
    public byte[]? PasswordSalt { get; set; }
    public bool HasPassword { get; set; }
    public string Theme { get; set; } = RoomThemes.Cinema;
    public string CurrentMode { get; set; } = RoomModes.Lounge;
    public string? ActiveGameType { get; set; }
    public bool WaitingRoomEnabled { get; set; }
    public bool IsLocked { get; set; }
    public bool IsScreenSharing { get; set; }
    public int MaxParticipants { get; set; } = 12;
    public string Status { get; set; } = "Active";
    public Guid? HostParticipantId { get; set; }
    public DateTime? HostDisconnectAtUtc { get; set; }
    public DateTime? GraceExpiresAtUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public int ActiveParticipantCount { get; set; }
}

/// <summary>
/// Database projection for an anonymous room participant.
/// </summary>
public sealed class ParticipantRecord
{
    public Guid ParticipantId { get; set; }
    public Guid RoomId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string AvatarColor { get; set; } = "#f59e0b";
    public string AvatarEmoji { get; set; } = "star";
    public bool IsHost { get; set; }
    public string Status { get; set; } = ParticipantStatuses.Approved;
    public bool IsMutedByHost { get; set; }
    public bool CanUnmute { get; set; } = true;
    public bool IsConnected { get; set; } = true;
    public int Score { get; set; }
    public DateTime JoinedAtUtc { get; set; }
    public DateTime LastSeenAtUtc { get; set; }
}

/// <summary>
/// Combined room + participant snapshot returned when verifying a session token.
/// </summary>
public sealed class SessionContext
{
    public ParticipantRecord Participant { get; set; } = new();
    public RoomRecord Room { get; set; } = new();
}

/// <summary>
/// Real-time chat message persisted in SQL Server.
/// </summary>
public sealed class ChatMessageRecord
{
    public Guid MessageId { get; set; }
    public Guid RoomId { get; set; }
    public Guid? ParticipantId { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public string SenderAvatarColor { get; set; } = "#f59e0b";
    public string SenderAvatarEmoji { get; set; } = "star";
    public string MessageType { get; set; } = "Text";
    public string Content { get; set; } = string.Empty;
    public string? MediaRef { get; set; }
    public Guid? ReplyToMessageId { get; set; }
    public string? ReplyToSnippet { get; set; }
    public Dictionary<string, List<string>> Reactions { get; set; } = new();
    public bool IsRevealed { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; }
}

/// <summary>
/// Shared watch/listen playlist entry.
/// </summary>
public sealed class PlaylistItemRecord
{
    public Guid ItemId { get; set; }
    public Guid RoomId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string MediaUrl { get; set; } = string.Empty;
    public string MediaKind { get; set; } = "youtube";
    public Guid AddedByParticipantId { get; set; }
    public string AddedByName { get; set; } = string.Empty;
    public int Votes { get; set; } = 1;
    public int SortOrder { get; set; }
    public bool IsCurrent { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

/// <summary>
/// Live room poll with vote counts.
/// </summary>
public sealed class PollRecord
{
    public Guid PollId { get; set; }
    public Guid RoomId { get; set; }
    public string Question { get; set; } = string.Empty;
    public List<string> Options { get; set; } = new();
    public List<int> VoteCounts { get; set; } = new();
    public Guid CreatedByParticipantId { get; set; }
    public string CreatedByName { get; set; } = string.Empty;
    public bool IsClosed { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

/// <summary>
/// Seeded prompt record for games and date-night activities.
/// </summary>
public sealed class GamePromptRecord
{
    public int PromptId { get; set; }
    public string GameType { get; set; } = string.Empty;
    public string Category { get; set; } = "general";
    public string PromptText { get; set; } = string.Empty;
    public string? OptionAText { get; set; }
    public string? OptionBText { get; set; }
    public List<string> Choices { get; set; } = new();
    public int? CorrectAnswerIndex { get; set; }
    public string Difficulty { get; set; } = "medium";
}

/// <summary>
/// Expired room record returned by background cleanup worker.
/// </summary>
public sealed class ExpiredRoomInfo
{
    public Guid RoomId { get; set; }
    public string RoomName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}
