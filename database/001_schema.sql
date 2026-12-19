/* ============================================================================
   Roomverse - 001_schema.sql
   Purpose : Creates the Roomverse SQL Server database schema with strict
             constraints, case-insensitive unique indexes, cascading deletes,
             and covering indexes tuned for low-latency room operations.
   Notes   : Pure ADO.NET compatible — no ORM or EF migrations required.
   ============================================================================ */

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- Ensure we are inside the target database when run via setup-db.ps1.
-- (setup-db.ps1 creates [RoomverseDb] if missing and passes -d RoomverseDb.)

/* ----------------------------------------------------------------------------
   1. Rooms
   Stores active watch-party rooms. When a room is ended by the host or after
   the host disconnect grace period expires, deleting this row cascades to all
   room-scoped child tables so no orphaned data remains.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.Rooms', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Rooms
    (
        RoomId                 UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Rooms PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
        RoomName               NVARCHAR(60)     NOT NULL,
        -- Normalized lowercase trimmed name enforces global case-insensitive uniqueness.
        RoomNameNormalized     NVARCHAR(60)     NOT NULL,
        -- Short human-shareable secure room code (e.g., RV-8K4M-9P2Q).
        RoomCode               VARCHAR(16)      NOT NULL,
        -- Cryptographically random invitation token for invite links.
        InviteToken            VARCHAR(44)      NOT NULL,
        -- Optional PBKDF2-SHA256 room password hash & salt (NULL = open room).
        PasswordHash           VARBINARY(64)    NULL,
        PasswordSalt           VARBINARY(32)    NULL,
        HasPassword            BIT              NOT NULL CONSTRAINT DF_Rooms_HasPassword DEFAULT (0),
        -- Theme synced to everyone in the room.
        Theme                  VARCHAR(24)      NOT NULL CONSTRAINT DF_Rooms_Theme DEFAULT ('cinema'),
        -- Current synchronized mode: Lounge, Theatre, or Game.
        CurrentMode            VARCHAR(16)      NOT NULL CONSTRAINT DF_Rooms_CurrentMode DEFAULT ('Lounge'),
        -- Optional active game key (e.g., prisma, tictactoe, trivia, ...).
        ActiveGameType         VARCHAR(32)      NULL,
        -- Waiting room requires host approval before viewers enter.
        WaitingRoomEnabled     BIT              NOT NULL CONSTRAINT DF_Rooms_WaitingRoom DEFAULT (0),
        -- Locked rooms reject new join attempts (even with invite link).
        IsLocked               BIT              NOT NULL CONSTRAINT DF_Rooms_IsLocked DEFAULT (0),
        -- Whether the host is currently broadcasting their screen.
        IsScreenSharing        BIT              NOT NULL CONSTRAINT DF_Rooms_IsScreenSharing DEFAULT (0),
        MaxParticipants        INT              NOT NULL CONSTRAINT DF_Rooms_MaxParticipants DEFAULT (12),
        -- Lifecycle: Active, HostReconnecting, Closing.
        Status                 VARCHAR(24)      NOT NULL CONSTRAINT DF_Rooms_Status DEFAULT ('Active'),
        HostParticipantId      UNIQUEIDENTIFIER NULL,
        -- Set when host unexpectedly disconnects; cleanup deletes room after expiry.
        HostDisconnectAtUtc    DATETIME2(3)     NULL,
        GraceExpiresAtUtc      DATETIME2(3)     NULL,
        CreatedAtUtc           DATETIME2(3)     NOT NULL CONSTRAINT DF_Rooms_CreatedAtUtc DEFAULT (SYSUTCDATETIME()),
        UpdatedAtUtc           DATETIME2(3)     NOT NULL CONSTRAINT DF_Rooms_UpdatedAtUtc DEFAULT (SYSUTCDATETIME()),
        LastActivityAtUtc      DATETIME2(3)     NOT NULL CONSTRAINT DF_Rooms_LastActivityAtUtc DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT CK_Rooms_NameLength CHECK (LEN(LTRIM(RTRIM(RoomName))) BETWEEN 2 AND 60),
        CONSTRAINT CK_Rooms_Theme CHECK (Theme IN ('cinema', 'cozy', 'neon', 'rainy', 'space')),
        CONSTRAINT CK_Rooms_Mode CHECK (CurrentMode IN ('Lounge', 'Theatre', 'Game')),
        CONSTRAINT CK_Rooms_Status CHECK (Status IN ('Active', 'HostReconnecting', 'Closing')),
        CONSTRAINT CK_Rooms_MaxParticipants CHECK (MaxParticipants BETWEEN 2 AND 50),
        CONSTRAINT CK_Rooms_PasswordPair CHECK (
            (HasPassword = 0 AND PasswordHash IS NULL AND PasswordSalt IS NULL) OR
            (HasPassword = 1 AND PasswordHash IS NOT NULL AND PasswordSalt IS NOT NULL)
        )
    );

    -- Global case-insensitive unique room name constraint.
    CREATE UNIQUE INDEX UX_Rooms_RoomNameNormalized ON dbo.Rooms (RoomNameNormalized);
    CREATE UNIQUE INDEX UX_Rooms_RoomCode ON dbo.Rooms (RoomCode);
    CREATE UNIQUE INDEX UX_Rooms_InviteToken ON dbo.Rooms (InviteToken);
    -- Fast lookup for the background cleanup worker scanning expired grace windows.
    CREATE INDEX IX_Rooms_GraceExpiry ON dbo.Rooms (Status, GraceExpiresAtUtc) WHERE GraceExpiresAtUtc IS NOT NULL;
    CREATE INDEX IX_Rooms_LastActivity ON dbo.Rooms (LastActivityAtUtc);
END
GO

/* ----------------------------------------------------------------------------
   2. Participants
   Anonymous session records scoped to a single room. Raw session tokens are
   NEVER stored; only SHA-256 hashes (SessionTokenHash) are persisted.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.Participants', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Participants
    (
        ParticipantId          UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Participants PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
        RoomId                 UNIQUEIDENTIFIER NOT NULL,
        DisplayName            NVARCHAR(32)     NOT NULL,
        DisplayNameNormalized  NVARCHAR(32)     NOT NULL,
        AvatarColor            VARCHAR(16)      NOT NULL CONSTRAINT DF_Participants_AvatarColor DEFAULT ('#f59e0b'),
        AvatarEmoji            NVARCHAR(16)     NOT NULL CONSTRAINT DF_Participants_AvatarEmoji DEFAULT (N'star'),
        SessionTokenHash       VARBINARY(32)    NOT NULL,
        IsHost                 BIT              NOT NULL CONSTRAINT DF_Participants_IsHost DEFAULT (0),
        -- Approval status: Approved, Pending, Rejected, Kicked, Banned, Left.
        Status                 VARCHAR(16)      NOT NULL CONSTRAINT DF_Participants_Status DEFAULT ('Approved'),
        IsMutedByHost          BIT              NOT NULL CONSTRAINT DF_Participants_IsMutedByHost DEFAULT (0),
        CanUnmute              BIT              NOT NULL CONSTRAINT DF_Participants_CanUnmute DEFAULT (1),
        IsConnected            BIT              NOT NULL CONSTRAINT DF_Participants_IsConnected DEFAULT (1),
        Score                  INT              NOT NULL CONSTRAINT DF_Participants_Score DEFAULT (0),
        JoinedAtUtc            DATETIME2(3)     NOT NULL CONSTRAINT DF_Participants_JoinedAtUtc DEFAULT (SYSUTCDATETIME()),
        LastSeenAtUtc          DATETIME2(3)     NOT NULL CONSTRAINT DF_Participants_LastSeenAtUtc DEFAULT (SYSUTCDATETIME()),
        DisconnectedAtUtc      DATETIME2(3)     NULL,

        CONSTRAINT FK_Participants_Rooms FOREIGN KEY (RoomId) REFERENCES dbo.Rooms(RoomId) ON DELETE CASCADE,
        CONSTRAINT CK_Participants_NameLength CHECK (LEN(LTRIM(RTRIM(DisplayName))) BETWEEN 2 AND 32),
        CONSTRAINT CK_Participants_Status CHECK (Status IN ('Approved', 'Pending', 'Rejected', 'Kicked', 'Banned', 'Left'))
    );

    -- Enforce unique usernames per room (case-insensitive) among active/pending/banned slots.
    -- Participants who Left/Kicked/Rejected release their name so they or others can rejoin cleanly.
    CREATE UNIQUE INDEX UX_Participants_Room_NameActive
        ON dbo.Participants (RoomId, DisplayNameNormalized)
        WHERE Status IN ('Approved', 'Pending', 'Banned');

    CREATE UNIQUE INDEX UX_Participants_SessionTokenHash ON dbo.Participants (SessionTokenHash);
    CREATE INDEX IX_Participants_Room_Status ON dbo.Participants (RoomId, Status, IsConnected);
END
GO

/* ----------------------------------------------------------------------------
   3. BannedIdentifiers
   Tracks banned username hashes and optional IP hashes per room so a banned
   participant cannot simply clear cookies and rejoin with the same identity.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.BannedIdentifiers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BannedIdentifiers
    (
        BanId                  UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_BannedIdentifiers PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
        RoomId                 UNIQUEIDENTIFIER NOT NULL,
        DisplayNameNormalized  NVARCHAR(32)     NULL,
        ClientFingerprintHash  VARBINARY(32)    NULL,
        Reason                 NVARCHAR(200)    NULL,
        BannedByParticipantId  UNIQUEIDENTIFIER NOT NULL,
        BannedAtUtc            DATETIME2(3)     NOT NULL CONSTRAINT DF_BannedIdentifiers_At DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT FK_Banned_Rooms FOREIGN KEY (RoomId) REFERENCES dbo.Rooms(RoomId) ON DELETE CASCADE
    );

    CREATE INDEX IX_Banned_Room_Name ON dbo.BannedIdentifiers (RoomId, DisplayNameNormalized);
    CREATE INDEX IX_Banned_Room_Fingerprint ON dbo.BannedIdentifiers (RoomId, ClientFingerprintHash);
END
GO

/* ----------------------------------------------------------------------------
   4. ChatMessages
   Real-time room chat supporting replies, stickers, GIFs, virtual gifts, and
   system announcements. Deleted automatically when the room is deleted.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.ChatMessages', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ChatMessages
    (
        MessageId              UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ChatMessages PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
        RoomId                 UNIQUEIDENTIFIER NOT NULL,
        ParticipantId          UNIQUEIDENTIFIER NULL,
        SenderName             NVARCHAR(32)     NOT NULL,
        SenderAvatarColor      VARCHAR(16)      NOT NULL CONSTRAINT DF_ChatMessages_Color DEFAULT ('#f59e0b'),
        SenderAvatarEmoji      NVARCHAR(16)     NOT NULL CONSTRAINT DF_ChatMessages_Emoji DEFAULT (N'star'),
        -- Type: Text, Sticker, Gif, Gift, System, Surprise.
        MessageType            VARCHAR(16)      NOT NULL CONSTRAINT DF_ChatMessages_Type DEFAULT ('Text'),
        Content                NVARCHAR(1000)   NOT NULL,
        MediaRef               NVARCHAR(500)    NULL,
        ReplyToMessageId       UNIQUEIDENTIFIER NULL,
        ReplyToSnippet         NVARCHAR(120)    NULL,
        ReactionsJson          NVARCHAR(MAX)    NULL,
        IsRevealed             BIT              NOT NULL CONSTRAINT DF_ChatMessages_Revealed DEFAULT (1),
        CreatedAtUtc           DATETIME2(3)     NOT NULL CONSTRAINT DF_ChatMessages_CreatedAtUtc DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT FK_ChatMessages_Rooms FOREIGN KEY (RoomId) REFERENCES dbo.Rooms(RoomId) ON DELETE CASCADE,
        CONSTRAINT CK_ChatMessages_Type CHECK (MessageType IN ('Text', 'Sticker', 'Gif', 'Gift', 'System', 'Surprise'))
    );

    CREATE INDEX IX_ChatMessages_Room_Created ON dbo.ChatMessages (RoomId, CreatedAtUtc DESC);
END
GO

/* ----------------------------------------------------------------------------
   5. PlaylistItems
   Shared room watch/listen playlist synced across participants.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.PlaylistItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PlaylistItems
    (
        ItemId                 UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_PlaylistItems PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
        RoomId                 UNIQUEIDENTIFIER NOT NULL,
        Title                  NVARCHAR(140)    NOT NULL,
        MediaUrl               NVARCHAR(500)    NOT NULL,
        MediaKind              VARCHAR(16)      NOT NULL CONSTRAINT DF_Playlist_Kind DEFAULT ('youtube'),
        AddedByParticipantId   UNIQUEIDENTIFIER NOT NULL,
        AddedByName            NVARCHAR(32)     NOT NULL,
        Votes                  INT              NOT NULL CONSTRAINT DF_Playlist_Votes DEFAULT (1),
        SortOrder              INT              NOT NULL CONSTRAINT DF_Playlist_Order DEFAULT (0),
        IsCurrent              BIT              NOT NULL CONSTRAINT DF_Playlist_IsCurrent DEFAULT (0),
        CreatedAtUtc           DATETIME2(3)     NOT NULL CONSTRAINT DF_Playlist_Created DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT FK_Playlist_Rooms FOREIGN KEY (RoomId) REFERENCES dbo.Rooms(RoomId) ON DELETE CASCADE,
        CONSTRAINT CK_Playlist_Kind CHECK (MediaKind IN ('youtube', 'audio', 'video', 'link'))
    );

    CREATE INDEX IX_Playlist_Room ON dbo.PlaylistItems (RoomId, IsCurrent DESC, SortOrder ASC, CreatedAtUtc ASC);
END
GO

/* ----------------------------------------------------------------------------
   6. Polls & PollVotes
   Live room polls with one vote per participant enforced by composite UNIQUE.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.Polls', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Polls
    (
        PollId                 UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_Polls PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
        RoomId                 UNIQUEIDENTIFIER NOT NULL,
        Question               NVARCHAR(240)    NOT NULL,
        OptionsJson            NVARCHAR(MAX)    NOT NULL,
        CreatedByParticipantId UNIQUEIDENTIFIER NOT NULL,
        CreatedByName          NVARCHAR(32)     NOT NULL,
        IsClosed               BIT              NOT NULL CONSTRAINT DF_Polls_IsClosed DEFAULT (0),
        CreatedAtUtc           DATETIME2(3)     NOT NULL CONSTRAINT DF_Polls_Created DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT FK_Polls_Rooms FOREIGN KEY (RoomId) REFERENCES dbo.Rooms(RoomId) ON DELETE CASCADE
    );

    CREATE INDEX IX_Polls_Room ON dbo.Polls (RoomId, CreatedAtUtc DESC);
END
GO

IF OBJECT_ID(N'dbo.PollVotes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PollVotes
    (
        PollId                 UNIQUEIDENTIFIER NOT NULL,
        ParticipantId          UNIQUEIDENTIFIER NOT NULL,
        OptionIndex            INT              NOT NULL,
        VotedAtUtc             DATETIME2(3)     NOT NULL CONSTRAINT DF_PollVotes_At DEFAULT (SYSUTCDATETIME()),

        CONSTRAINT PK_PollVotes PRIMARY KEY (PollId, ParticipantId),
        CONSTRAINT FK_PollVotes_Polls FOREIGN KEY (PollId) REFERENCES dbo.Polls(PollId) ON DELETE CASCADE
    );
END
GO

/* ----------------------------------------------------------------------------
   7. GamePrompts
   Curated original prompts for Truth or Dare, Would You Rather, Never Have I
   Ever, Couple Quiz, Trivia, Pictionary, Charades, and Date-Night activities.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.GamePrompts', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GamePrompts
    (
        PromptId               INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_GamePrompts PRIMARY KEY,
        GameType               VARCHAR(32)       NOT NULL,
        Category               VARCHAR(32)       NOT NULL CONSTRAINT DF_GamePrompts_Category DEFAULT ('general'),
        PromptText             NVARCHAR(400)     NOT NULL,
        OptionAText            NVARCHAR(180)     NULL,
        OptionBText            NVARCHAR(180)     NULL,
        ChoicesJson            NVARCHAR(MAX)     NULL,
        CorrectAnswerIndex     INT               NULL,
        Difficulty             VARCHAR(16)       NOT NULL CONSTRAINT DF_GamePrompts_Difficulty DEFAULT ('medium'),
        CreatedAtUtc           DATETIME2(3)      NOT NULL CONSTRAINT DF_GamePrompts_Created DEFAULT (SYSUTCDATETIME())
    );

    CREATE INDEX IX_GamePrompts_Type_Category ON dbo.GamePrompts (GameType, Category);
END
GO

/* ----------------------------------------------------------------------------
   8. GameSessions
   Persists game session summaries & final leaderboard results per room so
   rematches and room leaderboards survive reconnects cleanly.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.GameSessions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GameSessions
    (
        SessionId              UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_GameSessions PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
        RoomId                 UNIQUEIDENTIFIER NOT NULL,
        GameType               VARCHAR(32)      NOT NULL,
        WinnerName             NVARCHAR(32)     NULL,
        StateJson              NVARCHAR(MAX)    NULL,
        Status                 VARCHAR(16)      NOT NULL CONSTRAINT DF_GameSessions_Status DEFAULT ('Active'),
        StartedAtUtc           DATETIME2(3)     NOT NULL CONSTRAINT DF_GameSessions_Started DEFAULT (SYSUTCDATETIME()),
        EndedAtUtc             DATETIME2(3)     NULL,

        CONSTRAINT FK_GameSessions_Rooms FOREIGN KEY (RoomId) REFERENCES dbo.Rooms(RoomId) ON DELETE CASCADE,
        CONSTRAINT CK_GameSessions_Status CHECK (Status IN ('Active', 'Completed', 'Cancelled'))
    );

    CREATE INDEX IX_GameSessions_Room ON dbo.GameSessions (RoomId, StartedAtUtc DESC);
END
GO

/* ----------------------------------------------------------------------------
   9. SecurityAuditLog
   Lightweight audit trail for host moderation actions and security events.
   RoomId is nullable so deletion events remain traceable briefly if needed.
   ---------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.SecurityAuditLog', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.SecurityAuditLog
    (
        AuditId                BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_SecurityAuditLog PRIMARY KEY,
        RoomId                 UNIQUEIDENTIFIER     NULL,
        ActorParticipantId     UNIQUEIDENTIFIER     NULL,
        ActionType             VARCHAR(40)          NOT NULL,
        TargetInfo             NVARCHAR(200)        NULL,
        CreatedAtUtc           DATETIME2(3)         NOT NULL CONSTRAINT DF_Audit_Created DEFAULT (SYSUTCDATETIME())
    );

    CREATE INDEX IX_SecurityAuditLog_Room ON dbo.SecurityAuditLog (RoomId, CreatedAtUtc DESC);
END
GO
