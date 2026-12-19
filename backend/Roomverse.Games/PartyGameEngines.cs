using System.Security.Cryptography;
using Roomverse.Core.Domain;
using Roomverse.Core.Validation;

namespace Roomverse.Games;

/// <summary>
/// Synchronized multiplayer Memory Match card grid engine.
/// </summary>
public sealed class MemoryMatchEngine
{
    private static readonly string[] Symbols = ["film", "moon", "headphones", "popcorn", "rocket", "gem", "flame", "flower", "gamepad", "star", "music", "heart"];

    public sealed class MemoryCard
    {
        public int Index { get; set; }
        public string Symbol { get; set; } = string.Empty;
        public bool IsMatched { get; set; }
    }

    public sealed class MemoryPublicState
    {
        public string GameType => "memory";
        public int TotalCards { get; set; }
        public List<int> MatchedIndices { get; set; } = new();
        public Dictionary<int, string> RevealedSymbols { get; set; } = new();
        public Guid CurrentTurnId { get; set; }
        public string CurrentTurnName { get; set; } = string.Empty;
        public Dictionary<string, int> Scores { get; set; } = new();
        public bool IsComplete { get; set; }
        public string? WinnerName { get; set; }
        public string LastAction { get; set; } = "Flip two cards to find a pair!";
        public bool PendingMismatchClear { get; set; }
    }

    private readonly List<MemoryCard> _cards = new();
    private readonly List<(Guid Id, string Name)> _players;
    private readonly Dictionary<Guid, int> _scores = new();
    private readonly List<int> _flipped = new();
    private int _turnIdx;
    private bool _pendingClear;
    private string _lastAction = "Flip two cards to find a pair!";

    public MemoryMatchEngine(IEnumerable<(Guid Id, string Name)> players, int pairs = 8)
    {
        _players = players.ToList();
        if (_players.Count < 1) throw new InvalidOperationException("At least 1 player required.");
        foreach (var p in _players) _scores[p.Id] = 0;

        int usePairs = Math.Clamp(pairs, 4, Symbols.Length);
        var pool = new List<string>();
        for (int i = 0; i < usePairs; i++)
        {
            pool.Add(Symbols[i]);
            pool.Add(Symbols[i]);
        }
        for (int i = pool.Count - 1; i > 0; i--)
        {
            int j = RandomNumberGenerator.GetInt32(i + 1);
            (pool[i], pool[j]) = (pool[j], pool[i]);
        }
        for (int i = 0; i < pool.Count; i++)
            _cards.Add(new MemoryCard { Index = i, Symbol = pool[i] });
    }

    public (bool Ok, bool MismatchNeedsDelay, bool ScoredPair, Guid? ScorerId, string? Error) FlipCard(Guid playerId, int cardIndex)
    {
        if (_pendingClear) return (false, false, false, null, "Wait a moment for cards to flip back.");
        if (_cards.All(c => c.IsMatched)) return (false, false, false, null, "Game complete!");
        if (_players[_turnIdx].Id != playerId) return (false, false, false, null, "It's not your turn.");
        if (cardIndex < 0 || cardIndex >= _cards.Count) return (false, false, false, null, "Invalid card.");
        if (_cards[cardIndex].IsMatched || _flipped.Contains(cardIndex))
            return (false, false, false, null, "Card already revealed.");

        _flipped.Add(cardIndex);

        if (_flipped.Count == 1)
        {
            _lastAction = $"{_players[_turnIdx].Name} flipped a card...";
            return (true, false, false, null, null);
        }

        var c1 = _cards[_flipped[0]];
        var c2 = _cards[_flipped[1]];
        if (c1.Symbol == c2.Symbol)
        {
            c1.IsMatched = true;
            c2.IsMatched = true;
            _scores[playerId] += 1;
            _flipped.Clear();
            _lastAction = $"{_players[_turnIdx].Name} matched {c1.Symbol}! Go again!";
            return (true, false, true, playerId, null);
        }

        _pendingClear = true;
        _lastAction = "No match — switching turn!";
        return (true, true, false, null, null);
    }

    public void ResolveMismatch()
    {
        _flipped.Clear();
        _pendingClear = false;
        _turnIdx = (_turnIdx + 1) % _players.Count;
    }

    public MemoryPublicState GetState()
    {
        bool complete = _cards.All(c => c.IsMatched);
        var revealed = new Dictionary<int, string>();
        foreach (var c in _cards.Where(c => c.IsMatched))
            revealed[c.Index] = c.Symbol;
        foreach (var idx in _flipped)
            revealed[idx] = _cards[idx].Symbol;

        string? winner = null;
        if (complete)
        {
            var top = _players.OrderByDescending(p => _scores[p.Id]).First();
            winner = top.Name;
        }

        return new MemoryPublicState
        {
            TotalCards = _cards.Count,
            MatchedIndices = _cards.Where(c => c.IsMatched).Select(c => c.Index).ToList(),
            RevealedSymbols = revealed,
            CurrentTurnId = _players[_turnIdx].Id,
            CurrentTurnName = _players[_turnIdx].Name,
            Scores = _players.ToDictionary(p => p.Name, p => _scores[p.Id]),
            IsComplete = complete,
            WinnerName = winner,
            LastAction = _lastAction,
            PendingMismatchClear = _pendingClear
        };
    }
}

/// <summary>
/// Server-authoritative state for prompt-based party & date-night games:
/// Truth or Dare, Would You Rather, Never Have I Ever, Couple Quiz, Trivia,
/// Pictionary, and Charades.
/// </summary>
public sealed class PartyGameEngine
{
    public string GameType { get; }
    private readonly List<GamePromptRecord> _prompts;
    private readonly List<(Guid Id, string Name)> _players;
    private readonly Dictionary<Guid, string> _answers = new();
    private readonly Dictionary<Guid, int> _scores = new();
    private int _promptIdx = -1;
    private int _actorIdx;
    private bool _revealed;
    private DateTime? _roundStartedAtUtc;
    private string? _roundWinnerName;
    private string _lastAction = "Ready to play!";

    public PartyGameEngine(string gameType, List<GamePromptRecord> prompts, IEnumerable<(Guid Id, string Name)> players)
    {
        GameType = gameType;
        _prompts = prompts.Count > 0
            ? prompts.OrderBy(_ => RandomNumberGenerator.GetInt32(int.MaxValue)).ToList()
            : [new GamePromptRecord { GameType = gameType, PromptText = "Share a favorite memory with the room!", OptionAText = "Option A", OptionBText = "Option B" }];
        _players = players.ToList();
        foreach (var p in _players) _scores[p.Id] = 0;
        NextRound();
    }

    public GamePromptRecord CurrentPrompt => _prompts[Math.Max(0, _promptIdx) % _prompts.Count];
    public (Guid Id, string Name) CurrentActor => _players[_actorIdx % _players.Count];

    public void NextRound(string? truthOrDareChoice = null)
    {
        _answers.Clear();
        _revealed = false;
        _roundWinnerName = null;
        _roundStartedAtUtc = DateTime.UtcNow;

        if (GameType == "truthordare" && !string.IsNullOrWhiteSpace(truthOrDareChoice))
        {
            var cat = truthOrDareChoice.Trim().ToLowerInvariant();
            var filtered = _prompts.Select((p, i) => (p, i)).Where(x => x.p.Category == cat).ToList();
            if (filtered.Count > 0)
            {
                _promptIdx = filtered[RandomNumberGenerator.GetInt32(filtered.Count)].i;
                _actorIdx = (_actorIdx + 1) % _players.Count;
                _lastAction = $"{CurrentActor.Name} chose {cat.ToUpperInvariant()}!";
                return;
            }
        }

        _promptIdx = (_promptIdx + 1) % _prompts.Count;
        _actorIdx = (_actorIdx + 1) % _players.Count;
        _lastAction = GameType switch
        {
            "pictionary" => $"{CurrentActor.Name} is drawing! Type your guess!",
            "charades" => $"{CurrentActor.Name} is acting! First to guess wins!",
            "truthordare" => $"{CurrentActor.Name}'s turn — Truth or Dare?",
            _ => "New round! Lock in your answer!"
        };
    }

    public (bool Ok, int PointsAwarded, bool CorrectGuess, string? Error) SubmitResponse(Guid playerId, string value)
    {
        if (_players.All(p => p.Id != playerId)) return (false, 0, false, "Player not in game.");
        var playerName = _players.First(p => p.Id == playerId).Name;

        if (GameType == "pictionary" || GameType == "charades")
        {
            if (playerId == CurrentActor.Id)
                return (false, 0, false, "You cannot guess your own prompt!");
            if (_roundWinnerName is not null)
                return (false, 0, false, "Someone already guessed correctly this round!");

            string normGuess = InputValidator.NormalizeGuess(value);
            string normTarget = InputValidator.NormalizeGuess(CurrentPrompt.PromptText);
            if (!string.IsNullOrEmpty(normTarget) && normGuess == normTarget)
            {
                _roundWinnerName = playerName;
                _revealed = true;
                _scores[playerId] += 100;
                _scores[CurrentActor.Id] += 50;
                _lastAction = $"{playerName} guessed it! (+100 pts)";
                return (true, 100, true, null);
            }
            return (true, 0, false, null);
        }

        _answers[playerId] = value;

        if (GameType == "trivia" && int.TryParse(value, out var chosenIdx) && CurrentPrompt.CorrectAnswerIndex == chosenIdx)
        {
            int elapsed = _roundStartedAtUtc.HasValue ? (int)(DateTime.UtcNow - _roundStartedAtUtc.Value).TotalSeconds : 10;
            int bonus = Math.Clamp(150 - elapsed * 5, 50, 150);
            _scores[playerId] += bonus;
            _lastAction = $"{playerName} answered!";
            if (_answers.Count >= _players.Count) _revealed = true;
            return (true, bonus, true, null);
        }

        if (_answers.Count >= _players.Count)
        {
            _revealed = true;
            _lastAction = GameType == "couplequiz"
                ? $"Compatibility reveal! {ComputeCompatibilityPercent()}% match!"
                : "Everyone answered — results revealed!";
        }
        else
        {
            _lastAction = $"{playerName} locked in their answer ({_answers.Count}/{_players.Count}).";
        }

        return (true, 0, false, null);
    }

    public void Reveal() => _revealed = true;

    public object GetViewForPlayer(Guid viewerParticipantId)
    {
        bool isActor = viewerParticipantId == CurrentActor.Id;
        bool hidePromptFromViewer = (GameType == "pictionary" || GameType == "charades") && !isActor && !_revealed;

        string displayPrompt = hidePromptFromViewer
            ? (GameType == "pictionary"
                ? $"Hint: {CurrentPrompt.PromptText.Length} letters"
                : "Watch closely and guess the prompt!")
            : CurrentPrompt.PromptText;

        var votesBreakdown = _answers.Values
            .GroupBy(v => v)
            .ToDictionary(g => g.Key, g => g.Count());

        return new
        {
            GameType,
            PromptId = CurrentPrompt.PromptId,
            Category = CurrentPrompt.Category,
            PromptText = displayPrompt,
            SecretLength = CurrentPrompt.PromptText.Length,
            OptionA = CurrentPrompt.OptionAText,
            OptionB = CurrentPrompt.OptionBText,
            Choices = CurrentPrompt.Choices,
            CorrectAnswerIndex = _revealed ? CurrentPrompt.CorrectAnswerIndex : null,
            ActorId = CurrentActor.Id,
            ActorName = CurrentActor.Name,
            IsYouActor = isActor,
            IsRevealed = _revealed,
            AnsweredCount = _answers.Count,
            TotalPlayers = _players.Count,
            YourAnswer = _answers.TryGetValue(viewerParticipantId, out var a) ? a : null,
            VotesBreakdown = _revealed ? votesBreakdown : new Dictionary<string, int>(),
            NamedAnswers = _revealed
                ? _answers.ToDictionary(kv => _players.First(p => p.Id == kv.Key).Name, kv => kv.Value)
                : new Dictionary<string, string>(),
            CompatibilityPercent = (GameType == "couplequiz" && _revealed) ? ComputeCompatibilityPercent() : (int?)null,
            RoundWinnerName = _roundWinnerName,
            Scores = _players.ToDictionary(p => p.Name, p => _scores[p.Id]),
            LastAction = _lastAction
        };
    }

    private int ComputeCompatibilityPercent()
    {
        if (_answers.Count < 2) return 100;
        var vals = _answers.Values.ToList();
        var topGroup = vals.GroupBy(v => v).Max(g => g.Count());
        return (int)Math.Round(topGroup * 100.0 / vals.Count);
    }

    public IReadOnlyList<Guid> GetAllPlayerIds() => _players.Select(p => p.Id).ToList();
}
