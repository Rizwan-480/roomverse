using Microsoft.AspNetCore.SignalR;
using Roomverse.Api.Services;
using Roomverse.Core.Domain;
using Roomverse.Core.Dtos;
using Roomverse.Core.Security;
using Roomverse.Core.Validation;
using Roomverse.Data;
using Roomverse.Games;

namespace Roomverse.Api.Hubs;

/// <summary>
/// Central real-time SignalR hub powering Roomverse:
/// - Session authentication & waiting room approval
/// - Host-enforced moderation, theme/mode sync, room lock, screen share control
/// - WebRTC signaling (offer/answer/ICE) for screen share & group video/audio
/// - Chat, replies, typing, reactions, stickers, GIFs, virtual gifts, surprise reveals
/// - Collaborative whiteboard, shared playlists, live polls
/// - All 10 server-authoritative multiplayer games with private hands/words
/// </summary>
public sealed class RoomHub : Hub
{
    private readonly RoomRepository _rooms;
    private readonly ActivityRepository _activities;
    private readonly RoomRuntimeManager _runtime;
    private readonly IHubContext<RoomHub> _hubContext;
    private readonly IConfiguration _config;
    private readonly ILogger<RoomHub> _logger;

    public RoomHub(
        RoomRepository rooms,
        ActivityRepository activities,
        RoomRuntimeManager runtime,
        IHubContext<RoomHub> hubContext,
        IConfiguration config,
        ILogger<RoomHub> logger)
    {
        _rooms = rooms;
        _activities = activities;
        _runtime = runtime;
        _hubContext = hubContext;
        _config = config;
        _logger = logger;
    }

    private string GroupName(Guid roomId) => roomId.ToString();

    private async Task<SessionContext?> GetVerifiedSessionAsync(string sessionToken)
    {
        if (string.IsNullOrWhiteSpace(sessionToken)) return null;
        return await _rooms.GetSessionByTokenHashAsync(SecurityHelpers.ComputeSha256(sessionToken));
    }

    private bool TryGetCurrentMeta(out ConnectionMeta meta)
    {
        if (_runtime.Connections.TryGetValue(Context.ConnectionId, out var found) && found is not null)
        {
            meta = found;
            return true;
        }
        meta = default!;
        return false;
    }

    private async Task<SessionContext?> RequireApprovedMemberAsync()
    {
        if (!TryGetCurrentMeta(out var meta)) return null;
        var list = await _rooms.GetParticipantsAsync(meta.RoomId);
        var self = list.FirstOrDefault(p => p.ParticipantId == meta.ParticipantId);
        if (self is null || self.Status != ParticipantStatuses.Approved) return null;
        return new SessionContext
        {
            Participant = self,
            Room = new RoomRecord { RoomId = meta.RoomId }
        };
    }

    private async Task<SessionContext?> RequireHostAsync()
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null || !member.Participant.IsHost)
        {
            await Clients.Caller.SendAsync("ActionError", "Only the host can perform this action.");
            return null;
        }
        return member;
    }

    private async Task BroadcastParticipantsAsync(Guid roomId)
    {
        var all = await _rooms.GetParticipantsAsync(roomId);
        var approved = all.Where(p => p.Status == ParticipantStatuses.Approved).Select(ParticipantDto.FromRecord).ToList();
        var pending = all.Where(p => p.Status == ParticipantStatuses.Pending).Select(ParticipantDto.FromRecord).ToList();
        await Clients.Group(GroupName(roomId)).SendAsync("ParticipantsUpdated", new { approved, pending });
    }

    public async Task AuthenticateAndJoin(string sessionToken)
    {
        var ctx = await GetVerifiedSessionAsync(sessionToken);
        if (ctx is null)
        {
            await Clients.Caller.SendAsync("AuthFailed", "Your session is invalid or the room has ended.");
            return;
        }

        if (ctx.Participant.Status is ParticipantStatuses.Banned or ParticipantStatuses.Kicked or ParticipantStatuses.Rejected or ParticipantStatuses.Left)
        {
            await Clients.Caller.SendAsync("AuthFailed", $"You cannot enter this room (status: {ctx.Participant.Status}).");
            return;
        }

        var roomId = ctx.Room.RoomId;
        var meta = new ConnectionMeta(roomId, ctx.Participant.ParticipantId, ctx.Participant.DisplayName, ctx.Participant.IsHost);
        _runtime.RegisterConnection(Context.ConnectionId, meta);
        await _rooms.SetParticipantConnectedAsync(ctx.Participant.ParticipantId, true);

        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(roomId));

        if (ctx.Participant.IsHost && ctx.Room.Status == "HostReconnecting")
        {
            await _rooms.MarkHostReconnectedAsync(roomId);
            await Clients.Group(GroupName(roomId)).SendAsync("HostReconnected", new { message = "The host is back! Room continues." });
        }

        await BroadcastParticipantsAsync(roomId);

        // Send current whiteboard, challenge, date night, achievements, and active game state.
        await Clients.Caller.SendAsync("WhiteboardSynced", _runtime.GetWhiteboard(roomId));
        if (_runtime.ActiveChallenges.TryGetValue(roomId, out var challenge))
            await Clients.Caller.SendAsync("ChallengeUpdated", challenge);
        if (_runtime.ActiveDateNights.TryGetValue(roomId, out var dateNight))
            await Clients.Caller.SendAsync("DateNightUpdated", dateNight);
        await Clients.Caller.SendAsync("AchievementsUpdated", _runtime.GetRoomBadges(roomId));
        if (_runtime.ScheduledSecrets.TryGetValue(roomId, out var secrets))
            await Clients.Caller.SendAsync("ScheduledSecretsUpdated", secrets.Values.ToList());
        if (_runtime.ActiveGames.TryGetValue(roomId, out var gameObj))
        {
            await SendGameStateToSingleAsync(Context.ConnectionId, ctx.Participant.ParticipantId, gameObj);
        }

        await Clients.Caller.SendAsync("AuthSucceeded", new
        {
            room = RoomSummaryDto.FromRecord(ctx.Room),
            participant = ParticipantDto.FromRecord(ctx.Participant)
        });

        // Notify peers so approved members can establish WebRTC connections cleanly.
        if (ctx.Participant.Status == ParticipantStatuses.Approved)
        {
            await Clients.OthersInGroup(GroupName(roomId)).SendAsync("PeerJoined", new
            {
                participantId = ctx.Participant.ParticipantId,
                displayName = ctx.Participant.DisplayName,
                isHost = ctx.Participant.IsHost
            });
        }
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var meta = _runtime.UnregisterConnection(Context.ConnectionId);
        if (meta is not null)
        {
            try
            {
                bool stillConnected = _runtime.IsParticipantConnected(meta.ParticipantId);
                if (!stillConnected)
                {
                    await _rooms.SetParticipantConnectedAsync(meta.ParticipantId, false);
                    await BroadcastParticipantsAsync(meta.RoomId);

                    if (meta.IsHost)
                    {
                        int graceSeconds = Math.Clamp(_config.GetValue("Roomverse:HostGraceSeconds", 90), 15, 300);
                        var expiresAt = await _rooms.MarkHostDisconnectedAsync(meta.RoomId, graceSeconds);
                        await Clients.Group(GroupName(meta.RoomId)).SendAsync("HostDisconnected", new
                        {
                            graceSeconds,
                            graceExpiresAtUtc = expiresAt
                        });
                    }
                    else
                    {
                        await Clients.Group(GroupName(meta.RoomId)).SendAsync("PeerLeft", new { participantId = meta.ParticipantId });
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "Room may already be deleted during disconnect cleanup.");
            }
        }
        await base.OnDisconnectedAsync(exception);
    }

    // ------------------------------------------------------------------------
    // HOST ROOM CONTROLS (all server-verified)
    // ------------------------------------------------------------------------

    public async Task SetTheme(string theme)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        var norm = RoomThemes.Normalize(theme);
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, theme: norm);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("ThemeChanged", norm);
    }

    public async Task SetRoomMode(string mode)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        if (!RoomModes.All.Contains(mode))
        {
            await Clients.Caller.SendAsync("ActionError", "Invalid room mode.");
            return;
        }
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, currentMode: mode);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("RoomModeChanged", new { mode });
    }

    public async Task SetRoomLock(bool isLocked)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, isLocked: isLocked);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("RoomLockChanged", isLocked);
    }

    public async Task SetWaitingRoom(bool enabled)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, waitingRoomEnabled: enabled);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("WaitingRoomChanged", enabled);
    }

    public async Task ModerateParticipant(Guid targetParticipantId, string action, string? reason = null)
    {
        var host = await RequireHostAsync();
        if (host is null) return;

        var status = await _rooms.ModerateParticipantAsync(
            host.Room.RoomId, host.Participant.ParticipantId, targetParticipantId, action, null, reason);

        if (status != ModerateStatus.Ok)
        {
            await Clients.Caller.SendAsync("ActionError", $"Moderation failed: {status}");
            return;
        }

        var targetConns = _runtime.GetConnectionIdsForParticipant(targetParticipantId);
        if (action is "Approve")
        {
            await Clients.Clients(targetConns).SendAsync("ApprovedFromWaitingRoom");
        }
        else if (action is "Reject" or "Kick" or "Ban")
        {
            await Clients.Clients(targetConns).SendAsync("RemovedFromRoom", new { action, reason });
            foreach (var cid in targetConns)
                await Groups.RemoveFromGroupAsync(cid, GroupName(host.Room.RoomId));
        }
        else if (action is "Mute")
        {
            await Clients.Clients(targetConns).SendAsync("HostMuteStateChanged", new { isMutedByHost = true, canUnmute = false });
        }
        else if (action is "PermitUnmute")
        {
            await Clients.Clients(targetConns).SendAsync("HostMuteStateChanged", new { isMutedByHost = false, canUnmute = true });
        }

        await BroadcastParticipantsAsync(host.Room.RoomId);
    }

    public async Task EndRoom()
    {
        var host = await RequireHostAsync();
        if (host is null) return;

        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("RoomEnded", new
        {
            reason = "The host ended the room."
        });

        _runtime.CleanupRoom(host.Room.RoomId);
        await _rooms.DeleteRoomAndCleanupAsync(host.Room.RoomId, "HOST_ENDED");
    }

    public async Task LeaveRoom()
    {
        if (!TryGetCurrentMeta(out var meta)) return;
        if (meta.IsHost)
        {
            await Clients.Group(GroupName(meta.RoomId)).SendAsync("RoomEnded", new
            {
                reason = "The host left the room."
            });
            _runtime.CleanupRoom(meta.RoomId);
            await _rooms.DeleteRoomAndCleanupAsync(meta.RoomId, "HOST_LEFT");
        }
        else
        {
            await _rooms.SetParticipantConnectedAsync(meta.ParticipantId, false, markLeft: true);
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(meta.RoomId));
            await Clients.Group(GroupName(meta.RoomId)).SendAsync("PeerLeft", new { participantId = meta.ParticipantId });
            await BroadcastParticipantsAsync(meta.RoomId);
        }
    }

    // ------------------------------------------------------------------------
    // SCREEN SHARE & WEBRTC SIGNALING (Host-only screen broadcast!)
    // ------------------------------------------------------------------------

    public async Task StartScreenShare()
    {
        var host = await RequireHostAsync();
        if (host is null) return;

        _runtime.ActiveScreenSharerConnection[host.Room.RoomId] = Context.ConnectionId;
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, currentMode: RoomModes.Theatre, isScreenSharing: true);

        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("ScreenShareStarted", new
        {
            hostParticipantId = host.Participant.ParticipantId,
            hostDisplayName = host.Participant.DisplayName
        });
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("RoomModeChanged", new { mode = RoomModes.Theatre });
    }

    public async Task StopScreenShare()
    {
        var host = await RequireHostAsync();
        if (host is null) return;

        _runtime.ActiveScreenSharerConnection.TryRemove(host.Room.RoomId, out _);
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, isScreenSharing: false);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("ScreenShareStopped");
    }

    public async Task SendRtcSignal(Guid targetParticipantId, string signalType, string payloadJson, string channel = "call")
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;

        // Enforce: only the host may send screen-share offers/media signaling.
        if (channel == "screen" && signalType == "offer" && !member.Participant.IsHost)
        {
            await Clients.Caller.SendAsync("ActionError", "Only the host can share their screen.");
            return;
        }

        var targetConns = _runtime.GetConnectionIdsForParticipant(targetParticipantId);
        if (targetConns.Count > 0)
        {
            await Clients.Clients(targetConns).SendAsync("ReceiveRtcSignal", new
            {
                fromParticipantId = member.Participant.ParticipantId,
                fromDisplayName = member.Participant.DisplayName,
                signalType,
                payloadJson,
                channel
            });
        }
    }

    // ------------------------------------------------------------------------
    // CHAT, REACTIONS, TYPING, STICKERS, GIFS, GIFTS & SURPRISES
    // ------------------------------------------------------------------------

    public async Task SendChatMessage(
        string content,
        string messageType = "Text",
        string? mediaRef = null,
        Guid? replyToMessageId = null,
        string? replyToSnippet = null)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;

        string safeType = messageType is "Text" or "Sticker" or "Gif" or "Gift" or "Surprise" ? messageType : "Text";
        string cleanText = InputValidator.SanitizeChatText(content, 1000);
        if (string.IsNullOrWhiteSpace(cleanText) && string.IsNullOrWhiteSpace(mediaRef)) return;

        var msg = new ChatMessageRecord
        {
            MessageId = Guid.NewGuid(),
            RoomId = member.Room.RoomId,
            ParticipantId = member.Participant.ParticipantId,
            SenderName = member.Participant.DisplayName,
            SenderAvatarColor = member.Participant.AvatarColor,
            SenderAvatarEmoji = member.Participant.AvatarEmoji,
            MessageType = safeType,
            Content = cleanText,
            MediaRef = mediaRef is not null && (mediaRef.StartsWith("svg:") || InputValidator.IsSafeHttpUrl(mediaRef)) ? mediaRef : null,
            ReplyToMessageId = replyToMessageId,
            ReplyToSnippet = replyToSnippet is not null ? InputValidator.SanitizeChatText(replyToSnippet, 120) : null,
            IsRevealed = safeType != "Surprise",
            CreatedAtUtc = DateTime.UtcNow
        };

        await _activities.InsertChatMessageAsync(msg);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("ChatMessageReceived", msg);
    }

    public async Task SendTyping(bool isTyping)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        await Clients.OthersInGroup(GroupName(member.Room.RoomId)).SendAsync("UserTyping", new
        {
            participantId = member.Participant.ParticipantId,
            displayName = member.Participant.DisplayName,
            isTyping
        });
    }

    public async Task ToggleMessageReaction(Guid messageId, string emoji)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        string cleanEmoji = InputValidator.SanitizeChatText(emoji, 12);
        if (string.IsNullOrEmpty(cleanEmoji)) return;
        var map = await _activities.ToggleReactionAsync(member.Room.RoomId, messageId, cleanEmoji, member.Participant.DisplayName);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("MessageReactionsUpdated", new { messageId, reactions = map });
    }

    public async Task SendReactionOverlay(string emoji)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        string cleanEmoji = InputValidator.SanitizeChatText(emoji, 12);
        if (string.IsNullOrEmpty(cleanEmoji)) return;
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("ReactionOverlay", new
        {
            id = Guid.NewGuid(),
            emoji = cleanEmoji,
            senderName = member.Participant.DisplayName
        });
    }

    public async Task RevealSurpriseMessage(Guid messageId)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        await _activities.RevealSurpriseMessageAsync(member.Room.RoomId, messageId);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("SurpriseRevealed", new
        {
            messageId,
            revealedBy = member.Participant.DisplayName
        });
    }

    public async Task SendScheduledSecret(string content, int delaySeconds)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;

        string cleanText = InputValidator.SanitizeChatText(content, 500);
        if (string.IsNullOrWhiteSpace(cleanText)) return;

        int safeDelay = Math.Clamp(delaySeconds, 5, 3600);
        var messageId = Guid.NewGuid();
        var revealAt = DateTime.UtcNow.AddSeconds(safeDelay);
        var roomId = member.Room.RoomId;

        var msg = new ChatMessageRecord
        {
            MessageId = messageId,
            RoomId = roomId,
            ParticipantId = member.Participant.ParticipantId,
            SenderName = member.Participant.DisplayName,
            SenderAvatarColor = member.Participant.AvatarColor,
            SenderAvatarEmoji = member.Participant.AvatarEmoji,
            MessageType = "Surprise",
            Content = cleanText,
            IsRevealed = false,
            CreatedAtUtc = DateTime.UtcNow
        };

        await _activities.InsertChatMessageAsync(msg);
        var roomSecrets = _runtime.ScheduledSecrets.GetOrAdd(roomId, _ => new());
        roomSecrets[messageId] = new ScheduledSecretInfo(messageId, revealAt, member.Participant.DisplayName);

        await Clients.Group(GroupName(roomId)).SendAsync("ChatMessageReceived", msg);
        await Clients.Group(GroupName(roomId)).SendAsync("ScheduledSecretsUpdated", roomSecrets.Values.ToList());

        _ = Task.Run(async () =>
        {
            await Task.Delay(TimeSpan.FromSeconds(safeDelay));
            if (!_runtime.ScheduledSecrets.TryGetValue(roomId, out var map) || !map.TryRemove(messageId, out var info))
                return;
            try
            {
                await _activities.RevealSurpriseMessageAsync(roomId, messageId);
                await _hubContext.Clients.Group(roomId.ToString()).SendAsync("SurpriseRevealed", new
                {
                    messageId,
                    revealedBy = "Scheduled Timer"
                });
                await _hubContext.Clients.Group(roomId.ToString()).SendAsync("ScheduledSecretsUpdated", map.Values.ToList());
                await _hubContext.Clients.Group(roomId.ToString()).SendAsync("CelebrationTriggered", new
                {
                    title = "Secret Unlocked!",
                    subtitle = $"{info.SenderName}'s scheduled note is now revealed"
                });
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "Room may have closed before scheduled secret revealed.");
            }
        });
    }

    // ------------------------------------------------------------------------
    // ROULETTE, CHALLENGES, DATE NIGHTS & ACHIEVEMENT BADGES
    // ------------------------------------------------------------------------

    public async Task SpinGameRoulette()
    {
        var host = await RequireHostAsync();
        if (host is null) return;

        var roomId = host.Room.RoomId;
        var approved = await _rooms.GetParticipantsAsync(roomId, ParticipantStatuses.Approved);

        // Build ordered pool (skip 2+-player-only games when solo so auto-launch always works).
        var orderedPool = new List<string>
        {
            GameTypes.Uno, GameTypes.TicTacToe, GameTypes.Memory, GameTypes.Reaction,
            GameTypes.Story, GameTypes.TruthOrDare, GameTypes.WouldYouRather,
            GameTypes.NeverHaveIEver, GameTypes.CoupleQuiz, GameTypes.Friendship,
            GameTypes.Trivia, GameTypes.Song, GameTypes.Pictionary, GameTypes.Charades
        };
        if (approved.Count < 2)
            orderedPool = orderedPool.Where(g => g != GameTypes.Uno && g != GameTypes.TicTacToe).ToList();

        int pickedIndex = System.Security.Cryptography.RandomNumberGenerator.GetInt32(orderedPool.Count);
        string picked = orderedPool[pickedIndex];
        double sliceAngle = 360.0 / orderedPool.Count;
        // Rotate wheel so the top pointer (0 deg) lands right inside the chosen slice center after 5 full spins.
        double targetAngle = 360.0 * 5 + (360.0 - (pickedIndex * sliceAngle + sliceAngle / 2.0));

        await _hubContext.Clients.Group(roomId.ToString()).SendAsync("RouletteSpun", new
        {
            pool = orderedPool,
            pickedIndex,
            pickedGame = picked,
            spinDegrees = Math.Round(targetAngle, 2),
            spunBy = host.Participant.DisplayName,
            autoLaunchMs = 4200
        });

        // Automatically launch the landed game for everyone once the wheel stops spinning.
        _ = Task.Run(async () =>
        {
            await Task.Delay(4400);
            try
            {
                await LaunchGameInternalAsync(roomId, picked);
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "Roulette auto-launch skipped (room may have closed).");
            }
        });
    }

    private async Task LaunchGameInternalAsync(Guid roomId, string norm)
    {
        var approved = (await _rooms.GetParticipantsAsync(roomId, ParticipantStatuses.Approved))
            .Select(p => (p.ParticipantId, p.DisplayName))
            .ToList();
        if (approved.Count == 0) return;

        if ((norm == GameTypes.Uno || norm == GameTypes.TicTacToe) && approved.Count < 2)
            norm = GameTypes.Trivia;

        object engine;
        switch (norm)
        {
            case GameTypes.Uno:
                engine = new UnoGameEngine(approved);
                break;
            case GameTypes.TicTacToe:
                engine = new TicTacToeEngine(approved[0].ParticipantId, approved[0].DisplayName, approved[1].ParticipantId, approved[1].DisplayName);
                break;
            case GameTypes.Memory:
                engine = new MemoryMatchEngine(approved, approved.Count > 2 ? 10 : 8);
                break;
            case GameTypes.Reaction:
                engine = new ReactionChallengeEngine(approved);
                break;
            case GameTypes.Story:
                engine = new CollaborativeStoryEngine(approved);
                break;
            default:
                var prompts = await _activities.GetPromptsByTypeAsync(norm);
                engine = new PartyGameEngine(norm, prompts, approved);
                break;
        }

        _runtime.ActiveGames[roomId] = engine;
        await _rooms.UpdateRoomStateAsync(roomId, currentMode: RoomModes.Game, activeGameType: norm);
        await _hubContext.Clients.Group(roomId.ToString()).SendAsync("RoomModeChanged", new { mode = RoomModes.Game, gameType = norm });

        if (engine is UnoGameEngine uno)
        {
            foreach (var pid in uno.GetAllPlayerIds())
            {
                var conns = _runtime.GetConnectionIdsForParticipant(pid);
                if (conns.Count > 0)
                    await _hubContext.Clients.Clients(conns).SendAsync("GameStateUpdated", uno.GetViewForPlayer(pid));
            }
        }
        else if (engine is PartyGameEngine party)
        {
            foreach (var pid in party.GetAllPlayerIds())
            {
                var conns = _runtime.GetConnectionIdsForParticipant(pid);
                if (conns.Count > 0)
                    await _hubContext.Clients.Clients(conns).SendAsync("GameStateUpdated", party.GetViewForPlayer(pid));
            }
        }
        else if (engine is TicTacToeEngine ttt)
        {
            await _hubContext.Clients.Group(roomId.ToString()).SendAsync("GameStateUpdated", ttt.State);
        }
        else if (engine is MemoryMatchEngine mem)
        {
            await _hubContext.Clients.Group(roomId.ToString()).SendAsync("GameStateUpdated", mem.GetState());
        }
        else if (engine is ReactionChallengeEngine rx)
        {
            await _hubContext.Clients.Group(roomId.ToString()).SendAsync("GameStateUpdated", rx.GetState());
        }
        else if (engine is CollaborativeStoryEngine st)
        {
            await _hubContext.Clients.Group(roomId.ToString()).SendAsync("GameStateUpdated", st.GetState());
        }
    }

    public async Task SetRoomChallenge(string title, string description, string category = "group", int points = 50)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        string cleanTitle = InputValidator.SanitizeChatText(title, 80);
        string cleanDesc = InputValidator.SanitizeChatText(description, 220);
        if (string.IsNullOrWhiteSpace(cleanTitle)) return;

        var ch = new RoomChallenge(
            Guid.NewGuid().ToString("N")[..8],
            cleanTitle,
            string.IsNullOrWhiteSpace(cleanDesc) ? cleanTitle : cleanDesc,
            category is "couple" or "group" or "surprise" ? category : "group",
            Math.Clamp(points, 10, 200),
            member.Participant.DisplayName,
            DateTime.UtcNow,
            new List<string>()
        );
        _runtime.ActiveChallenges[member.Room.RoomId] = ch;
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("ChallengeUpdated", ch);
    }

    public async Task CompleteChallenge()
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        if (!_runtime.ActiveChallenges.TryGetValue(member.Room.RoomId, out var ch)) return;

        bool alreadyDone;
        RoomChallenge updated;
        lock (_runtime.GetRoomLock(member.Room.RoomId))
        {
            alreadyDone = ch.CompletedBy.Contains(member.Participant.DisplayName, StringComparer.OrdinalIgnoreCase);
            if (!alreadyDone)
            {
                ch.CompletedBy.Add(member.Participant.DisplayName);
            }
            updated = ch;
        }

        if (!alreadyDone)
        {
            await _rooms.AddScoreAsync(member.Room.RoomId, member.Participant.ParticipantId, ch.Points);
            await TryAwardBadgeAsync(member.Room.RoomId, member.Participant.ParticipantId, member.Participant.DisplayName, "Challenger");
            await BroadcastParticipantsAsync(member.Room.RoomId);
            await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("ChallengeUpdated", updated);
            await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("CelebrationTriggered", new
            {
                title = "Challenge Complete!",
                subtitle = $"{member.Participant.DisplayName} completed \"{ch.Title}\" (+{ch.Points} pts)"
            });
        }
    }

    public async Task SetDateNightActivity(string id, string title, string description, string suggestedTheme)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        var normTheme = RoomThemes.Normalize(suggestedTheme);
        var activity = new DateNightActivity(
            InputValidator.SanitizeChatText(id, 40),
            InputValidator.SanitizeChatText(title, 80),
            InputValidator.SanitizeChatText(description, 220),
            normTheme,
            host.Participant.DisplayName
        );
        _runtime.ActiveDateNights[host.Room.RoomId] = activity;
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, theme: normTheme);
        await TryAwardBadgeAsync(host.Room.RoomId, host.Participant.ParticipantId, host.Participant.DisplayName, "Date Host");
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("ThemeChanged", normTheme);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("DateNightUpdated", activity);
    }

    private async Task TryAwardBadgeAsync(Guid roomId, Guid participantId, string displayName, string badge)
    {
        if (_runtime.AwardBadge(roomId, participantId, badge))
        {
            await Clients.Group(GroupName(roomId)).SendAsync("AchievementsUpdated", _runtime.GetRoomBadges(roomId));
            await Clients.Group(GroupName(roomId)).SendAsync("CelebrationTriggered", new
            {
                title = "Badge Unlocked",
                subtitle = $"{displayName} earned {badge}"
            });
        }
    }

    // ------------------------------------------------------------------------
    // COLLABORATIVE WHITEBOARD, PLAYLIST & POLLS
    // ------------------------------------------------------------------------

    public async Task AddWhiteboardStroke(DrawStroke stroke)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null || stroke.Points.Count == 0 || stroke.Points.Count > 2000) return;
        var safeStroke = stroke with { DrawerName = member.Participant.DisplayName };
        _runtime.AddWhiteboardStroke(member.Room.RoomId, safeStroke);
        await Clients.OthersInGroup(GroupName(member.Room.RoomId)).SendAsync("WhiteboardStrokeAdded", safeStroke);
    }

    public async Task ClearWhiteboard()
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        _runtime.ClearWhiteboard(member.Room.RoomId);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("WhiteboardCleared");
    }

    public async Task UndoWhiteboard()
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        _runtime.UndoLastStroke(member.Room.RoomId);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("WhiteboardSynced", _runtime.GetWhiteboard(member.Room.RoomId));
    }

    public async Task AddPlaylistItem(string title, string mediaUrl, string mediaKind = "youtube")
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        if (!InputValidator.IsSafeHttpUrl(mediaUrl))
        {
            await Clients.Caller.SendAsync("ActionError", "Please enter a valid http/https URL.");
            return;
        }
        var cleanKind = mediaKind is "youtube" or "audio" or "video" or "link" ? mediaKind : "link";
        var item = new PlaylistItemRecord
        {
            ItemId = Guid.NewGuid(),
            RoomId = member.Room.RoomId,
            Title = InputValidator.SanitizeChatText(title, 140),
            MediaUrl = mediaUrl.Trim(),
            MediaKind = cleanKind,
            AddedByParticipantId = member.Participant.ParticipantId,
            AddedByName = member.Participant.DisplayName,
            CreatedAtUtc = DateTime.UtcNow
        };
        await _activities.AddPlaylistItemAsync(item);
        var updated = await _activities.GetPlaylistAsync(member.Room.RoomId);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("PlaylistUpdated", updated);
    }

    public async Task UpvotePlaylistItem(Guid itemId)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        await _activities.UpvotePlaylistItemAsync(member.Room.RoomId, itemId);
        var updated = await _activities.GetPlaylistAsync(member.Room.RoomId);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("PlaylistUpdated", updated);
    }

    public async Task SetCurrentPlaylistItem(Guid itemId)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        await _activities.SetCurrentPlaylistItemAsync(host.Room.RoomId, itemId);
        var updated = await _activities.GetPlaylistAsync(host.Room.RoomId);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("PlaylistUpdated", updated);
    }

    public async Task RemovePlaylistItem(Guid itemId)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        await _activities.DeletePlaylistItemAsync(host.Room.RoomId, itemId);
        var updated = await _activities.GetPlaylistAsync(host.Room.RoomId);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("PlaylistUpdated", updated);
    }

    public async Task CreatePoll(string question, List<string> options)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        var cleanOpts = options.Select(o => InputValidator.SanitizeChatText(o, 100)).Where(o => o.Length > 0).Take(6).ToList();
        if (string.IsNullOrWhiteSpace(question) || cleanOpts.Count < 2)
        {
            await Clients.Caller.SendAsync("ActionError", "Poll needs a question and at least 2 options.");
            return;
        }
        var poll = new PollRecord
        {
            PollId = Guid.NewGuid(),
            RoomId = member.Room.RoomId,
            Question = InputValidator.SanitizeChatText(question, 240),
            Options = cleanOpts,
            CreatedByParticipantId = member.Participant.ParticipantId,
            CreatedByName = member.Participant.DisplayName,
            CreatedAtUtc = DateTime.UtcNow
        };
        await _activities.CreatePollAsync(poll);
        var polls = await _activities.GetPollsAsync(member.Room.RoomId);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("PollsUpdated", polls);
    }

    public async Task VotePoll(Guid pollId, int optionIndex)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;
        await _activities.VotePollAsync(pollId, member.Participant.ParticipantId, optionIndex);
        var polls = await _activities.GetPollsAsync(member.Room.RoomId);
        await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("PollsUpdated", polls);
    }

    public async Task ClosePoll(Guid pollId)
    {
        var host = await RequireHostAsync();
        if (host is null) return;
        await _activities.ClosePollAsync(host.Room.RoomId, pollId);
        var polls = await _activities.GetPollsAsync(host.Room.RoomId);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("PollsUpdated", polls);
    }

    // ------------------------------------------------------------------------
    // SERVER-AUTHORITATIVE MULTIPLAYER GAMES (All 10 Games!)
    // ------------------------------------------------------------------------

    public async Task LaunchGame(string gameType)
    {
        var host = await RequireHostAsync();
        if (host is null) return;

        var norm = gameType.Trim().ToLowerInvariant();
        if (!GameTypes.All.Contains(norm))
        {
            await Clients.Caller.SendAsync("ActionError", $"Unknown game type: {gameType}");
            return;
        }

        var approved = (await _rooms.GetParticipantsAsync(host.Room.RoomId, ParticipantStatuses.Approved))
            .Select(p => (p.ParticipantId, p.DisplayName))
            .ToList();

        if ((norm == GameTypes.Uno || norm == GameTypes.TicTacToe) && approved.Count < 2)
        {
            await Clients.Caller.SendAsync("ActionError", "Invite at least one friend to start this multiplayer game!");
            return;
        }

        object engine;
        switch (norm)
        {
            case GameTypes.Uno:
                engine = new UnoGameEngine(approved);
                break;
            case GameTypes.TicTacToe:
                engine = new TicTacToeEngine(approved[0].ParticipantId, approved[0].DisplayName, approved[1].ParticipantId, approved[1].DisplayName);
                break;
            case GameTypes.Memory:
                engine = new MemoryMatchEngine(approved, approved.Count > 2 ? 10 : 8);
                break;
            case GameTypes.Reaction:
                engine = new ReactionChallengeEngine(approved);
                break;
            case GameTypes.Story:
                engine = new CollaborativeStoryEngine(approved);
                break;
            default:
                var prompts = await _activities.GetPromptsByTypeAsync(norm);
                engine = new PartyGameEngine(norm, prompts, approved);
                break;
        }

        _runtime.ActiveGames[host.Room.RoomId] = engine;
        await _rooms.UpdateRoomStateAsync(host.Room.RoomId, currentMode: RoomModes.Game, activeGameType: norm);
        await Clients.Group(GroupName(host.Room.RoomId)).SendAsync("RoomModeChanged", new { mode = RoomModes.Game, gameType = norm });
        await BroadcastGameStateAsync(host.Room.RoomId, engine);
    }

    public async Task GameAction(string action, string? payloadA = null, string? payloadB = null)
    {
        var member = await RequireApprovedMemberAsync();
        if (member is null) return;

        if (!_runtime.ActiveGames.TryGetValue(member.Room.RoomId, out var engine))
        {
            await Clients.Caller.SendAsync("ActionError", "No active game in this room.");
            return;
        }

        bool needsMismatchTimer = false;
        int memoryTimerGen = 0;
        bool needsReactionTimer = false;
        int reactionDelayMs = 0;
        int reactionTimerGen = 0;
        int scoreDelta = 0;
        Guid? scoreTarget = null;
        string? badgeToAward = null;
        string? celebrationTitle = null;
        string? celebrationSubtitle = null;

        lock (_runtime.GetRoomLock(member.Room.RoomId))
        {
            switch (engine)
            {
                case UnoGameEngine uno:
                    var uRes = action switch
                    {
                        "play" => uno.PlayCard(member.Participant.ParticipantId, payloadA ?? "", payloadB),
                        "draw" => uno.DrawCard(member.Participant.ParticipantId),
                        "pass" => uno.PassTurn(member.Participant.ParticipantId),
                        "challenge" => uno.ChallengeWild4(member.Participant.ParticipantId),
                        "uno" => uno.DeclareUno(member.Participant.ParticipantId),
                        "catchUno" => Guid.TryParse(payloadA, out var tid) ? uno.CatchUno(member.Participant.ParticipantId, tid) : (Ok: false, Error: (string?)"Invalid target."),
                        "rematch" when member.Participant.IsHost => DoUnoRematch(uno),
                        _ => (Ok: false, Error: (string?)"Unsupported UNO action.")
                    };
                    if (!uRes.Ok) { _ = Clients.Caller.SendAsync("ActionError", uRes.Error); return; }
                    var uView = uno.GetViewForPlayer(member.Participant.ParticipantId);
                    if (uView.Phase == "RoundOver" && uView.WinnerParticipantId.HasValue)
                    {
                        scoreTarget = uView.WinnerParticipantId;
                        scoreDelta = Math.Max(50, uView.WinningPoints);
                        badgeToAward = "UNO Champion";
                        celebrationTitle = $"{uView.WinnerName} Won UNO!";
                        celebrationSubtitle = $"+{scoreDelta} pts awarded";
                    }
                    break;

                case TicTacToeEngine ttt:
                    if (action == "move" && int.TryParse(payloadA, out var cell))
                    {
                        var r = ttt.MakeMove(member.Participant.ParticipantId, cell);
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                        if (ttt.State.WinnerId.HasValue)
                        {
                            scoreTarget = ttt.State.WinnerId;
                            scoreDelta = 50;
                            badgeToAward = "Grid Master";
                            celebrationTitle = $"{ttt.State.WinnerName} Won!";
                            celebrationSubtitle = "+50 pts awarded";
                        }
                    }
                    else if (action == "rematch" && member.Participant.IsHost)
                    {
                        ttt.Reset();
                    }
                    break;

                case MemoryMatchEngine mem:
                    if (action == "flip" && int.TryParse(payloadA, out var idx))
                    {
                        var r = mem.FlipCard(member.Participant.ParticipantId, idx);
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                        needsMismatchTimer = r.MismatchNeedsDelay;
                        memoryTimerGen = r.TimerGeneration;
                        if (r.ScoredPair && r.ScorerId.HasValue) { scoreTarget = r.ScorerId; scoreDelta = 25; }
                        var ms = mem.GetState();
                        if (ms.IsComplete)
                        {
                            badgeToAward = "Memory Master";
                            celebrationTitle = "Board Cleared!";
                            celebrationSubtitle = ms.IsTie ? $"Tie: {ms.WinnerName}" : $"{ms.WinnerName} wins!";
                        }
                    }
                    else if (action == "rematch" && member.Participant.IsHost)
                    {
                        mem.Reset();
                    }
                    break;

                case ReactionChallengeEngine rx:
                    if (action == "start" && member.Participant.IsHost)
                    {
                        var (delay, gen) = rx.BeginCountdown();
                        needsReactionTimer = true;
                        reactionDelayMs = delay;
                        reactionTimerGen = gen;
                    }
                    else if (action == "tap")
                    {
                        var r = rx.Tap(member.Participant.ParticipantId);
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                        if (r.ScoredWin && r.WinnerId.HasValue)
                        {
                            scoreTarget = r.WinnerId;
                            scoreDelta = 100;
                            badgeToAward = "Lightning Reflex";
                            var rs = rx.GetState();
                            celebrationTitle = $"{rs.WinnerName} Fastest!";
                            celebrationSubtitle = $"{rs.WinnerMs} ms reaction";
                        }
                    }
                    break;

                case CollaborativeStoryEngine story:
                    if (action == "addLine")
                    {
                        var r = story.AddLine(member.Participant.ParticipantId, payloadA ?? "");
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                        scoreTarget = member.Participant.ParticipantId;
                        scoreDelta = 15;
                        badgeToAward = "Storyteller";
                    }
                    else if (action == "newStory" && member.Participant.IsHost)
                    {
                        story.NewStory();
                    }
                    break;

                case PartyGameEngine party:
                    if (action == "answer")
                    {
                        var r = party.SubmitResponse(member.Participant.ParticipantId, payloadA ?? "");
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                        if (r.PointsAwarded > 0)
                        {
                            scoreTarget = member.Participant.ParticipantId;
                            scoreDelta = r.PointsAwarded;
                            badgeToAward = party.GameType switch
                            {
                                "trivia" => "Trivia Whiz",
                                "song" => "Music Buff",
                                "pictionary" => "Sharp Eye",
                                _ => "Party Star"
                            };
                        }
                    }
                    else if (action == "choose" && party.GameType == GameTypes.TruthOrDare)
                    {
                        var r = party.ChooseTruthOrDare(member.Participant.ParticipantId, payloadA ?? "truth");
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                    }
                    else if (action == "complete" && party.GameType == GameTypes.TruthOrDare)
                    {
                        var r = party.CompleteTruthOrDare(member.Participant.ParticipantId, true);
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                        if (r.PointsAwarded > 0 && r.ScorerId.HasValue)
                        {
                            scoreTarget = r.ScorerId.Value;
                            scoreDelta = r.PointsAwarded;
                            badgeToAward = "Brave Soul";
                            celebrationTitle = "Completed!";
                            celebrationSubtitle = $"+{r.PointsAwarded} pts awarded";
                        }
                    }
                    else if (action == "skip" && party.GameType == GameTypes.TruthOrDare)
                    {
                        var r = party.CompleteTruthOrDare(member.Participant.ParticipantId, false);
                        if (!r.Ok) { _ = Clients.Caller.SendAsync("ActionError", r.Error); return; }
                    }
                    else if (action == "pickPlayer" && member.Participant.IsHost && Guid.TryParse(payloadA, out var nextActorId))
                    {
                        party.SelectActor(nextActorId);
                    }
                    else if (action == "filter" && member.Participant.IsHost)
                    {
                        party.SetFilter(payloadA, payloadB);
                    }
                    else if (action == "next" && (member.Participant.IsHost || party.CurrentActor.Id == member.Participant.ParticipantId))
                    {
                        party.NextRound(payloadA);
                    }
                    else if (action == "reveal" && member.Participant.IsHost)
                    {
                        party.Reveal();
                    }
                    break;
            }
        }

        if (scoreTarget.HasValue && scoreDelta > 0)
        {
            await _rooms.AddScoreAsync(member.Room.RoomId, scoreTarget.Value, scoreDelta);
            if (!string.IsNullOrEmpty(badgeToAward))
            {
                await TryAwardBadgeAsync(member.Room.RoomId, scoreTarget.Value, member.Participant.DisplayName, badgeToAward);
            }
            await BroadcastParticipantsAsync(member.Room.RoomId);
        }

        if (!string.IsNullOrEmpty(celebrationTitle))
        {
            await Clients.Group(GroupName(member.Room.RoomId)).SendAsync("CelebrationTriggered", new
            {
                title = celebrationTitle,
                subtitle = celebrationSubtitle ?? ""
            });
        }

        await BroadcastGameStateAsync(member.Room.RoomId, engine);

        if (needsMismatchTimer && engine is MemoryMatchEngine memEngine)
        {
            var roomId = member.Room.RoomId;
            var gen = memoryTimerGen;
            _ = Task.Run(async () =>
            {
                await Task.Delay(950);
                bool resolved;
                MemoryMatchEngine.MemoryPublicState? state = null;
                lock (_runtime.GetRoomLock(roomId))
                {
                    resolved = memEngine.ResolveMismatch(gen);
                    if (resolved) state = memEngine.GetState();
                }
                if (resolved && state is not null)
                    await _hubContext.Clients.Group(roomId.ToString()).SendAsync("GameStateUpdated", state);
            });
        }

        if (needsReactionTimer && engine is ReactionChallengeEngine rxEngine)
        {
            var roomId = member.Room.RoomId;
            var gen = reactionTimerGen;
            var delay = reactionDelayMs;
            _ = Task.Run(async () =>
            {
                await Task.Delay(delay);
                bool triggered;
                ReactionChallengeEngine.ReactionState? state = null;
                lock (_runtime.GetRoomLock(roomId))
                {
                    triggered = rxEngine.TriggerGo(gen);
                    if (triggered) state = rxEngine.GetState();
                }
                if (triggered && state is not null)
                    await _hubContext.Clients.Group(roomId.ToString()).SendAsync("GameStateUpdated", state);
            });
        }
    }

    private static (bool Ok, string? Error) DoUnoRematch(UnoGameEngine uno)
    {
        uno.DealNewRound();
        return (true, null);
    }

    private async Task BroadcastGameStateAsync(Guid roomId, object engine)
    {
        if (engine is UnoGameEngine uno)
        {
            foreach (var pid in uno.GetAllPlayerIds())
            {
                var conns = _runtime.GetConnectionIdsForParticipant(pid);
                if (conns.Count > 0)
                    await Clients.Clients(conns).SendAsync("GameStateUpdated", uno.GetViewForPlayer(pid));
            }
        }
        else if (engine is PartyGameEngine party)
        {
            foreach (var pid in party.GetAllPlayerIds())
            {
                var conns = _runtime.GetConnectionIdsForParticipant(pid);
                if (conns.Count > 0)
                    await Clients.Clients(conns).SendAsync("GameStateUpdated", party.GetViewForPlayer(pid));
            }
        }
        else if (engine is TicTacToeEngine ttt)
        {
            await Clients.Group(GroupName(roomId)).SendAsync("GameStateUpdated", ttt.State);
        }
        else if (engine is MemoryMatchEngine mem)
        {
            await Clients.Group(GroupName(roomId)).SendAsync("GameStateUpdated", mem.GetState());
        }
        else if (engine is ReactionChallengeEngine rx)
        {
            await Clients.Group(GroupName(roomId)).SendAsync("GameStateUpdated", rx.GetState());
        }
        else if (engine is CollaborativeStoryEngine st)
        {
            await Clients.Group(GroupName(roomId)).SendAsync("GameStateUpdated", st.GetState());
        }
    }

    private async Task SendGameStateToSingleAsync(string connectionId, Guid participantId, object engine)
    {
        object payload = engine switch
        {
            UnoGameEngine u => u.GetViewForPlayer(participantId),
            PartyGameEngine g => g.GetViewForPlayer(participantId),
            TicTacToeEngine t => t.State,
            MemoryMatchEngine m => m.GetState(),
            ReactionChallengeEngine r => r.GetState(),
            CollaborativeStoryEngine s => s.GetState(),
            _ => new { }
        };
        await Clients.Client(connectionId).SendAsync("GameStateUpdated", payload);
    }
}
