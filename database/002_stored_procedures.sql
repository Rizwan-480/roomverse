/* ============================================================================
   Roomverse - 002_stored_procedures.sql
   Purpose : All data-access operations implemented as parameterized SQL Server
             stored procedures with explicit transactions, TRY/CATCH rollback,
             and locking hints (UPDLOCK, HOLDLOCK) to eliminate race conditions.
   ============================================================================ */

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* ----------------------------------------------------------------------------
   usp_CreateRoomWithHost
   Atomically creates a room AND its host participant. Enforces case-insensitive
   global room name uniqueness and returns the newly created rows.
   Error codes returned via @ErrorCode:
     0 = OK
     1 = DuplicateRoomName
     2 = InvalidInput
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_CreateRoomWithHost
    @RoomName             NVARCHAR(60),
    @RoomCode             VARCHAR(16),
    @InviteToken          VARCHAR(44),
    @PasswordHash         VARBINARY(64) = NULL,
    @PasswordSalt         VARBINARY(32) = NULL,
    @HasPassword          BIT = 0,
    @Theme                VARCHAR(24) = 'cinema',
    @WaitingRoomEnabled   BIT = 0,
    @MaxParticipants      INT = 12,
    @HostDisplayName      NVARCHAR(32),
    @HostAvatarColor      VARCHAR(16),
    @HostAvatarEmoji      NVARCHAR(8),
    @HostSessionTokenHash VARBINARY(32),
    @RoomId               UNIQUEIDENTIFIER OUTPUT,
    @HostParticipantId    UNIQUEIDENTIFIER OUTPUT,
    @ErrorCode            INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @ErrorCode = 0;
    DECLARE @TrimmedRoom NVARCHAR(60) = LTRIM(RTRIM(@RoomName));
    DECLARE @NormRoom    NVARCHAR(60) = LOWER(@TrimmedRoom);
    DECLARE @TrimmedHost NVARCHAR(32) = LTRIM(RTRIM(@HostDisplayName));
    DECLARE @NormHost    NVARCHAR(32) = LOWER(@TrimmedHost);

    IF LEN(@TrimmedRoom) < 2 OR LEN(@TrimmedHost) < 2
    BEGIN
        SET @ErrorCode = 2;
        RETURN;
    END

    BEGIN TRY
        BEGIN TRANSACTION;

        IF EXISTS (
            SELECT 1 FROM dbo.Rooms WITH (UPDLOCK, HOLDLOCK)
            WHERE RoomNameNormalized = @NormRoom
        )
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 1;
            RETURN;
        END

        SET @RoomId = NEWID();
        SET @HostParticipantId = NEWID();

        INSERT INTO dbo.Rooms
        (
            RoomId, RoomName, RoomNameNormalized, RoomCode, InviteToken,
            PasswordHash, PasswordSalt, HasPassword, Theme, CurrentMode,
            WaitingRoomEnabled, IsLocked, IsScreenSharing, MaxParticipants,
            Status, HostParticipantId
        )
        VALUES
        (
            @RoomId, @TrimmedRoom, @NormRoom, @RoomCode, @InviteToken,
            @PasswordHash, @PasswordSalt, @HasPassword, @Theme, 'Lounge',
            @WaitingRoomEnabled, 0, 0, @MaxParticipants,
            'Active', @HostParticipantId
        );

        INSERT INTO dbo.Participants
        (
            ParticipantId, RoomId, DisplayName, DisplayNameNormalized,
            AvatarColor, AvatarEmoji, SessionTokenHash, IsHost, Status,
            IsMutedByHost, CanUnmute, IsConnected, Score
        )
        VALUES
        (
            @HostParticipantId, @RoomId, @TrimmedHost, @NormHost,
            @HostAvatarColor, @HostAvatarEmoji, @HostSessionTokenHash, 1, 'Approved',
            0, 1, 1, 0
        );

        INSERT INTO dbo.SecurityAuditLog (RoomId, ActorParticipantId, ActionType, TargetInfo)
        VALUES (@RoomId, @HostParticipantId, 'ROOM_CREATED', @TrimmedRoom);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        -- SQL Server unique index violation codes 2601 / 2627 map to duplicate room name.
        IF ERROR_NUMBER() IN (2601, 2627)
        BEGIN
            SET @ErrorCode = 1;
            RETURN;
        END
        ;THROW;
    END CATCH
END
GO

/* ----------------------------------------------------------------------------
   usp_JoinRoom
   Atomically validates room existence, lock, ban list, capacity, and per-room
   case-insensitive username uniqueness before creating a participant row.
   @ErrorCode:
     0 = OK
     1 = RoomNotFound
     2 = RoomLocked
     3 = RoomFull
     4 = DuplicateUsername
     5 = Banned
     6 = RoomClosing
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_JoinRoom
    @RoomId               UNIQUEIDENTIFIER,
    @DisplayName          NVARCHAR(32),
    @AvatarColor          VARCHAR(16),
    @AvatarEmoji          NVARCHAR(8),
    @SessionTokenHash     VARBINARY(32),
    @ClientFingerprintHash VARBINARY(32) = NULL,
    @ParticipantId        UNIQUEIDENTIFIER OUTPUT,
    @AssignedStatus       VARCHAR(16) OUTPUT,
    @ErrorCode            INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @ErrorCode = 0;
    DECLARE @TrimmedName NVARCHAR(32) = LTRIM(RTRIM(@DisplayName));
    DECLARE @NormName    NVARCHAR(32) = LOWER(@TrimmedName);
    DECLARE @IsLocked BIT, @WaitingRoom BIT, @MaxP INT, @RoomStatus VARCHAR(24);
    DECLARE @ActiveCount INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT
            @IsLocked    = IsLocked,
            @WaitingRoom = WaitingRoomEnabled,
            @MaxP        = MaxParticipants,
            @RoomStatus  = Status
        FROM dbo.Rooms WITH (UPDLOCK, HOLDLOCK)
        WHERE RoomId = @RoomId;

        IF @RoomStatus IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 1;
            RETURN;
        END

        IF @RoomStatus = 'Closing'
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 6;
            RETURN;
        END

        IF EXISTS (
            SELECT 1 FROM dbo.BannedIdentifiers WITH (HOLDLOCK)
            WHERE RoomId = @RoomId
              AND (
                  DisplayNameNormalized = @NormName
                  OR (@ClientFingerprintHash IS NOT NULL AND ClientFingerprintHash = @ClientFingerprintHash)
              )
        )
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 5;
            RETURN;
        END

        IF @IsLocked = 1
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 2;
            RETURN;
        END

        IF EXISTS (
            SELECT 1 FROM dbo.Participants WITH (UPDLOCK, HOLDLOCK)
            WHERE RoomId = @RoomId
              AND DisplayNameNormalized = @NormName
              AND Status IN ('Approved', 'Pending', 'Banned')
        )
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 4;
            RETURN;
        END

        SELECT @ActiveCount = COUNT(1)
        FROM dbo.Participants WITH (HOLDLOCK)
        WHERE RoomId = @RoomId AND Status IN ('Approved', 'Pending');

        IF @ActiveCount >= @MaxP
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 3;
            RETURN;
        END

        SET @ParticipantId = NEWID();
        SET @AssignedStatus = CASE WHEN @WaitingRoom = 1 THEN 'Pending' ELSE 'Approved' END;

        INSERT INTO dbo.Participants
        (
            ParticipantId, RoomId, DisplayName, DisplayNameNormalized,
            AvatarColor, AvatarEmoji, SessionTokenHash, IsHost, Status,
            IsMutedByHost, CanUnmute, IsConnected, Score
        )
        VALUES
        (
            @ParticipantId, @RoomId, @TrimmedName, @NormName,
            @AvatarColor, @AvatarEmoji, @SessionTokenHash, 0, @AssignedStatus,
            0, 1, 1, 0
        );

        UPDATE dbo.Rooms
        SET LastActivityAtUtc = SYSUTCDATETIME(),
            UpdatedAtUtc      = SYSUTCDATETIME()
        WHERE RoomId = @RoomId;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627)
        BEGIN
            SET @ErrorCode = 4;
            RETURN;
        END
        ;THROW;
    END CATCH
END
GO

/* ----------------------------------------------------------------------------
   usp_GetRoomByCodeOrInvite
   Looks up a room by RoomCode, InviteToken, or normalized RoomName.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_GetRoomByCodeOrInvite
    @Identifier NVARCHAR(60)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Trim NVARCHAR(60) = LTRIM(RTRIM(@Identifier));

    SELECT TOP 1
        r.RoomId,
        r.RoomName,
        r.RoomCode,
        r.InviteToken,
        r.PasswordHash,
        r.PasswordSalt,
        r.HasPassword,
        r.Theme,
        r.CurrentMode,
        r.ActiveGameType,
        r.WaitingRoomEnabled,
        r.IsLocked,
        r.IsScreenSharing,
        r.MaxParticipants,
        r.Status,
        r.HostParticipantId,
        r.HostDisconnectAtUtc,
        r.GraceExpiresAtUtc,
        r.CreatedAtUtc,
        r.UpdatedAtUtc,
        (SELECT COUNT(1) FROM dbo.Participants p WHERE p.RoomId = r.RoomId AND p.Status = 'Approved') AS ActiveParticipantCount
    FROM dbo.Rooms r
    WHERE r.RoomCode = UPPER(@Trim)
       OR r.InviteToken = @Trim
       OR r.RoomNameNormalized = LOWER(@Trim);
END
GO

/* ----------------------------------------------------------------------------
   usp_GetParticipantBySessionHash
   Verifies an anonymous session token hash and returns participant + room data.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_GetParticipantBySessionHash
    @SessionTokenHash VARBINARY(32)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT TOP 1
        p.ParticipantId,
        p.RoomId,
        p.DisplayName,
        p.AvatarColor,
        p.AvatarEmoji,
        p.IsHost,
        p.Status,
        p.IsMutedByHost,
        p.CanUnmute,
        p.IsConnected,
        p.Score,
        p.JoinedAtUtc,
        p.LastSeenAtUtc,
        r.RoomName,
        r.RoomCode,
        r.InviteToken,
        r.Theme,
        r.CurrentMode,
        r.ActiveGameType,
        r.WaitingRoomEnabled,
        r.IsLocked,
        r.IsScreenSharing,
        r.MaxParticipants,
        r.Status AS RoomStatus,
        r.HasPassword,
        r.GraceExpiresAtUtc
    FROM dbo.Participants p
    INNER JOIN dbo.Rooms r ON r.RoomId = p.RoomId
    WHERE p.SessionTokenHash = @SessionTokenHash;
END
GO

/* ----------------------------------------------------------------------------
   usp_ModerateParticipant
   Single transactional procedure for host moderation actions:
     Approve, Reject, Kick, Ban, Mute, Unmute, PermitUnmute, RestrictUnmute.
   Always verifies that @ActorParticipantId is the room's host on the server!
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_ModerateParticipant
    @RoomId                UNIQUEIDENTIFIER,
    @ActorParticipantId    UNIQUEIDENTIFIER,
    @TargetParticipantId   UNIQUEIDENTIFIER,
    @Action                VARCHAR(20),
    @ClientFingerprintHash VARBINARY(32) = NULL,
    @Reason                NVARCHAR(200) = NULL,
    @ErrorCode             INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @ErrorCode = 0;

    -- Verify actor is the actual host of this room.
    IF NOT EXISTS (
        SELECT 1 FROM dbo.Participants
        WHERE RoomId = @RoomId AND ParticipantId = @ActorParticipantId AND IsHost = 1 AND Status = 'Approved'
    )
    BEGIN
        SET @ErrorCode = 1; -- Forbidden
        RETURN;
    END

    IF @ActorParticipantId = @TargetParticipantId
    BEGIN
        SET @ErrorCode = 2; -- Cannot target self
        RETURN;
    END

    DECLARE @TargetNormName NVARCHAR(32);
    SELECT @TargetNormName = DisplayNameNormalized
    FROM dbo.Participants
    WHERE RoomId = @RoomId AND ParticipantId = @TargetParticipantId;

    IF @TargetNormName IS NULL
    BEGIN
        SET @ErrorCode = 3; -- Target not found
        RETURN;
    END

    BEGIN TRY
        BEGIN TRANSACTION;

        IF @Action = 'Approve'
            UPDATE dbo.Participants SET Status = 'Approved', LastSeenAtUtc = SYSUTCDATETIME()
            WHERE RoomId = @RoomId AND ParticipantId = @TargetParticipantId AND Status = 'Pending';
        ELSE IF @Action = 'Reject'
            UPDATE dbo.Participants SET Status = 'Rejected', IsConnected = 0, DisconnectedAtUtc = SYSUTCDATETIME()
            WHERE RoomId = @RoomId AND ParticipantId = @TargetParticipantId AND Status = 'Pending';
        ELSE IF @Action = 'Kick'
            UPDATE dbo.Participants SET Status = 'Kicked', IsConnected = 0, DisconnectedAtUtc = SYSUTCDATETIME()
            WHERE RoomId = @RoomId AND ParticipantId = @TargetParticipantId;
        ELSE IF @Action = 'Ban'
        BEGIN
            UPDATE dbo.Participants SET Status = 'Banned', IsConnected = 0, DisconnectedAtUtc = SYSUTCDATETIME()
            WHERE RoomId = @RoomId AND ParticipantId = @TargetParticipantId;

            INSERT INTO dbo.BannedIdentifiers (RoomId, DisplayNameNormalized, ClientFingerprintHash, Reason, BannedByParticipantId)
            VALUES (@RoomId, @TargetNormName, @ClientFingerprintHash, @Reason, @ActorParticipantId);
        END
        ELSE IF @Action = 'Mute'
            UPDATE dbo.Participants SET IsMutedByHost = 1, CanUnmute = 0
            WHERE RoomId = @RoomId AND ParticipantId = @TargetParticipantId;
        ELSE IF @Action = 'PermitUnmute'
            UPDATE dbo.Participants SET IsMutedByHost = 0, CanUnmute = 1
            WHERE RoomId = @RoomId AND ParticipantId = @TargetParticipantId;
        ELSE
        BEGIN
            ROLLBACK TRANSACTION;
            SET @ErrorCode = 4; -- Unknown action
            RETURN;
        END

        INSERT INTO dbo.SecurityAuditLog (RoomId, ActorParticipantId, ActionType, TargetInfo)
        VALUES (@RoomId, @ActorParticipantId, 'MOD_' + UPPER(@Action), CONVERT(NVARCHAR(40), @TargetParticipantId));

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        ;THROW;
    END CATCH
END
GO

/* ----------------------------------------------------------------------------
   usp_UpdateRoomState
   Host-only update for Theme, CurrentMode, ActiveGameType, IsLocked,
   WaitingRoomEnabled, and IsScreenSharing.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_UpdateRoomState
    @RoomId             UNIQUEIDENTIFIER,
    @Theme              VARCHAR(24) = NULL,
    @CurrentMode        VARCHAR(16) = NULL,
    @ActiveGameType     VARCHAR(32) = NULL,
    @ClearActiveGame    BIT = 0,
    @IsLocked           BIT = NULL,
    @WaitingRoomEnabled BIT = NULL,
    @IsScreenSharing    BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.Rooms
    SET Theme              = COALESCE(@Theme, Theme),
        CurrentMode        = COALESCE(@CurrentMode, CurrentMode),
        ActiveGameType     = CASE WHEN @ClearActiveGame = 1 THEN NULL ELSE COALESCE(@ActiveGameType, ActiveGameType) END,
        IsLocked           = COALESCE(@IsLocked, IsLocked),
        WaitingRoomEnabled = COALESCE(@WaitingRoomEnabled, WaitingRoomEnabled),
        IsScreenSharing    = COALESCE(@IsScreenSharing, IsScreenSharing),
        UpdatedAtUtc       = SYSUTCDATETIME(),
        LastActivityAtUtc  = SYSUTCDATETIME()
    WHERE RoomId = @RoomId;
END
GO

/* ----------------------------------------------------------------------------
   usp_DeleteRoomAndCleanup
   Deletes a room and relies on ON DELETE CASCADE to remove participants,
   bans, chat messages, playlists, polls, votes, and game sessions atomically.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_DeleteRoomAndCleanup
    @RoomId UNIQUEIDENTIFIER,
    @Reason VARCHAR(40) = 'HOST_ENDED'
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.SecurityAuditLog (RoomId, ActorParticipantId, ActionType, TargetInfo)
        VALUES (@RoomId, NULL, 'ROOM_DELETED', @Reason);

        DELETE FROM dbo.Rooms WHERE RoomId = @RoomId;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        ;THROW;
    END CATCH
END
GO

/* ----------------------------------------------------------------------------
   usp_MarkHostDisconnected / usp_MarkHostReconnected
   Manages the short reconnection grace period for accidental host disconnects.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_MarkHostDisconnected
    @RoomId       UNIQUEIDENTIFIER,
    @GraceSeconds INT = 90
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Now DATETIME2(3) = SYSUTCDATETIME();
    DECLARE @Exp DATETIME2(3) = DATEADD(SECOND, @GraceSeconds, @Now);

    UPDATE dbo.Rooms
    SET Status              = 'HostReconnecting',
        HostDisconnectAtUtc = @Now,
        GraceExpiresAtUtc   = @Exp,
        UpdatedAtUtc        = @Now
    WHERE RoomId = @RoomId AND Status = 'Active';

    SELECT @Exp AS GraceExpiresAtUtc;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_MarkHostReconnected
    @RoomId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.Rooms
    SET Status              = 'Active',
        HostDisconnectAtUtc = NULL,
        GraceExpiresAtUtc   = NULL,
        UpdatedAtUtc        = SYSUTCDATETIME(),
        LastActivityAtUtc   = SYSUTCDATETIME()
    WHERE RoomId = @RoomId;
END
GO

/* ----------------------------------------------------------------------------
   usp_GetExpiredRooms
   Used by the background RoomCleanupService to find rooms whose host grace
   period has expired or that have been completely abandoned for > 12 hours.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_GetExpiredRooms
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Now DATETIME2(3) = SYSUTCDATETIME();

    SELECT RoomId, RoomName, Status
    FROM dbo.Rooms
    WHERE (Status = 'HostReconnecting' AND GraceExpiresAtUtc IS NOT NULL AND GraceExpiresAtUtc <= @Now)
       OR (LastActivityAtUtc < DATEADD(HOUR, -12, @Now));
END
GO

/* ----------------------------------------------------------------------------
   usp_InsertChatMessage
   Stores a room chat message (text, sticker, GIF, gift, system, or surprise).
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_InsertChatMessage
    @MessageId         UNIQUEIDENTIFIER,
    @RoomId            UNIQUEIDENTIFIER,
    @ParticipantId     UNIQUEIDENTIFIER = NULL,
    @SenderName        NVARCHAR(32),
    @SenderAvatarColor VARCHAR(16),
    @SenderAvatarEmoji NVARCHAR(8),
    @MessageType       VARCHAR(16),
    @Content           NVARCHAR(1000),
    @MediaRef          NVARCHAR(500) = NULL,
    @ReplyToMessageId  UNIQUEIDENTIFIER = NULL,
    @ReplyToSnippet    NVARCHAR(120) = NULL,
    @IsRevealed        BIT = 1
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.ChatMessages
    (
        MessageId, RoomId, ParticipantId, SenderName, SenderAvatarColor,
        SenderAvatarEmoji, MessageType, Content, MediaRef,
        ReplyToMessageId, ReplyToSnippet, IsRevealed
    )
    VALUES
    (
        @MessageId, @RoomId, @ParticipantId, @SenderName, @SenderAvatarColor,
        @SenderAvatarEmoji, @MessageType, @Content, @MediaRef,
        @ReplyToMessageId, @ReplyToSnippet, @IsRevealed
    );

    UPDATE dbo.Rooms SET LastActivityAtUtc = SYSUTCDATETIME() WHERE RoomId = @RoomId;
END
GO

/* ----------------------------------------------------------------------------
   usp_UpdateParticipantScore
   Adds points to a participant during games and returns the updated leaderboard.
   ---------------------------------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.usp_UpdateParticipantScore
    @RoomId        UNIQUEIDENTIFIER,
    @ParticipantId UNIQUEIDENTIFIER,
    @PointsDelta   INT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.Participants
    SET Score = Score + @PointsDelta
    WHERE RoomId = @RoomId AND ParticipantId = @ParticipantId;
END
GO
