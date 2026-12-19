using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Roomverse.Api.Hubs;
using Roomverse.Api.Services;
using Roomverse.Core.Domain;
using Roomverse.Core.Dtos;
using Roomverse.Core.Security;
using Roomverse.Core.Validation;
using Roomverse.Data;

var builder = WebApplication.CreateBuilder(args);

// ----------------------------------------------------------------------------
// 1. Core Services & Pure ADO.NET Repositories
// ----------------------------------------------------------------------------
var connectionString = builder.Configuration.GetConnectionString("RoomverseDb")
    ?? throw new InvalidOperationException("ConnectionStrings:RoomverseDb is missing.");

builder.Services.AddSingleton<ISqlConnectionFactory>(_ => new SqlConnectionFactory(connectionString));
builder.Services.AddSingleton<RoomRepository>();
builder.Services.AddSingleton<ActivityRepository>();
builder.Services.AddSingleton<RoomRuntimeManager>();
builder.Services.AddHostedService<RoomCleanupService>();
builder.Services.AddHttpClient("giphy", client =>
{
    client.BaseAddress = new Uri("https://api.giphy.com/v1/gifs/");
    client.Timeout = TimeSpan.FromSeconds(8);
});

builder.Services.AddSignalR(options =>
{
    options.MaximumReceiveMessageSize = 256 * 1024; // 256 KB safe ceiling for strokes/SDP
    options.EnableDetailedErrors = builder.Environment.IsDevelopment();
});

builder.Services.AddOpenApi();

// ----------------------------------------------------------------------------
// 2. CORS & Rate Limiting
// ----------------------------------------------------------------------------
var allowedOrigins = builder.Configuration.GetSection("Roomverse:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("RoomverseCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddFixedWindowLimiter("room-create", o =>
    {
        o.PermitLimit = 10;
        o.Window = TimeSpan.FromMinutes(1);
        o.QueueLimit = 0;
    });
    options.AddFixedWindowLimiter("room-join", o =>
    {
        o.PermitLimit = 25;
        o.Window = TimeSpan.FromMinutes(1);
        o.QueueLimit = 0;
    });
});

var app = builder.Build();

// ----------------------------------------------------------------------------
// 3. Security Headers Middleware
// ----------------------------------------------------------------------------
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    context.Response.Headers["Permissions-Policy"] = "camera=(self), microphone=(self), display-capture=(self)";
    await next();
});

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("RoomverseCors");
app.UseRateLimiter();

// Serve built frontend static files in production container deployments.
app.UseDefaultFiles();
app.UseStaticFiles();

// ----------------------------------------------------------------------------
// 4. REST Endpoints
// ----------------------------------------------------------------------------
app.MapGet("/api/health", () => Results.Ok(new
{
    status = "healthy",
    service = "Roomverse API",
    runtime = Environment.Version.ToString(),
    utc = DateTime.UtcNow
}));

app.MapGet("/api/config/ice-servers", (IConfiguration config) =>
{
    var stunUrls = config.GetSection("Roomverse:Ice:StunUrls").Get<string[]>()
        ?? ["stun:stun.l.google.com:19302"];
    var turnUrl = config["Roomverse:Ice:TurnUrl"];
    var turnSecret = config["Roomverse:Ice:TurnSharedSecret"];

    var servers = new List<IceServerDto>
    {
        new() { Urls = stunUrls.ToList() }
    };

    bool turnConfigured = false;
    if (!string.IsNullOrWhiteSpace(turnUrl) && !string.IsNullOrWhiteSpace(turnSecret))
    {
        var (u, c) = SecurityHelpers.CreateTurnCredentials(turnSecret);
        servers.Add(new IceServerDto
        {
            Urls = [turnUrl],
            Username = u,
            Credential = c
        });
        turnConfigured = true;
    }

    return Results.Ok(new IceConfigResponse
    {
        IceServers = servers,
        TurnConfigured = turnConfigured
    });
});

// Real GIF provider proxy (GIPHY). Requires Roomverse:GiphyApiKey (or env Roomverse__GiphyApiKey).
// Never returns fake/simulated results when unconfigured.
app.MapGet("/api/gifs/trending", async (IConfiguration config, IHttpClientFactory httpFactory) =>
{
    var apiKey = config["Roomverse:GiphyApiKey"];
    if (string.IsNullOrWhiteSpace(apiKey))
    {
        return Results.Ok(new
        {
            configured = false,
            provider = "giphy",
            message = "GIF search requires a GIPHY API key. Set Roomverse:GiphyApiKey (or env Roomverse__GiphyApiKey).",
            items = Array.Empty<object>()
        });
    }

    var client = httpFactory.CreateClient("giphy");
    var url = $"trending?api_key={Uri.EscapeDataString(apiKey)}&limit=18&rating=pg-13";
    return await FetchGiphyItemsAsync(client, url);
});

app.MapGet("/api/gifs/search", async (string? q, IConfiguration config, IHttpClientFactory httpFactory) =>
{
    var apiKey = config["Roomverse:GiphyApiKey"];
    if (string.IsNullOrWhiteSpace(apiKey))
    {
        return Results.Ok(new
        {
            configured = false,
            provider = "giphy",
            message = "GIF search requires a GIPHY API key. Set Roomverse:GiphyApiKey (or env Roomverse__GiphyApiKey).",
            items = Array.Empty<object>()
        });
    }

    var query = (q ?? string.Empty).Trim();
    if (string.IsNullOrEmpty(query))
        return Results.BadRequest(new { error = "Search query 'q' is required." });

    var client = httpFactory.CreateClient("giphy");
    var url = $"search?api_key={Uri.EscapeDataString(apiKey)}&q={Uri.EscapeDataString(query)}&limit=18&rating=pg-13&lang=en";
    return await FetchGiphyItemsAsync(client, url);
});

app.MapGet("/api/rooms/lookup/{identifier}", async (string identifier, RoomRepository repo) =>
{
    var room = await repo.GetRoomByCodeOrInviteAsync(identifier);
    if (room is null)
        return Results.NotFound(new { error = "No active room found with that name, code, or invite link." });

    return Results.Ok(new RoomLookupResponse
    {
        RoomId = room.RoomId,
        RoomName = room.RoomName,
        RoomCode = room.RoomCode,
        HasPassword = room.HasPassword,
        WaitingRoomEnabled = room.WaitingRoomEnabled,
        IsLocked = room.IsLocked,
        Theme = room.Theme,
        ActiveParticipantCount = room.ActiveParticipantCount,
        MaxParticipants = room.MaxParticipants,
        Status = room.Status
    });
});

app.MapPost("/api/rooms", async (CreateRoomRequest req, RoomRepository roomRepo, ActivityRepository activityRepo) =>
{
    var nameCheck = InputValidator.ValidateRoomName(req.RoomName);
    if (!nameCheck.IsValid) return Results.BadRequest(new { error = nameCheck.Error });

    var hostCheck = InputValidator.ValidateDisplayName(req.HostDisplayName);
    if (!hostCheck.IsValid) return Results.BadRequest(new { error = hostCheck.Error });

    var pwCheck = InputValidator.ValidatePassword(req.Password);
    if (!pwCheck.IsValid) return Results.BadRequest(new { error = pwCheck.Error });

    byte[]? pwHash = null, pwSalt = null;
    if (!string.IsNullOrEmpty(req.Password))
        (pwHash, pwSalt) = SecurityHelpers.HashPassword(req.Password);

    string rawToken = SecurityHelpers.GenerateSessionToken();
    byte[] tokenHash = SecurityHelpers.ComputeSha256(rawToken);
    string roomCode = SecurityHelpers.GenerateRoomCode();
    string inviteToken = SecurityHelpers.GenerateInviteToken();
    string theme = RoomThemes.Normalize(req.Theme);
    int maxParticipants = Math.Clamp(req.MaxParticipants, 2, 50);
    string color = InputValidator.SanitizeAvatarColor(req.AvatarColor);
    string emoji = InputValidator.SanitizeAvatarEmoji(req.AvatarEmoji);

    var (status, roomId, hostId) = await roomRepo.CreateRoomWithHostAsync(
        nameCheck.Clean, roomCode, inviteToken, pwHash, pwSalt,
        theme, req.WaitingRoomEnabled, maxParticipants,
        hostCheck.Clean, color, emoji, tokenHash);

    if (status == CreateRoomStatus.DuplicateRoomName)
        return Results.Conflict(new { error = "A room with that name already exists. Please choose a unique name." });
    if (status != CreateRoomStatus.Ok)
        return Results.BadRequest(new { error = "Could not create room with those settings." });

    var session = await BuildSessionResponseAsync(rawToken, tokenHash, roomRepo, activityRepo);
    return Results.Created($"/api/rooms/{roomCode}", session);
}).RequireRateLimiting("room-create");

app.MapPost("/api/rooms/join", async (JoinRoomRequest req, HttpContext http, RoomRepository roomRepo, ActivityRepository activityRepo) =>
{
    var nameCheck = InputValidator.ValidateDisplayName(req.DisplayName);
    if (!nameCheck.IsValid) return Results.BadRequest(new { error = nameCheck.Error });

    var room = await roomRepo.GetRoomByCodeOrInviteAsync(req.Identifier);
    if (room is null)
        return Results.NotFound(new { error = "Room not found. Check the room code, name, or invite link." });

    if (room.HasPassword)
    {
        if (string.IsNullOrEmpty(req.Password) || room.PasswordHash is null || room.PasswordSalt is null ||
            !SecurityHelpers.VerifyPassword(req.Password, room.PasswordHash, room.PasswordSalt))
        {
            return Results.Json(new { error = "Incorrect room password." }, statusCode: StatusCodes.Status401Unauthorized);
        }
    }

    string rawToken = SecurityHelpers.GenerateSessionToken();
    byte[] tokenHash = SecurityHelpers.ComputeSha256(rawToken);
    string ip = http.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    byte[] fingerprint = SecurityHelpers.ComputeSha256($"{room.RoomId}:{ip}");

    var (status, _, _) = await roomRepo.JoinRoomAsync(
        room.RoomId, nameCheck.Clean,
        InputValidator.SanitizeAvatarColor(req.AvatarColor),
        InputValidator.SanitizeAvatarEmoji(req.AvatarEmoji),
        tokenHash, fingerprint);

    return status switch
    {
        JoinRoomStatus.Ok => Results.Ok(await BuildSessionResponseAsync(rawToken, tokenHash, roomRepo, activityRepo)),
        JoinRoomStatus.DuplicateUsername => Results.Conflict(new { error = "That display name is already taken in this room (names are case-insensitive)." }),
        JoinRoomStatus.RoomLocked => Results.Json(new { error = "This room is currently locked by the host." }, statusCode: StatusCodes.Status403Forbidden),
        JoinRoomStatus.Banned => Results.Json(new { error = "You have been banned from this room." }, statusCode: StatusCodes.Status403Forbidden),
        JoinRoomStatus.RoomFull => Results.Conflict(new { error = "This room has reached its maximum capacity." }),
        JoinRoomStatus.RoomClosing => Results.Conflict(new { error = "This room is closing." }),
        _ => Results.NotFound(new { error = "Room not found." })
    };
}).RequireRateLimiting("room-join");

app.MapPost("/api/rooms/reconnect", async (ReconnectSessionRequest req, RoomRepository roomRepo, ActivityRepository activityRepo) =>
{
    if (string.IsNullOrWhiteSpace(req.SessionToken))
        return Results.BadRequest(new { error = "Missing session token." });

    byte[] hash = SecurityHelpers.ComputeSha256(req.SessionToken);
    var session = await BuildSessionResponseAsync(req.SessionToken, hash, roomRepo, activityRepo);
    if (session is null)
        return Results.NotFound(new { error = "Session expired or room no longer exists." });

    if (session.Participant.Status is ParticipantStatuses.Banned or ParticipantStatuses.Kicked or ParticipantStatuses.Rejected or ParticipantStatuses.Left)
        return Results.Json(new { error = $"Session ended ({session.Participant.Status})." }, statusCode: StatusCodes.Status403Forbidden);

    return Results.Ok(session);
});

app.MapHub<RoomHub>("/hubs/room");
app.MapFallbackToFile("index.html");

app.Run();

static async Task<SessionResponse?> BuildSessionResponseAsync(
    string rawToken,
    byte[] tokenHash,
    RoomRepository roomRepo,
    ActivityRepository activityRepo)
{
    var ctx = await roomRepo.GetSessionByTokenHashAsync(tokenHash);
    if (ctx is null) return null;

    var allParticipants = await roomRepo.GetParticipantsAsync(ctx.Room.RoomId);
    var messages = await activityRepo.GetRecentMessagesAsync(ctx.Room.RoomId, 80);
    var playlist = await activityRepo.GetPlaylistAsync(ctx.Room.RoomId);
    var polls = await activityRepo.GetPollsAsync(ctx.Room.RoomId);

    return new SessionResponse
    {
        SessionToken = rawToken,
        Room = RoomSummaryDto.FromRecord(ctx.Room),
        Participant = ParticipantDto.FromRecord(ctx.Participant),
        Participants = allParticipants.Where(p => p.Status == ParticipantStatuses.Approved).Select(ParticipantDto.FromRecord).ToList(),
        PendingParticipants = ctx.Participant.IsHost
            ? allParticipants.Where(p => p.Status == ParticipantStatuses.Pending).Select(ParticipantDto.FromRecord).ToList()
            : new List<ParticipantDto>(),
        RecentMessages = messages,
        Playlist = playlist,
        Polls = polls
    };
}

static async Task<IResult> FetchGiphyItemsAsync(HttpClient client, string relativeUrl)
{
    try
    {
        using var resp = await client.GetAsync(relativeUrl);
        if (!resp.IsSuccessStatusCode)
            return Results.Json(new { configured = true, provider = "giphy", error = "GIF provider returned an error.", items = Array.Empty<object>() }, statusCode: 502);

        using var stream = await resp.Content.ReadAsStreamAsync();
        using var doc = await System.Text.Json.JsonDocument.ParseAsync(stream);
        var list = new List<object>();

        if (doc.RootElement.TryGetProperty("data", out var data) && data.ValueKind == System.Text.Json.JsonValueKind.Array)
        {
            foreach (var item in data.EnumerateArray())
            {
                var id = item.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? "" : "";
                var title = item.TryGetProperty("title", out var tEl) ? tEl.GetString() ?? "GIF" : "GIF";
                if (!item.TryGetProperty("images", out var imgs)) continue;

                var preview = imgs.TryGetProperty("fixed_width_small", out var fw) && fw.TryGetProperty("url", out var fu)
                    ? fu.GetString()
                    : null;
                var full = imgs.TryGetProperty("fixed_height", out var fh) && fh.TryGetProperty("url", out var hu)
                    ? hu.GetString()
                    : preview;

                if (!string.IsNullOrEmpty(preview) && !string.IsNullOrEmpty(full))
                {
                    list.Add(new { id, title, previewUrl = preview, url = full });
                }
            }
        }

        return Results.Ok(new { configured = true, provider = "giphy", items = list });
    }
    catch
    {
        return Results.Json(new { configured = true, provider = "giphy", error = "Unable to reach GIF provider.", items = Array.Empty<object>() }, statusCode: 502);
    }
}
