using Microsoft.AspNetCore.SignalR;
using Roomverse.Api.Hubs;
using Roomverse.Data;

namespace Roomverse.Api.Services;

/// <summary>
/// Background worker that monitors rooms whose host disconnect grace window
/// has expired (or rooms abandoned for >12 hours). It disconnects remaining
/// viewers, purges in-memory game/whiteboard state, and deletes the room from
/// SQL Server so zero stale resources remain.
/// </summary>
public sealed class RoomCleanupService : BackgroundService
{
    private readonly RoomRepository _rooms;
    private readonly RoomRuntimeManager _runtime;
    private readonly IHubContext<RoomHub> _hub;
    private readonly ILogger<RoomCleanupService> _logger;

    public RoomCleanupService(
        RoomRepository rooms,
        RoomRuntimeManager runtime,
        IHubContext<RoomHub> hub,
        ILogger<RoomCleanupService> logger)
    {
        _rooms = rooms;
        _runtime = runtime;
        _hub = hub;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(15));
        while (!stoppingToken.IsCancellationRequested && await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                var expired = await _rooms.GetExpiredRoomsAsync(stoppingToken);
                foreach (var room in expired)
                {
                    _logger.LogInformation("Cleaning up expired room {RoomName} ({RoomId}), status={Status}",
                        room.RoomName, room.RoomId, room.Status);

                    await _hub.Clients.Group(room.RoomId.ToString())
                        .SendAsync("RoomEnded", new
                        {
                            reason = "Host disconnected and the reconnection window expired."
                        }, stoppingToken);

                    _runtime.CleanupRoom(room.RoomId);
                    await _rooms.DeleteRoomAndCleanupAsync(room.RoomId, "GRACE_EXPIRED", stoppingToken);
                }
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                _logger.LogWarning(ex, "Error during expired room cleanup tick.");
            }
        }
    }
}
