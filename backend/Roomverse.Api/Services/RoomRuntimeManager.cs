using System.Collections.Concurrent;
using Roomverse.Games;

namespace Roomverse.Api.Services;

public sealed record ConnectionMeta(Guid RoomId, Guid ParticipantId, string DisplayName, bool IsHost);

public sealed record DrawStroke(
    string Id,
    string Color,
    double Width,
    bool IsEraser,
    List<double[]> Points,
    string DrawerName
);

public sealed record RoomChallenge(
    string Id,
    string Title,
    string Description,
    string Category,
    int Points,
    string CreatedBy,
    DateTime CreatedAtUtc,
    List<string> CompletedBy
);

public sealed record ScheduledSecretInfo(
    Guid MessageId,
    DateTime RevealAtUtc,
    string SenderName
);

public sealed record DateNightActivity(
    string Id,
    string Title,
    string Description,
    string SuggestedTheme,
    string SelectedBy
);

/// <summary>
/// Thread-safe in-memory coordinator for live SignalR connections, active
/// server-authoritative game sessions, whiteboard strokes, scheduled secret
/// timers, room challenges, date-night activities, and achievement badges.
/// Persisted state (rooms, participants, messages, playlists, polls, prompts)
/// always lives in SQL Server via ADO.NET.
/// </summary>
public sealed class RoomRuntimeManager
{
    public ConcurrentDictionary<string, ConnectionMeta> Connections { get; } = new();
    public ConcurrentDictionary<Guid, HashSet<string>> ParticipantConnections { get; } = new();
    public ConcurrentDictionary<Guid, object> ActiveGames { get; } = new();
    public ConcurrentDictionary<Guid, List<DrawStroke>> Whiteboards { get; } = new();
    public ConcurrentDictionary<Guid, string> ActiveScreenSharerConnection { get; } = new();
    public ConcurrentDictionary<Guid, RoomChallenge> ActiveChallenges { get; } = new();
    public ConcurrentDictionary<Guid, DateNightActivity> ActiveDateNights { get; } = new();
    public ConcurrentDictionary<Guid, ConcurrentDictionary<Guid, HashSet<string>>> Achievements { get; } = new();
    public ConcurrentDictionary<Guid, ConcurrentDictionary<Guid, ScheduledSecretInfo>> ScheduledSecrets { get; } = new();
    private readonly ConcurrentDictionary<Guid, object> _roomLocks = new();

    public object GetRoomLock(Guid roomId) => _roomLocks.GetOrAdd(roomId, _ => new object());

    public void RegisterConnection(string connectionId, ConnectionMeta meta)
    {
        Connections[connectionId] = meta;
        var set = ParticipantConnections.GetOrAdd(meta.ParticipantId, _ => new HashSet<string>());
        lock (set) { set.Add(connectionId); }
    }

    public ConnectionMeta? UnregisterConnection(string connectionId)
    {
        if (!Connections.TryRemove(connectionId, out var meta)) return null;
        if (ParticipantConnections.TryGetValue(meta.ParticipantId, out var set))
        {
            bool empty;
            lock (set)
            {
                set.Remove(connectionId);
                empty = set.Count == 0;
            }
            if (empty) ParticipantConnections.TryRemove(meta.ParticipantId, out _);
        }
        return meta;
    }

    public bool IsParticipantConnected(Guid participantId)
    {
        if (!ParticipantConnections.TryGetValue(participantId, out var set)) return false;
        lock (set) { return set.Count > 0; }
    }

    public List<string> GetConnectionIdsForParticipant(Guid participantId)
    {
        if (!ParticipantConnections.TryGetValue(participantId, out var set)) return new();
        lock (set) { return set.ToList(); }
    }

    public bool AwardBadge(Guid roomId, Guid participantId, string badge)
    {
        var roomBadges = Achievements.GetOrAdd(roomId, _ => new ConcurrentDictionary<Guid, HashSet<string>>());
        var set = roomBadges.GetOrAdd(participantId, _ => new HashSet<string>(StringComparer.OrdinalIgnoreCase));
        lock (set)
        {
            return set.Add(badge);
        }
    }

    public Dictionary<Guid, List<string>> GetRoomBadges(Guid roomId)
    {
        if (!Achievements.TryGetValue(roomId, out var roomBadges)) return new();
        return roomBadges.ToDictionary(kv => kv.Key, kv => { lock (kv.Value) { return kv.Value.ToList(); } });
    }

    public void AddWhiteboardStroke(Guid roomId, DrawStroke stroke)
    {
        var list = Whiteboards.GetOrAdd(roomId, _ => new List<DrawStroke>());
        lock (list)
        {
            list.Add(stroke);
            if (list.Count > 400) list.RemoveAt(0);
        }
    }

    public List<DrawStroke> GetWhiteboard(Guid roomId)
    {
        if (!Whiteboards.TryGetValue(roomId, out var list)) return new();
        lock (list) { return list.ToList(); }
    }

    public void ClearWhiteboard(Guid roomId)
    {
        if (Whiteboards.TryGetValue(roomId, out var list))
        {
            lock (list) { list.Clear(); }
        }
    }

    public void UndoLastStroke(Guid roomId)
    {
        if (Whiteboards.TryGetValue(roomId, out var list))
        {
            lock (list)
            {
                if (list.Count > 0) list.RemoveAt(list.Count - 1);
            }
        }
    }

    public void CleanupRoom(Guid roomId)
    {
        ActiveGames.TryRemove(roomId, out _);
        Whiteboards.TryRemove(roomId, out _);
        ActiveScreenSharerConnection.TryRemove(roomId, out _);
        ActiveChallenges.TryRemove(roomId, out _);
        ActiveDateNights.TryRemove(roomId, out _);
        Achievements.TryRemove(roomId, out _);
        ScheduledSecrets.TryRemove(roomId, out _);
        _roomLocks.TryRemove(roomId, out _);
    }
}
