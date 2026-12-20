using System.Security.Cryptography;

namespace Roomverse.Games;

/// <summary>
/// Server-authoritative Multiplayer Reaction Challenge.
/// Host starts a round → server waits a random 1.5–4.5 s delay → flips phase
/// to "Go" and timestamps UtcNow. Clicking early triggers a false-start lock!
/// </summary>
public sealed class ReactionChallengeEngine
{
    public sealed class ReactionResult
    {
        public Guid ParticipantId { get; set; }
        public string DisplayName { get; set; } = string.Empty;
        public int ReactionMs { get; set; }
        public bool FalseStart { get; set; }
    }

    public sealed class ReactionState
    {
        public string GameType => "reaction";
        public string Phase { get; set; } = "Idle"; // Idle | Waiting | Go | Complete
        public int Round { get; set; }
        public int Generation { get; set; }
        public List<ReactionResult> Results { get; set; } = new();
        public string? WinnerName { get; set; }
        public int? WinnerMs { get; set; }
        public Dictionary<string, int> Scores { get; set; } = new();
        public string LastAction { get; set; } = "Ready for a lightning reflex test!";
    }

    private readonly List<(Guid Id, string Name)> _players;
    private readonly Dictionary<Guid, int> _scores = new();
    private readonly List<ReactionResult> _results = new();
    private string _phase = "Idle";
    private int _round;
    private int _generation;
    private DateTime _goTimestampUtc;
    private string? _winnerName;
    private int? _winnerMs;
    private string _lastAction = "Host clicks Start Round — wait for GO, then tap fast!";

    public ReactionChallengeEngine(IEnumerable<(Guid Id, string Name)> players)
    {
        _players = players.ToList();
        foreach (var p in _players) _scores[p.Id] = 0;
    }

    public (int DelayMs, int Generation) BeginCountdown()
    {
        _generation++;
        _round++;
        _results.Clear();
        _winnerName = null;
        _winnerMs = null;
        _phase = "Waiting";
        _lastAction = "Wait for GREEN... do NOT tap early!";
        int delay = RandomNumberGenerator.GetInt32(1600, 4400);
        return (delay, _generation);
    }

    public bool TriggerGo(int expectedGeneration)
    {
        if (_generation != expectedGeneration || _phase != "Waiting") return false;
        _phase = "Go";
        _goTimestampUtc = DateTime.UtcNow;
        _lastAction = "GO! TAP NOW!";
        return true;
    }

    public (bool Ok, bool ScoredWin, Guid? WinnerId, string? Error) Tap(Guid playerId)
    {
        var player = _players.FirstOrDefault(p => p.Id == playerId);
        if (player.Id == Guid.Empty) return (false, false, null, "Player not in game.");
        if (_phase == "Idle" || _phase == "Complete")
            return (false, false, null, "Wait for the host to start the next round.");
        if (_results.Any(r => r.ParticipantId == playerId))
            return (false, false, null, "You already tapped this round.");

        if (_phase == "Waiting")
        {
            _results.Add(new ReactionResult
            {
                ParticipantId = playerId,
                DisplayName = player.Name,
                ReactionMs = -1,
                FalseStart = true
            });
            _lastAction = $"{player.Name} jumped the gun! (False start)";
            CheckRoundDone();
            return (true, false, null, null);
        }

        int ms = Math.Max(1, (int)(DateTime.UtcNow - _goTimestampUtc).TotalMilliseconds);
        _results.Add(new ReactionResult
        {
            ParticipantId = playerId,
            DisplayName = player.Name,
            ReactionMs = ms,
            FalseStart = false
        });

        bool isFirstValid = _winnerName is null;
        if (isFirstValid)
        {
            _winnerName = player.Name;
            _winnerMs = ms;
            _scores[playerId] += 100;
            _lastAction = $"{player.Name} was fastest at {ms} ms! (+100 pts)";
        }
        else
        {
            _lastAction = $"{player.Name} tapped at {ms} ms!";
        }

        CheckRoundDone();
        return (true, isFirstValid, isFirstValid ? playerId : null, null);
    }

    private void CheckRoundDone()
    {
        if (_results.Count >= _players.Count)
        {
            _phase = "Complete";
        }
    }

    public ReactionState GetState() => new()
    {
        Phase = _phase,
        Round = _round,
        Generation = _generation,
        Results = _results.OrderBy(r => r.FalseStart ? 1 : 0).ThenBy(r => r.ReactionMs).ToList(),
        WinnerName = _winnerName,
        WinnerMs = _winnerMs,
        Scores = _players.ToDictionary(p => p.Name, p => _scores[p.Id]),
        LastAction = _lastAction
    };
}

/// <summary>
/// Turn-based Collaborative Storytelling game where players build a wild,
/// funny, or romantic story one sentence at a time with synchronized starters.
/// </summary>
public sealed class CollaborativeStoryEngine
{
    private static readonly string[] Starters =
    [
        "It started during a midnight power outage when our TV turned itself on and showed...",
        "Two strangers reached for the very last box of caramel popcorn and accidentally...",
        "The elevator stopped between floors 13 and 14, and someone whispered...",
        "On our spontaneous road trip, the GPS suddenly rerouted us toward a glowing lighthouse that...",
        "Nobody expected the delivery box on the porch to contain a handwritten map leading to...",
        "At exactly 11:59 PM, every phone in the room received the same mysterious invitation saying..."
    ];

    public sealed record StoryLine(string AuthorName, string Text, DateTime CreatedAtUtc);

    public sealed class StoryState
    {
        public string GameType => "story";
        public string Starter { get; set; } = string.Empty;
        public List<StoryLine> Lines { get; set; } = new();
        public Guid CurrentTurnId { get; set; }
        public string CurrentTurnName { get; set; } = string.Empty;
        public int RoundCount { get; set; }
        public string LastAction { get; set; } = string.Empty;
    }

    private readonly List<(Guid Id, string Name)> _players;
    private readonly List<StoryLine> _lines = new();
    private string _starter = string.Empty;
    private int _turnIdx;
    private int _starterCursor;
    private string _lastAction = string.Empty;

    public CollaborativeStoryEngine(IEnumerable<(Guid Id, string Name)> players)
    {
        _players = players.ToList();
        _starterCursor = RandomNumberGenerator.GetInt32(Starters.Length);
        NewStory();
    }

    public void NewStory()
    {
        _lines.Clear();
        _turnIdx = 0;
        _starter = Starters[_starterCursor % Starters.Length];
        _starterCursor++;
        _lastAction = $"New story started! {_players[_turnIdx].Name}, add the next sentence!";
    }

    public (bool Ok, string? Error) AddLine(Guid playerId, string text)
    {
        var clean = (text ?? string.Empty).Trim();
        if (clean.Length is < 2 or > 260)
            return (false, "Write between 2 and 260 characters for your sentence.");
        if (_players[_turnIdx].Id != playerId)
            return (false, $"Wait for {_players[_turnIdx].Name}'s turn!");

        var author = _players[_turnIdx].Name;
        _lines.Add(new StoryLine(author, clean, DateTime.UtcNow));
        _turnIdx = (_turnIdx + 1) % _players.Count;
        _lastAction = $"{author} added a twist! {_players[_turnIdx].Name} is up next.";
        return (true, null);
    }

    public StoryState GetState() => new()
    {
        Starter = _starter,
        Lines = _lines.ToList(),
        CurrentTurnId = _players[_turnIdx].Id,
        CurrentTurnName = _players[_turnIdx].Name,
        RoundCount = _lines.Count,
        LastAction = _lastAction
    };
}
