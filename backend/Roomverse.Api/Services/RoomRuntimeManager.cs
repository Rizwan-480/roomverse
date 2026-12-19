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

/// <summary>
/// Thread-safe in-memory coordinator for live SignalR connections, active
/// server-authoritative game sessions, and collaborative whiteboard strokes.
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
        _roomLocks.TryRemove(roomId, out _);
    }
}
