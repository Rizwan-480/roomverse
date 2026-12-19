using System.Data;
using System.Text.Json;
using Microsoft.Data.SqlClient;
using Roomverse.Core.Domain;

namespace Roomverse.Data;

/// <summary>
/// Pure ADO.NET repository for Chat, Reactions, Shared Playlists, Polls,
/// Surprise Messages, and seeded Game Prompts.
/// </summary>
public sealed class ActivityRepository
{
    private readonly ISqlConnectionFactory _factory;

    public ActivityRepository(ISqlConnectionFactory factory)
    {
        _factory = factory;
    }

    public async Task InsertChatMessageAsync(ChatMessageRecord msg, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var cmd = new SqlCommand("dbo.usp_InsertChatMessage", conn)
        {
            CommandType = CommandType.StoredProcedure
        };

        cmd.Parameters.Add("@MessageId", SqlDbType.UniqueIdentifier).Value = msg.MessageId;
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = msg.RoomId;
        cmd.Parameters.Add("@ParticipantId", SqlDbType.UniqueIdentifier).Value = (object?)msg.ParticipantId ?? DBNull.Value;
        cmd.Parameters.Add("@SenderName", SqlDbType.NVarChar, 32).Value = msg.SenderName;
        cmd.Parameters.Add("@SenderAvatarColor", SqlDbType.VarChar, 16).Value = msg.SenderAvatarColor;
        cmd.Parameters.Add("@SenderAvatarEmoji", SqlDbType.NVarChar, 8).Value = msg.SenderAvatarEmoji;
        cmd.Parameters.Add("@MessageType", SqlDbType.VarChar, 16).Value = msg.MessageType;
        cmd.Parameters.Add("@Content", SqlDbType.NVarChar, 1000).Value = msg.Content;
        cmd.Parameters.Add("@MediaRef", SqlDbType.NVarChar, 500).Value = (object?)msg.MediaRef ?? DBNull.Value;
        cmd.Parameters.Add("@ReplyToMessageId", SqlDbType.UniqueIdentifier).Value = (object?)msg.ReplyToMessageId ?? DBNull.Value;
        cmd.Parameters.Add("@ReplyToSnippet", SqlDbType.NVarChar, 120).Value = (object?)msg.ReplyToSnippet ?? DBNull.Value;
        cmd.Parameters.Add("@IsRevealed", SqlDbType.Bit).Value = msg.IsRevealed;

        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<List<ChatMessageRecord>> GetRecentMessagesAsync(Guid roomId, int limit = 80, CancellationToken ct = default)
    {
        var list = new List<ChatMessageRecord>();
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);

        const string sql = """
            SELECT TOP (@Limit)
                MessageId, RoomId, ParticipantId, SenderName, SenderAvatarColor,
                SenderAvatarEmoji, MessageType, Content, MediaRef,
                ReplyToMessageId, ReplyToSnippet, ReactionsJson, IsRevealed, CreatedAtUtc
            FROM dbo.ChatMessages
            WHERE RoomId = @RoomId
            ORDER BY CreatedAtUtc DESC;
            """;

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@Limit", SqlDbType.Int).Value = limit;
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var reactionsJson = reader.IsDBNull(11) ? null : reader.GetString(11);
            var reactions = !string.IsNullOrWhiteSpace(reactionsJson)
                ? JsonSerializer.Deserialize<Dictionary<string, List<string>>>(reactionsJson) ?? new()
                : new();

            list.Add(new ChatMessageRecord
            {
                MessageId = reader.GetGuid(0),
                RoomId = reader.GetGuid(1),
                ParticipantId = reader.IsDBNull(2) ? null : reader.GetGuid(2),
                SenderName = reader.GetString(3),
                SenderAvatarColor = reader.GetString(4),
                SenderAvatarEmoji = reader.GetString(5),
                MessageType = reader.GetString(6),
                Content = reader.GetString(7),
                MediaRef = reader.IsDBNull(8) ? null : reader.GetString(8),
                ReplyToMessageId = reader.IsDBNull(9) ? null : reader.GetGuid(9),
                ReplyToSnippet = reader.IsDBNull(10) ? null : reader.GetString(10),
                Reactions = reactions,
                IsRevealed = reader.GetBoolean(12),
                CreatedAtUtc = reader.GetDateTime(13)
            });
        }

        list.Reverse();
        return list;
    }

    public async Task<Dictionary<string, List<string>>> ToggleReactionAsync(
        Guid roomId,
        Guid messageId,
        string emoji,
        string participantName,
        CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string selectSql = "SELECT ReactionsJson FROM dbo.ChatMessages WHERE RoomId = @RoomId AND MessageId = @MessageId;";
        await using var selectCmd = new SqlCommand(selectSql, conn);
        selectCmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        selectCmd.Parameters.Add("@MessageId", SqlDbType.UniqueIdentifier).Value = messageId;

        var raw = await selectCmd.ExecuteScalarAsync(ct) as string;
        var map = !string.IsNullOrWhiteSpace(raw)
            ? JsonSerializer.Deserialize<Dictionary<string, List<string>>>(raw) ?? new()
            : new();

        if (!map.TryGetValue(emoji, out var users))
        {
            users = new List<string>();
            map[emoji] = users;
        }

        if (users.Contains(participantName, StringComparer.OrdinalIgnoreCase))
            users.RemoveAll(u => string.Equals(u, participantName, StringComparison.OrdinalIgnoreCase));
        else
            users.Add(participantName);

        if (users.Count == 0)
            map.Remove(emoji);

        const string updateSql = "UPDATE dbo.ChatMessages SET ReactionsJson = @Json WHERE RoomId = @RoomId AND MessageId = @MessageId;";
        await using var updateCmd = new SqlCommand(updateSql, conn);
        updateCmd.Parameters.Add("@Json", SqlDbType.NVarChar, -1).Value = JsonSerializer.Serialize(map);
        updateCmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        updateCmd.Parameters.Add("@MessageId", SqlDbType.UniqueIdentifier).Value = messageId;
        await updateCmd.ExecuteNonQueryAsync(ct);

        return map;
    }

    public async Task RevealSurpriseMessageAsync(Guid roomId, Guid messageId, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = "UPDATE dbo.ChatMessages SET IsRevealed = 1 WHERE RoomId = @RoomId AND MessageId = @MessageId AND MessageType = 'Surprise';";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@MessageId", SqlDbType.UniqueIdentifier).Value = messageId;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<PlaylistItemRecord> AddPlaylistItemAsync(PlaylistItemRecord item, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = """
            INSERT INTO dbo.PlaylistItems (ItemId, RoomId, Title, MediaUrl, MediaKind, AddedByParticipantId, AddedByName, Votes, SortOrder, IsCurrent)
            VALUES (@ItemId, @RoomId, @Title, @MediaUrl, @MediaKind, @AddedByParticipantId, @AddedByName, 1,
                    ISNULL((SELECT MAX(SortOrder) + 1 FROM dbo.PlaylistItems WHERE RoomId = @RoomId), 0), @IsCurrent);
            """;

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@ItemId", SqlDbType.UniqueIdentifier).Value = item.ItemId;
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = item.RoomId;
        cmd.Parameters.Add("@Title", SqlDbType.NVarChar, 140).Value = item.Title;
        cmd.Parameters.Add("@MediaUrl", SqlDbType.NVarChar, 500).Value = item.MediaUrl;
        cmd.Parameters.Add("@MediaKind", SqlDbType.VarChar, 16).Value = item.MediaKind;
        cmd.Parameters.Add("@AddedByParticipantId", SqlDbType.UniqueIdentifier).Value = item.AddedByParticipantId;
        cmd.Parameters.Add("@AddedByName", SqlDbType.NVarChar, 32).Value = item.AddedByName;
        cmd.Parameters.Add("@IsCurrent", SqlDbType.Bit).Value = item.IsCurrent;
        await cmd.ExecuteNonQueryAsync(ct);
        return item;
    }

    public async Task<List<PlaylistItemRecord>> GetPlaylistAsync(Guid roomId, CancellationToken ct = default)
    {
        var list = new List<PlaylistItemRecord>();
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = """
            SELECT ItemId, RoomId, Title, MediaUrl, MediaKind, AddedByParticipantId,
                   AddedByName, Votes, SortOrder, IsCurrent, CreatedAtUtc
            FROM dbo.PlaylistItems
            WHERE RoomId = @RoomId
            ORDER BY IsCurrent DESC, Votes DESC, SortOrder ASC, CreatedAtUtc ASC;
            """;

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            list.Add(new PlaylistItemRecord
            {
                ItemId = reader.GetGuid(0),
                RoomId = reader.GetGuid(1),
                Title = reader.GetString(2),
                MediaUrl = reader.GetString(3),
                MediaKind = reader.GetString(4),
                AddedByParticipantId = reader.GetGuid(5),
                AddedByName = reader.GetString(6),
                Votes = reader.GetInt32(7),
                SortOrder = reader.GetInt32(8),
                IsCurrent = reader.GetBoolean(9),
                CreatedAtUtc = reader.GetDateTime(10)
            });
        }
        return list;
    }

    public async Task UpvotePlaylistItemAsync(Guid roomId, Guid itemId, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = "UPDATE dbo.PlaylistItems SET Votes = Votes + 1 WHERE RoomId = @RoomId AND ItemId = @ItemId;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@ItemId", SqlDbType.UniqueIdentifier).Value = itemId;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task SetCurrentPlaylistItemAsync(Guid roomId, Guid itemId, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        const string sql = """
            UPDATE dbo.PlaylistItems SET IsCurrent = 0 WHERE RoomId = @RoomId;
            UPDATE dbo.PlaylistItems SET IsCurrent = 1 WHERE RoomId = @RoomId AND ItemId = @ItemId;
            """;
        await using var cmd = new SqlCommand(sql, conn, (SqlTransaction)tx);
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@ItemId", SqlDbType.UniqueIdentifier).Value = itemId;
        await cmd.ExecuteNonQueryAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task DeletePlaylistItemAsync(Guid roomId, Guid itemId, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = "DELETE FROM dbo.PlaylistItems WHERE RoomId = @RoomId AND ItemId = @ItemId;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@ItemId", SqlDbType.UniqueIdentifier).Value = itemId;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<PollRecord> CreatePollAsync(PollRecord poll, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = """
            INSERT INTO dbo.Polls (PollId, RoomId, Question, OptionsJson, CreatedByParticipantId, CreatedByName, IsClosed)
            VALUES (@PollId, @RoomId, @Question, @OptionsJson, @CreatedByParticipantId, @CreatedByName, 0);
            """;
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@PollId", SqlDbType.UniqueIdentifier).Value = poll.PollId;
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = poll.RoomId;
        cmd.Parameters.Add("@Question", SqlDbType.NVarChar, 240).Value = poll.Question;
        cmd.Parameters.Add("@OptionsJson", SqlDbType.NVarChar, -1).Value = JsonSerializer.Serialize(poll.Options);
        cmd.Parameters.Add("@CreatedByParticipantId", SqlDbType.UniqueIdentifier).Value = poll.CreatedByParticipantId;
        cmd.Parameters.Add("@CreatedByName", SqlDbType.NVarChar, 32).Value = poll.CreatedByName;
        await cmd.ExecuteNonQueryAsync(ct);
        poll.VoteCounts = Enumerable.Repeat(0, poll.Options.Count).ToList();
        return poll;
    }

    public async Task VotePollAsync(Guid pollId, Guid participantId, int optionIndex, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = """
            MERGE dbo.PollVotes AS target
            USING (SELECT @PollId AS PollId, @ParticipantId AS ParticipantId) AS src
            ON target.PollId = src.PollId AND target.ParticipantId = src.ParticipantId
            WHEN MATCHED THEN UPDATE SET OptionIndex = @OptionIndex, VotedAtUtc = SYSUTCDATETIME()
            WHEN NOT MATCHED THEN INSERT (PollId, ParticipantId, OptionIndex) VALUES (@PollId, @ParticipantId, @OptionIndex);
            """;
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@PollId", SqlDbType.UniqueIdentifier).Value = pollId;
        cmd.Parameters.Add("@ParticipantId", SqlDbType.UniqueIdentifier).Value = participantId;
        cmd.Parameters.Add("@OptionIndex", SqlDbType.Int).Value = optionIndex;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task ClosePollAsync(Guid roomId, Guid pollId, CancellationToken ct = default)
    {
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = "UPDATE dbo.Polls SET IsClosed = 1 WHERE RoomId = @RoomId AND PollId = @PollId;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        cmd.Parameters.Add("@PollId", SqlDbType.UniqueIdentifier).Value = pollId;
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task<List<PollRecord>> GetPollsAsync(Guid roomId, CancellationToken ct = default)
    {
        var polls = new List<PollRecord>();
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = """
            SELECT PollId, RoomId, Question, OptionsJson, CreatedByParticipantId, CreatedByName, IsClosed, CreatedAtUtc
            FROM dbo.Polls
            WHERE RoomId = @RoomId
            ORDER BY CreatedAtUtc DESC;
            """;
        await using (var cmd = new SqlCommand(sql, conn))
        {
            cmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                var options = JsonSerializer.Deserialize<List<string>>(reader.GetString(3)) ?? new();
                polls.Add(new PollRecord
                {
                    PollId = reader.GetGuid(0),
                    RoomId = reader.GetGuid(1),
                    Question = reader.GetString(2),
                    Options = options,
                    VoteCounts = Enumerable.Repeat(0, options.Count).ToList(),
                    CreatedByParticipantId = reader.GetGuid(4),
                    CreatedByName = reader.GetString(5),
                    IsClosed = reader.GetBoolean(6),
                    CreatedAtUtc = reader.GetDateTime(7)
                });
            }
        }

        if (polls.Count == 0) return polls;

        const string votesSql = """
            SELECT v.PollId, v.OptionIndex, COUNT(1)
            FROM dbo.PollVotes v
            INNER JOIN dbo.Polls p ON p.PollId = v.PollId
            WHERE p.RoomId = @RoomId
            GROUP BY v.PollId, v.OptionIndex;
            """;
        await using var voteCmd = new SqlCommand(votesSql, conn);
        voteCmd.Parameters.Add("@RoomId", SqlDbType.UniqueIdentifier).Value = roomId;
        await using var vReader = await voteCmd.ExecuteReaderAsync(ct);
        while (await vReader.ReadAsync(ct))
        {
            var pid = vReader.GetGuid(0);
            var idx = vReader.GetInt32(1);
            var cnt = vReader.GetInt32(2);
            var target = polls.FirstOrDefault(p => p.PollId == pid);
            if (target is not null && idx >= 0 && idx < target.VoteCounts.Count)
                target.VoteCounts[idx] = cnt;
        }

        return polls;
    }

    public async Task<List<GamePromptRecord>> GetPromptsByTypeAsync(string gameType, CancellationToken ct = default)
    {
        var list = new List<GamePromptRecord>();
        await using var conn = await _factory.CreateOpenConnectionAsync(ct);
        const string sql = """
            SELECT PromptId, GameType, Category, PromptText, OptionAText, OptionBText, ChoicesJson, CorrectAnswerIndex, Difficulty
            FROM dbo.GamePrompts
            WHERE GameType = @GameType;
            """;
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.Add("@GameType", SqlDbType.VarChar, 32).Value = gameType;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var choicesJson = reader.IsDBNull(6) ? null : reader.GetString(6);
            list.Add(new GamePromptRecord
            {
                PromptId = reader.GetInt32(0),
                GameType = reader.GetString(1),
                Category = reader.GetString(2),
                PromptText = reader.GetString(3),
                OptionAText = reader.IsDBNull(4) ? null : reader.GetString(4),
                OptionBText = reader.IsDBNull(5) ? null : reader.GetString(5),
                Choices = !string.IsNullOrWhiteSpace(choicesJson)
                    ? JsonSerializer.Deserialize<List<string>>(choicesJson) ?? new()
                    : new(),
                CorrectAnswerIndex = reader.IsDBNull(7) ? null : reader.GetInt32(7),
                Difficulty = reader.GetString(8)
            });
        }
        return list;
    }
}
