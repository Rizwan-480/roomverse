using System.Security.Cryptography;
using Roomverse.Core.Domain;
using Roomverse.Core.Validation;

namespace Roomverse.Games;

/// <summary>
/// Synchronized multiplayer Memory Match card grid engine.
/// Includes a monotonically increasing Generation token so delayed mismatch
/// flip-back timers from a previous round can NEVER corrupt a new rematch.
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
        public int Generation { get; set; }
        public int TotalCards { get; set; }
        public int MatchedPairs { get; set; }
        public int TotalPairs { get; set; }
        public int Moves { get; set; }
        public List<int> MatchedIndices { get; set; } = new();
        public Dictionary<int, string> RevealedSymbols { get; set; } = new();
        public Guid CurrentTurnId { get; set; }
        public string CurrentTurnName { get; set; } = string.Empty;
        public Dictionary<string, int> Scores { get; set; } = new();
        public bool IsComplete { get; set; }
        public string? WinnerName { get; set; }
        public bool IsTie { get; set; }
        public string LastAction { get; set; } = "Flip two cards to find a pair!";
        public bool PendingMismatchClear { get; set; }
    }

    private readonly List<MemoryCard> _cards = new();
    private readonly List<(Guid Id, string Name)> _players;
    private readonly Dictionary<Guid, int> _scores = new();
    private readonly List<int> _flipped = new();
    private readonly int _pairs;
    private int _turnIdx;
    private int _moves;
    private int _generation;
    private bool _pendingClear;
    private string _lastAction = "Flip two cards to find a pair!";

    public int CurrentGeneration => _generation;

    public MemoryMatchEngine(IEnumerable<(Guid Id, string Name)> players, int pairs = 8)
    {
        _players = players.ToList();
        if (_players.Count < 1) throw new InvalidOperationException("At least 1 player required.");
        _pairs = Math.Clamp(pairs, 4, Symbols.Length);
        Reset();
    }

    public void Reset()
    {
        _generation++;
        _cards.Clear();
        _flipped.Clear();
        _pendingClear = false;
        _turnIdx = 0;
        _moves = 0;
        _scores.Clear();
        foreach (var p in _players) _scores[p.Id] = 0;

        var pool = new List<string>();
        for (int i = 0; i < _pairs; i++)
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

        _lastAction = $"New board dealt! {_players[_turnIdx].Name} goes first.";
    }

    public (bool Ok, bool MismatchNeedsDelay, int TimerGeneration, bool ScoredPair, Guid? ScorerId, string? Error) FlipCard(Guid playerId, int cardIndex)
    {
        if (_pendingClear) return (false, false, _generation, false, null, "Wait a moment for cards to flip back.");
        if (_cards.All(c => c.IsMatched)) return (false, false, _generation, false, null, "Game complete! Click Rematch to play again.");
        if (_players[_turnIdx].Id != playerId) return (false, false, _generation, false, null, "It's not your turn.");
        if (cardIndex < 0 || cardIndex >= _cards.Count) return (false, false, _generation, false, null, "Invalid card.");
        if (_cards[cardIndex].IsMatched || _flipped.Contains(cardIndex))
            return (false, false, _generation, false, null, "Card is already revealed.");

        _flipped.Add(cardIndex);

        if (_flipped.Count == 1)
        {
            _lastAction = $"{_players[_turnIdx].Name} flipped their first card...";
            return (true, false, _generation, false, null, null);
        }

        _moves++;
        var c1 = _cards[_flipped[0]];
        var c2 = _cards[_flipped[1]];
        if (c1.Symbol == c2.Symbol)
        {
            c1.IsMatched = true;
            c2.IsMatched = true;
            _scores[playerId] += 1;
            _flipped.Clear();
            bool allMatched = _cards.All(c => c.IsMatched);
            _lastAction = allMatched
                ? $"{_players[_turnIdx].Name} found the final pair! Board complete!"
                : $"{_players[_turnIdx].Name} matched a pair! Go again!";
            return (true, false, _generation, true, playerId, null);
        }

        _pendingClear = true;
        _lastAction = _players.Count > 1
            ? "No match — flipping back and switching turn!"
            : "No match — flipping back!";
        return (true, true, _generation, false, null, null);
    }

    public bool ResolveMismatch(int expectedGeneration)
    {
        if (_generation != expectedGeneration || !_pendingClear) return false;
        _flipped.Clear();
        _pendingClear = false;
        _turnIdx = (_turnIdx + 1) % _players.Count;
        _lastAction = $"{_players[_turnIdx].Name}'s turn!";
        return true;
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
        bool isTie = false;
        if (complete)
        {
            int topScore = _players.Max(p => _scores[p.Id]);
            var tops = _players.Where(p => _scores[p.Id] == topScore).ToList();
            if (tops.Count > 1)
            {
                isTie = true;
                winner = string.Join(" & ", tops.Select(t => t.Name));
            }
            else
            {
                winner = tops[0].Name;
            }
        }

        return new MemoryPublicState
        {
            Generation = _generation,
            TotalCards = _cards.Count,
            MatchedPairs = _cards.Count(c => c.IsMatched) / 2,
            TotalPairs = _pairs,
            Moves = _moves,
            MatchedIndices = _cards.Where(c => c.IsMatched).Select(c => c.Index).ToList(),
            RevealedSymbols = revealed,
            CurrentTurnId = _players[_turnIdx].Id,
            CurrentTurnName = _players[_turnIdx].Name,
            Scores = _players.ToDictionary(p => p.Name, p => _scores[p.Id]),
            IsComplete = complete,
            WinnerName = winner,
            IsTie = isTie,
            LastAction = _lastAction,
            PendingMismatchClear = _pendingClear
        };
    }
}

/// <summary>
/// Server-authoritative state for prompt-based party & date-night games:
/// Truth or Dare, Would You Rather, Never Have I Ever, Couple Quiz,
/// Friendship Quiz, Trivia, Guess the Song, Pictionary, and Charades.
/// Uses a shuffled no-repeat deck so questions never repeat within a session
/// until every matching prompt has been played.
/// </summary>
public sealed class PartyGameEngine
{
    public string GameType { get; }
    private readonly List<GamePromptRecord> _allPrompts;
    private readonly Queue<int> _deckQueue = new();
    private readonly Queue<int> _truthQueue = new();
    private readonly Queue<int> _dareQueue = new();
    private readonly HashSet<int> _usedPromptIds = new();
    private readonly List<(Guid Id, string Name)> _players;
    private readonly Dictionary<Guid, string> _answers = new();
    private readonly Dictionary<Guid, int> _scores = new();
    private readonly Dictionary<Guid, int> _completedCounts = new();
    private readonly Dictionary<Guid, int> _skippedCounts = new();
    private int _currentPromptIndex;
    private int _actorIdx = -1;
    private bool _revealed;
    private string _todPhase = "Choosing"; // Choosing | Active (Truth or Dare only)
    private string? _todChoice;              // "truth" | "dare"
    private string _categoryFilter = "all";
    private string _difficultyFilter = "all";
    private DateTime? _roundStartedAtUtc;
    private string? _roundWinnerName;
    private int _roundNumber;
    private string _lastAction = "Ready to play!";

    public PartyGameEngine(string gameType, List<GamePromptRecord> prompts, IEnumerable<(Guid Id, string Name)> players)
    {
        GameType = gameType;
        _allPrompts = prompts.Count > 0
            ? prompts.ToList()
            : [new GamePromptRecord { PromptId = 1, GameType = gameType, PromptText = "Share a favorite memory with the room!", OptionAText = "Option A", OptionBText = "Option B" }];
        _players = players.ToList();
        foreach (var p in _players)
        {
            _scores[p.Id] = 0;
            _completedCounts[p.Id] = 0;
            _skippedCounts[p.Id] = 0;
        }

        RebuildQueues();
        NextRound();
    }

    public GamePromptRecord CurrentPrompt => _allPrompts[Math.Clamp(_currentPromptIndex, 0, _allPrompts.Count - 1)];
    public (Guid Id, string Name) CurrentActor => _players[Math.Max(0, _actorIdx) % _players.Count];

    public IReadOnlyList<string> AvailableCategories =>
        _allPrompts.Select(p => p.Category).Where(c => !string.IsNullOrWhiteSpace(c)).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(c => c).ToList();

    public void SetFilter(string? category, string? difficulty)
    {
        _categoryFilter = string.IsNullOrWhiteSpace(category) ? "all" : category.Trim().ToLowerInvariant();
        _difficultyFilter = string.IsNullOrWhiteSpace(difficulty) ? "all" : difficulty.Trim().ToLowerInvariant();
        RebuildQueues();
        _lastAction = $"Filter updated ({_categoryFilter} / {_difficultyFilter}).";
    }

    public bool SelectActor(Guid participantId)
    {
        int idx = _players.FindIndex(p => p.Id == participantId);
        if (idx < 0) return false;
        _actorIdx = idx;
        if (GameType == "truthordare")
        {
            _todPhase = "Choosing";
            _todChoice = null;
        }
        _lastAction = $"{CurrentActor.Name} was selected! {(GameType == "truthordare" ? "Choose Truth or Dare!" : "Your turn!")}";
        return true;
    }

    public (bool Ok, string? Error) ChooseTruthOrDare(Guid actorId, string choice)
    {
        if (GameType != "truthordare") return (false, "Not in Truth or Dare.");
        var cat = (choice ?? string.Empty).Trim().ToLowerInvariant();
        if (cat is not "truth" and not "dare") return (false, "Choose 'truth' or 'dare'.");

        var queue = cat == "truth" ? _truthQueue : _dareQueue;
        if (queue.Count == 0)
        {
            RefillQueue(queue, GetFilteredIndices(cat));
        }
        if (queue.Count == 0)
        {
            // Fallback to unfiltered truth/dare if difficulty filter matched zero items
            RefillQueue(queue, _allPrompts.Select((p, i) => (p, i)).Where(x => x.p.Category == cat).Select(x => x.i));
        }
        if (queue.Count == 0) return (false, $"No {cat} prompts available.");

        _currentPromptIndex = queue.Dequeue();
        _usedPromptIds.Add(CurrentPrompt.PromptId);
        _todPhase = "Active";
        _todChoice = cat;
        _revealed = true;
        _lastAction = $"{CurrentActor.Name} chose {cat.ToUpperInvariant()}! Complete it or Skip.";
        return (true, null);
    }

    public (bool Ok, int PointsAwarded, Guid? ScorerId, string? Error) CompleteTruthOrDare(Guid requesterId, bool completed)
    {
        if (GameType != "truthordare") return (false, 0, null, "Not in Truth or Dare.");
        var actor = CurrentActor;
        int pts = 0;
        if (completed)
        {
            pts = _todChoice == "dare" ? 35 : 25;
            _scores[actor.Id] += pts;
            _completedCounts[actor.Id]++;
            _lastAction = $"{actor.Name} completed their {_todChoice?.ToUpperInvariant()}! (+{pts} pts)";
        }
        else
        {
            _skippedCounts[actor.Id]++;
            _lastAction = $"{actor.Name} skipped this round.";
        }

        _actorIdx = (_actorIdx + 1) % _players.Count;
        _todPhase = "Choosing";
        _todChoice = null;
        _revealed = false;
        _roundNumber++;
        return (true, pts, completed ? actor.Id : null, null);
    }

    public void NextRound(string? truthOrDareChoice = null)
    {
        _answers.Clear();
        _revealed = false;
        _roundWinnerName = null;
        _roundStartedAtUtc = DateTime.UtcNow;
        _roundNumber++;
        _actorIdx = (_actorIdx + 1) % _players.Count;

        if (GameType == "truthordare")
        {
            if (!string.IsNullOrWhiteSpace(truthOrDareChoice))
            {
                ChooseTruthOrDare(CurrentActor.Id, truthOrDareChoice);
                return;
            }
            _todPhase = "Choosing";
            _todChoice = null;
            _lastAction = $"{CurrentActor.Name}'s turn — choose Truth or Dare!";
            return;
        }

        if (_deckQueue.Count == 0)
        {
            _usedPromptIds.Clear();
            RefillQueue(_deckQueue, GetFilteredIndices());
            if (_deckQueue.Count == 0)
                RefillQueue(_deckQueue, Enumerable.Range(0, _allPrompts.Count));
        }

        _currentPromptIndex = _deckQueue.Dequeue();
        _usedPromptIds.Add(CurrentPrompt.PromptId);

        _lastAction = GameType switch
        {
            "pictionary" => $"{CurrentActor.Name} is drawing! Type your guess!",
            "charades" => $"{CurrentActor.Name} is acting! First to guess wins!",
            "song" => "Guess the song from the clue!",
            _ => $"Round {_roundNumber}! Lock in your answer!"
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

        if ((GameType == "trivia" || GameType == "song") &&
            int.TryParse(value, out var chosenIdx) &&
            CurrentPrompt.CorrectAnswerIndex == chosenIdx)
        {
            int elapsed = _roundStartedAtUtc.HasValue ? (int)(DateTime.UtcNow - _roundStartedAtUtc.Value).TotalSeconds : 10;
            int bonus = Math.Clamp(150 - elapsed * 5, 50, 150);
            _scores[playerId] += bonus;
            _lastAction = $"{playerName} locked in an answer!";
            if (_answers.Count >= _players.Count) _revealed = true;
            return (true, bonus, true, null);
        }

        if (_answers.Count >= _players.Count)
        {
            _revealed = true;
            _lastAction = GameType is "couplequiz" or "friendship"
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
            RoundNumber = _roundNumber,
            RemainingUniquePrompts = GameType == "truthordare" ? _truthQueue.Count + _dareQueue.Count : _deckQueue.Count,
            Category = CurrentPrompt.Category,
            Difficulty = CurrentPrompt.Difficulty,
            CategoryFilter = _categoryFilter,
            DifficultyFilter = _difficultyFilter,
            AvailableCategories,
            TodPhase = _todPhase,
            TodChoice = _todChoice,
            Players = _players.Select(p => new
            {
                ParticipantId = p.Id,
                DisplayName = p.Name,
                Score = _scores[p.Id],
                Completed = _completedCounts[p.Id],
                Skipped = _skippedCounts[p.Id]
            }).ToList(),
            PromptText = GameType == "truthordare" && _todPhase == "Choosing"
                ? $"{CurrentActor.Name}, pick Truth or Dare!"
                : displayPrompt,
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
            CompatibilityPercent = ((GameType == "couplequiz" || GameType == "friendship") && _revealed) ? ComputeCompatibilityPercent() : (int?)null,
            RoundWinnerName = _roundWinnerName,
            Scores = _players.ToDictionary(p => p.Name, p => _scores[p.Id]),
            LastAction = _lastAction
        };
    }

    private IEnumerable<int> GetFilteredIndices(string? forcedCategory = null)
    {
        return _allPrompts
            .Select((p, i) => (p, i))
            .Where(x =>
            {
                bool catOk = forcedCategory is not null
                    ? string.Equals(x.p.Category, forcedCategory, StringComparison.OrdinalIgnoreCase)
                    : (_categoryFilter == "all" || string.Equals(x.p.Category, _categoryFilter, StringComparison.OrdinalIgnoreCase));
                bool diffOk = _difficultyFilter == "all" || string.Equals(x.p.Difficulty, _difficultyFilter, StringComparison.OrdinalIgnoreCase);
                return catOk && diffOk;
            })
            .Select(x => x.i);
    }

    private void RebuildQueues()
    {
        RefillQueue(_deckQueue, GetFilteredIndices());
        if (GameType == "truthordare")
        {
            RefillQueue(_truthQueue, GetFilteredIndices("truth"));
            RefillQueue(_dareQueue, GetFilteredIndices("dare"));
        }
    }

    private static void RefillQueue(Queue<int> queue, IEnumerable<int> indices)
    {
        queue.Clear();
        var list = indices.ToList();
        for (int i = list.Count - 1; i > 0; i--)
        {
            int j = RandomNumberGenerator.GetInt32(i + 1);
            (list[i], list[j]) = (list[j], list[i]);
        }
        foreach (var i in list) queue.Enqueue(i);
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
