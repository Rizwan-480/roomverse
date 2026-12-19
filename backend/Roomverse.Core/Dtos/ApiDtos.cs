using Roomverse.Core.Domain;

namespace Roomverse.Core.Dtos;

public sealed class CreateRoomRequest
{
    public string RoomName { get; set; } = string.Empty;
    public string HostDisplayName { get; set; } = string.Empty;
    public string? AvatarColor { get; set; }
    public string? AvatarEmoji { get; set; }
    public string? Password { get; set; }
    public string? Theme { get; set; }
    public bool WaitingRoomEnabled { get; set; }
    public int MaxParticipants { get; set; } = 12;
}

public sealed class JoinRoomRequest
{
    public string Identifier { get; set; } = string.Empty; // RoomCode, InviteToken, or RoomName
    public string DisplayName { get; set; } = string.Empty;
    public string? AvatarColor { get; set; }
    public string? AvatarEmoji { get; set; }
    public string? Password { get; set; }
}

public sealed class ReconnectSessionRequest
{
    public string SessionToken { get; set; } = string.Empty;
}

public sealed class RoomLookupResponse
{
    public Guid RoomId { get; set; }
    public string RoomName { get; set; } = string.Empty;
    public string RoomCode { get; set; } = string.Empty;
    public bool HasPassword { get; set; }
    public bool WaitingRoomEnabled { get; set; }
    public bool IsLocked { get; set; }
    public string Theme { get; set; } = RoomThemes.Cinema;
    public int ActiveParticipantCount { get; set; }
    public int MaxParticipants { get; set; }
    public string Status { get; set; } = "Active";
}

public sealed class RoomSummaryDto
{
    public Guid RoomId { get; set; }
    public string RoomName { get; set; } = string.Empty;
    public string RoomCode { get; set; } = string.Empty;
    public string InviteToken { get; set; } = string.Empty;
    public bool HasPassword { get; set; }
    public string Theme { get; set; } = RoomThemes.Cinema;
    public string CurrentMode { get; set; } = RoomModes.Lounge;
    public string? ActiveGameType { get; set; }
    public bool WaitingRoomEnabled { get; set; }
    public bool IsLocked { get; set; }
    public bool IsScreenSharing { get; set; }
    public int MaxParticipants { get; set; }
    public string Status { get; set; } = "Active";
    public DateTime? GraceExpiresAtUtc { get; set; }

    public static RoomSummaryDto FromRecord(RoomRecord r) => new()
    {
        RoomId = r.RoomId,
        RoomName = r.RoomName,
        RoomCode = r.RoomCode,
        InviteToken = r.InviteToken,
        HasPassword = r.HasPassword,
        Theme = r.Theme,
        CurrentMode = r.CurrentMode,
        ActiveGameType = r.ActiveGameType,
        WaitingRoomEnabled = r.WaitingRoomEnabled,
        IsLocked = r.IsLocked,
        IsScreenSharing = r.IsScreenSharing,
        MaxParticipants = r.MaxParticipants,
        Status = r.Status,
        GraceExpiresAtUtc = r.GraceExpiresAtUtc
    };
}

public sealed class ParticipantDto
{
    public Guid ParticipantId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string AvatarColor { get; set; } = "#f59e0b";
    public string AvatarEmoji { get; set; } = "star";
    public bool IsHost { get; set; }
    public string Status { get; set; } = ParticipantStatuses.Approved;
    public bool IsMutedByHost { get; set; }
    public bool CanUnmute { get; set; } = true;
    public bool IsConnected { get; set; } = true;
    public int Score { get; set; }

    public static ParticipantDto FromRecord(ParticipantRecord p) => new()
    {
        ParticipantId = p.ParticipantId,
        DisplayName = p.DisplayName,
        AvatarColor = p.AvatarColor,
        AvatarEmoji = p.AvatarEmoji,
        IsHost = p.IsHost,
        Status = p.Status,
        IsMutedByHost = p.IsMutedByHost,
        CanUnmute = p.CanUnmute,
        IsConnected = p.IsConnected,
        Score = p.Score
    };
}

public sealed class SessionResponse
{
    public string SessionToken { get; set; } = string.Empty;
    public RoomSummaryDto Room { get; set; } = new();
    public ParticipantDto Participant { get; set; } = new();
    public List<ParticipantDto> Participants { get; set; } = new();
    public List<ParticipantDto> PendingParticipants { get; set; } = new();
    public List<ChatMessageRecord> RecentMessages { get; set; } = new();
    public List<PlaylistItemRecord> Playlist { get; set; } = new();
    public List<PollRecord> Polls { get; set; } = new();
}

public sealed class IceServerDto
{
    public List<string> Urls { get; set; } = new();
    public string? Username { get; set; }
    public string? Credential { get; set; }
}

public sealed class IceConfigResponse
{
    public List<IceServerDto> IceServers { get; set; } = new();
    public bool TurnConfigured { get; set; }
    public string ArchitectureNote { get; set; } =
        "Mesh P2P WebRTC (optimized for couples & small groups up to 8-10 active video senders). Configure TURN credentials for strict NAT/corporate networks.";
}
