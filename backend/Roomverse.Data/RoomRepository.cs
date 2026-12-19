using System.Data;
using Microsoft.Data.SqlClient;
using Roomverse.Core.Domain;

namespace Roomverse.Data;

public enum CreateRoomStatus { Ok = 0, DuplicateRoomName = 1, InvalidInput = 2 }
public enum JoinRoomStatus { Ok = 0, RoomNotFound = 1, RoomLocked = 2, RoomFull = 3, DuplicateUsername = 4, Banned = 5, RoomClosing = 6 }
public enum ModerateStatus { Ok = 0, Forbidden = 1, CannotTargetSelf = 2, TargetNotFound = 3, UnknownAction = 4 }

/// <summary>
/// Pure ADO.NET repository for Rooms, Participants, Moderation, and Lifecycle cleanup.
/// All mutations use parameterized SQL Server stored procedures with explicit transactions.
/// </summary>
public sealed class RoomRepository
{
    private readonly ISqlConnectionFactory _factory;

    public RoomRepository(ISqlConnectionFactory factory)
    {
        _factory = factory;
    }

    public async Task<(CreateRoomStatus Status, Guid RoomId, Guid HostParticipantId)> CreateRoomWithHostAsync(
        string roomName,
        string roomCode,
        string inviteToken,
        byte[]? passwordHash,
        byte[]? passwordSalt,
        string theme,
        bool waitingRoomEnabled,
        int maxParticipants,
        string hostDisplayName,
        string hostAvatarColor,
        string hostAvatarEmoji,
        byte[] hostSessionTokenHash,
        CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_CreateRoomWithHost", conn)
        {
            CommandType = CommandType.StoredProcedure
        };

        cmd.Parameters.Add("@RoomName", SqlDbType.NVarChar, 60).Value = roomName;
        cmd.Parameters.Add("@RoomCode", SqlDbType.VarChar, 16).Value = roomCode;
        cmd.Parameters.Add("@InviteToken", SqlDbType.VarChar, 44).Value = inviteToken;
        cmd.Parameters.Add("@PasswordHash", SqlDbType.VarBinary, 64).Value = (object?)passwordHash ?? DBNull.Value;
        cmd.Parameters.Add("@PasswordSalt", SqlDbType.VarBinary, 32).Value = (object?)passwordSalt ?? DBNull.Value;
        cmd.Parameters.Add("@HasPassword", SqlDbType.Bit).Value = passwordHash is not null && passwordSalt is not null;
        cmd.Parameters.Add("@Theme", SqlDbType.VarChar, 24).Value = theme;
        cmd.Parameters.Add("@WaitingRoomEnabled", SqlDbType.Bit).Value = waitingRoomEnabled;
        cmd.Parameters.Add("@MaxParticipants", SqlDbType.Int).Value = maxParticipants;
        cmd.Parameters.Add("@HostDisplayName", SqlDbType.NVarChar, 32).Value = hostDisplayName;
        cmd.Parameters.Add("@HostAvatarColor", SqlDbType.VarChar, 16).Value = hostAvatarColor;
        cmd.Parameters.Add("@HostAvatarEmoji", SqlDbType.NVarChar, 8).Value = hostAvatarEmoji;
        cmd.Parameters.Add("@HostSessionTokenHash", SqlDbType.VarBinary, 32).Value = hostSessionTokenHash;

        var roomIdOut = cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier);
        roomIdOut.Direction = ParameterDirection.Output;
        var hostIdOut = cmd.Parameters.Add("@HostParticipantId", SqlDbType.UniqueIdentifier);
        hostIdOut.Direction = ParameterDirection.Output;
        var errOut = cmd.Parameters.Add("@ErrorCode", SqlDbType.Int);
        errOut.Direction = ParameterDirection.Output;

        await cmd.ExecuteNonQueryAsync(ct);

        var status = (CreateRoomStatus)(int)errOut.Value;
        if (status != CreateRoomStatus.Ok)
            return (status, Guid.Empty, Guid.Empty);

        return (status, (Guid)roomIdOut.Value, (Guid)hostIdOut.Value);
    }

    public async Task<(JoinRoomStatus Status, Guid ParticipantId, string AssignedStatus)> JoinRoomAsync(
        Guid roomId,
        string displayName,
        string avatarColor,
        string avatarEmoji,
        byte[] sessionTokenHash,
        byte[]? clientFingerprintHash,
        CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_JoinRoom", conn)
        {
            CommandType = CommandType.StoredProcedure
        };

        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@DisplayName", SqlDbType.NVarChar, 32).Value = displayName;
        cmd.Parameters.Add("@AvatarColor", SqlDbType.VarChar, 16).Value = avatarColor;
        cmd.Parameters.Add("@AvatarEmoji", SqlDbType.NVarChar, 8).Value = avatarEmoji;
        cmd.Parameters.Add("@SessionTokenHash", SqlDbType.VarBinary, 32).Value = sessionTokenHash;
        cmd.Parameters.Add("@ClientFingerprintHash", SqlDbType.VarBinary, 32).Value = (object?)clientFingerprintHash ?? DBNull.Value;

        var pIdOut = cmd.Parameters.Add("@ParticipantId", SqlDbType.UniqueIdentifier);
        pIdOut.Direction = ParameterDirection.Output;
        var statusOut = cmd.Parameters.Add("@AssignedStatus", SqlDbType.VarChar, 16);
        statusOut.Direction = ParameterDirection.Output;
        var errOut = cmd.Parameters.Add("@ErrorCode", SqlDbType.Int);
        errOut.Direction = ParameterDirection.Output;

        await cmd.ExecuteNonQueryAsync(ct);

        var status = (JoinRoomStatus)(int)errOut.Value;
        if (status != JoinRoomStatus.Ok)
            return (status, Guid.Empty, string.Empty);

        return (status, (Guid)pIdOut.Value, statusOut.Value?.ToString() ?? ParticipantStatuses.Approved);
    }

    public async Task<RoomRecord?> GetRoomByCodeOrInviteAsync(string identifier, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_GetRoomByCodeOrInvite", conn)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.Add("@Identifier", SqlDbType.NVarChar, 60).Value = identifier;

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;

        return new RoomRecord
        {
            RoomId = reader.GetGuid(reader.GetOrdinal("RoomId")),
            RoomName = reader.GetString(reader.GetOrdinal("RoomName")),
            RoomCode = reader.GetString(reader.GetOrdinal("RoomCode")),
            InviteToken = reader.GetString(reader.GetOrdinal("InviteToken")),
            PasswordHash = reader.IsDBNull(reader.GetOrdinal("PasswordHash")) ? null : (byte[])reader["PasswordHash"],
            PasswordSalt = reader.IsDBNull(reader.GetOrdinal("PasswordSalt")) ? null : (byte[])reader["PasswordSalt"],
            HasPassword = reader.GetBoolean(reader.GetOrdinal("HasPassword")),
            Theme = reader.GetString(reader.GetOrdinal("Theme")),
            CurrentMode = reader.GetString(reader.GetOrdinal("CurrentMode")),
            ActiveGameType = reader.IsDBNull(reader.GetOrdinal("ActiveGameType")) ? null : reader.GetString(reader.GetOrdinal("ActiveGameType")),
            WaitingRoomEnabled = reader.GetBoolean(reader.GetOrdinal("WaitingRoomEnabled")),
            IsLocked = reader.GetBoolean(reader.GetOrdinal("IsLocked")),
            IsScreenSharing = reader.GetBoolean(reader.GetOrdinal("IsScreenSharing")),
            MaxParticipants = reader.GetInt32(reader.GetOrdinal("MaxParticipants")),
            Status = reader.GetString(reader.GetOrdinal("Status")),
            HostParticipantId = reader.IsDBNull(reader.GetOrdinal("HostParticipantId")) ? null : reader.GetGuid(reader.GetOrdinal("HostParticipantId")),
            HostDisconnectAtUtc = reader.IsDBNull(reader.GetOrdinal("HostDisconnectAtUtc")) ? null : reader.GetDateTime(reader.GetOrdinal("HostDisconnectAtUtc")),
            GraceExpiresAtUtc = reader.IsDBNull(reader.GetOrdinal("GraceExpiresAtUtc")) ? null : reader.GetDateTime(reader.GetOrdinal("GraceExpiresAtUtc")),
            CreatedAtUtc = reader.GetDateTime(reader.GetOrdinal("CreatedAtUtc")),
            UpdatedAtUtc = reader.GetDateTime(reader.GetOrdinal("UpdatedAtUtc")),
            ActiveParticipantCount = reader.GetInt32(reader.GetOrdinal("ActiveParticipantCount"))
        };
    }

    public async Task<SessionContext?> GetSessionByTokenHashAsync(byte[] sessionTokenHash, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_GetParticipantBySessionHash", conn)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.Add("@SessionTokenHash", SqlDbType.VarBinary, 32).Value = sessionTokenHash;

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;

        var roomId = reader.GetGuid(reader.GetOrdinal("RoomId"));
        return new SessionContext
        {
            Participant = new ParticipantRecord
            {
                ParticipantId = reader.GetGuid(reader.GetOrdinal("ParticipantId")),
                RoomId = roomId,
                DisplayName = reader.GetString(reader.GetOrdinal("DisplayName")),
                AvatarColor = reader.GetString(reader.GetOrdinal("AvatarColor")),
                AvatarEmoji = reader.GetString(reader.GetOrdinal("AvatarEmoji")),
                IsHost = reader.GetBoolean(reader.GetOrdinal("IsHost")),
                Status = reader.GetString(reader.GetOrdinal("Status")),
                IsMutedByHost = reader.GetBoolean(reader.GetOrdinal("IsMutedByHost")),
                CanUnmute = reader.GetBoolean(reader.GetOrdinal("CanUnmute")),
                IsConnected = reader.GetBoolean(reader.GetOrdinal("IsConnected")),
                Score = reader.GetInt32(reader.GetOrdinal("Score")),
                JoinedAtUtc = reader.GetDateTime(reader.GetOrdinal("JoinedAtUtc")),
                LastSeenAtUtc = reader.GetDateTime(reader.GetOrdinal("LastSeenAtUtc"))
            },
            Room = new RoomRecord
            {
                RoomId = roomId,
                RoomName = reader.GetString(reader.GetOrdinal("RoomName")),
                RoomCode = reader.GetString(reader.GetOrdinal("RoomCode")),
                InviteToken = reader.GetString(reader.GetOrdinal("InviteToken")),
                Theme = reader.GetString(reader.GetOrdinal("Theme")),
                CurrentMode = reader.GetString(reader.GetOrdinal("CurrentMode")),
                ActiveGameType = reader.IsDBNull(reader.GetOrdinal("ActiveGameType")) ? null : reader.GetString(reader.GetOrdinal("ActiveGameType")),
                WaitingRoomEnabled = reader.GetBoolean(reader.GetOrdinal("WaitingRoomEnabled")),
                IsLocked = reader.GetBoolean(reader.GetOrdinal("IsLocked")),
                IsScreenSharing = reader.GetBoolean(reader.GetOrdinal("IsScreenSharing")),
                MaxParticipants = reader.GetInt32(reader.GetOrdinal("MaxParticipants")),
                Status = reader.GetString(reader.GetOrdinal("RoomStatus")),
                HasPassword = reader.GetBoolean(reader.GetOrdinal("HasPassword")),
                GraceExpiresAtUtc = reader.IsDBNull(reader.GetOrdinal("GraceExpiresAtUtc")) ? null : reader.GetDateTime(reader.GetOrdinal("GraceExpiresAtUtc"))
            }
        };
    }

    public async Task<List<ParticipantRecord>> GetParticipantsAsync(Guid roomId, string? statusFilter = null, CancellationToken ct = default)
    {
        var list = new List<ParticipantRecord>();
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);

        const string sql = """
            SELECT ParticipantId, RoomId, DisplayName, AvatarColor, AvatarEmoji,
                   IsHost, Status, IsMutedByHost, CanUnmute, IsConnected, Score,
                   JoinedAtUtc, LastSeenAtUtc
            FROM dbo.Participants
            WHERE RoomId = @RoomId
              AND (@Status IS NULL OR Status = @Status)
            ORDER BY IsHost DESC, Score DESC, JoinedAtUtc ASC;
            """;

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@Status", SqlDbType.VarChar, 16).Value = (object?)statusFilter ?? DBNull.Value;

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            list.Add(new ParticipantRecord
            {
                ParticipantId = reader.GetGuid(0),
                RoomId = reader.GetGuid(1),
                DisplayName = reader.GetString(2),
                AvatarColor = reader.GetString(3),
                AvatarEmoji = reader.GetString(4),
                IsHost = reader.GetBoolean(5),
                Status = reader.GetString(6),
                IsMutedByHost = reader.GetBoolean(7),
                CanUnmute = reader.GetBoolean(8),
                IsConnected = reader.GetBoolean(9),
                Score = reader.GetInt32(10),
                JoinedAtUtc = reader.GetDateTime(11),
                LastSeenAtUtc = reader.GetDateTime(12)
            });
        }
        return list;
    }

    public async Task<ModerateStatus> ModerateParticipantAsync(
        Guid roomId,
        Guid actorParticipantId,
        Guid targetParticipantId,
        string action,
        byte[]? clientFingerprintHash = null,
        string? reason = null,
        CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_ModerateParticipant", conn)
        {
            CommandType = CommandType.StoredProcedure
        };

        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@ActorParticipantId", SqlDbType.UniqueIdentifier).Value = actorParticipantId;
        cmd.Parameters.Add("@TargetParticipantId", SqlDbType.UniqueIdentifier).Value = targetParticipantId;
        cmd.Parameters.Add("@Action", SqlDbType.VarChar, 20).Value = action;
        cmd.Parameters.Add("@ClientFingerprintHash", SqlDbType.VarBinary, 32).Value = (object?)clientFingerprintHash ?? DBNull.Value;
        cmd.Parameters.Add("@Reason", SqlDbType.NVarChar, 200).Value = (object?)reason ?? DBNull.Value;

        var errOut = cmd.Parameters.Add("@ErrorCode", SqlDbType.Int);
        errOut.Direction = ParameterDirection.Output;

        await cmd.ExecuteNonQueryAsync(ct);
        return (ModerateStatus)(int)errOut.Value;
    }

    public async Task UpdateRoomStateAsync(
        Guid roomId,
        string? theme = null,
        string? currentMode = null,
        string? activeGameType = null,
        bool clearActiveGame = false,
        bool? isLocked = null,
        bool? waitingRoomEnabled = null,
        bool? isScreenSharing = null,
        CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_UpdateRoomState", conn)
        {
            CommandType = CommandType.StoredProcedure
        };

        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@Theme", SqlDbType.VarChar, 24).Value = (object?)theme ?? DBNull.Value;
        cmd.Parameters.Add("@CurrentMode", SqlDbType.VarChar, 16).Value = (object?)currentMode ?? DBNull.Value;
        cmd.Parameters.Add("@ActiveGameType", SqlDbType.VarChar, 32).Value = (object?)activeGameType ?? DBNull.Value;
        cmd.Parameters.Add("@ClearActiveGame", SqlDbType.Bit).Value = clearActiveGame;
        cmd.Parameters.Add("@IsLocked", SqlDbType.Bit).Value = (object?)isLocked ?? DBNull.Value;
        cmd.Parameters.Add("@WaitingRoomEnabled", SqlDbType.Bit).Value = (object?)waitingRoomEnabled ?? DBNull.Value;
        cmd.Parameters.Add("@IsScreenSharing", SqlDbType.Bit).Value = (object?)isScreenSharing ?? DBNull.Value;

        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task SetParticipantConnectedAsync(Guid participantId, bool isConnected, bool markLeft = false, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = """
            UPDATE dbo.Participants
            SET IsConnected = @IsConnected,
                Status = CASE WHEN @MarkLeft = 1 AND IsHost = 0 THEN 'Left' ELSE Status END,
                LastSeenAtUtc = SYSUTCDATETIME(),
                DisconnectedAtUtc = CASE WHEN @IsConnected = 0 THEN SYSUTCDATETIME() ELSE NULL END
            WHERE ParticipantId = @ParticipantId;
            """;

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@ParticipantId", SqlDbType.UniqueIdentifier).Value = participantId;
        cmd.Parameters.Add("@IsConnected", SqlDbType.Bit).Value = isConnected;
        cmd.Parameters.Add("@MarkLeft", SqlDbType.Bit).Value = markLeft;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<DateTime?> MarkHostDisconnectedAsync(Guid roomId, int graceSeconds = 90, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_MarkHostDisconnected", conn)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@GraceSeconds", SqlDbType.Int).Value = graceSeconds;

        var result = await cmd.ExecuteScalarAsync(ct);
        return result is DateTime dt ? dt : null;
    }

    public async Task MarkHostReconnectedAsync(Guid roomId, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_MarkHostReconnected", conn)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task DeleteRoomAndCleanupAsync(Guid roomId, string reason = "HOST_ENDED", CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_DeleteRoomAndCleanup", conn)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@Reason", SqlDbType.VarChar, 40).Value = reason;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<List<ExpiredRoomInfo>> GetExpiredRoomsAsync(CancellationToken ct = default)
    {
        var list = new List<ExpiredRoomInfo>();
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_GetExpiredRooms", conn)
        {
            CommandType = CommandType.StoredProcedure
        };

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            list.Add(new ExpiredRoomInfo
            {
                RoomId = reader.GetGuid(0),
                RoomName = reader.GetString(1),
                Status = reader.GetString(2)
            });
        }
        return list;
    }

    public async Task AddScoreAsync(Guid roomId, Guid participantId, int pointsDelta, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_UpdateParticipantScore", conn)
        {
            CommandType = CommandType.StoredProcedure
        };
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@ParticipantId", SqlDbType.UniqueIdentifier).Value = participantId;
        cmd.Parameters.Add("@PointsDelta", SqlDbType.Int).Value = pointsDelta;
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
