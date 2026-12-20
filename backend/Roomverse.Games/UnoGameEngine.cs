using System.Security.Cryptography;

namespace Roomverse.Games;

public sealed record UnoCard(
    string Id,
    string Color,   // "red" | "yellow" | "green" | "blue" | "wild"
    string Value    // "0"-"9" | "skip" | "reverse" | "draw2" | "wild" | "wild4"
)
{
    public int Points => Value switch
    {
        "skip" or "reverse" or "draw2" => 20,
        "wild" or "wild4" => 50,
        _ => int.TryParse(Value, out var n) ? n : 0
    };
}

public sealed class UnoPlayerView
{
    public Guid ParticipantId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public int CardCount { get; set; }
    public bool SaidUno { get; set; }
    public int Score { get; set; }
}

public sealed class UnoPublicState
{
    public string GameType => "uno";
    public string Phase { get; set; } = "Playing"; // Playing | RoundOver
    public UnoCard TopCard { get; set; } = new("", "red", "0");
    public string ActiveColor { get; set; } = "red";
    public Guid CurrentTurnParticipantId { get; set; }
    public int Direction { get; set; } = 1; // 1 = clockwise, -1 = counter-clockwise
    public int DeckCount { get; set; }
    public int DiscardCount { get; set; }
    public int PendingDrawCount { get; set; }
    public bool HasDrawnThisTurn { get; set; }
    public string? DrawnCardId { get; set; }
    public bool CanChallengeWild4 { get; set; }
    public Guid? Wild4AttackerId { get; set; }
    public Guid? Wild4VictimId { get; set; }
    public string? LastAction { get; set; }
    public Guid? WinnerParticipantId { get; set; }
    public string? WinnerName { get; set; }
    public int WinningPoints { get; set; }
    public List<UnoPlayerView> Players { get; set; } = new();
    /// <summary>
    /// Private hand populated strictly for the single recipient player.
    /// </summary>
    public List<UnoCard> YourHand { get; set; } = new();
}

/// <summary>
/// Server-authoritative official UNO card game engine:
/// - Standard 108-card deck (1×0, 2×1-9, 2×Skip, 2×Reverse, 2×Draw2 per color; 4×Wild, 4×Wild+4)
/// - CSPRNG Fisher-Yates shuffle & automatic discard reshuffle
/// - Official starting-card rules (never starts on Wild Draw Four)
/// - 2-player Reverse-as-Skip rule
/// - Official draw-one rule: drawn card may be played immediately or player may Pass
/// - Wild Draw Four challenge legality (checks if attacker held matching color before playing)
/// - UNO call & Catch penalty (+2 cards)
/// - Official point scoring (0-9 face, Action = 20, Wild/Wild+4 = 50)
/// </summary>
public sealed class UnoGameEngine
{
    private static readonly string[] Colors = ["red", "yellow", "green", "blue"];
    private readonly List<UnoCard> _drawPile = new();
    private readonly List<UnoCard> _discardPile = new();
    private readonly List<PlayerSlot> _players = new();
    private int _currentIndex;
    private int _direction = 1;
    private string _activeColor = "red";
    private int _pendingDrawCount;
    private bool _phaseRoundOver;
    private Guid? _winnerId;
    private string? _winnerName;
    private int _winningPoints;
    private string _lastAction = "UNO game started!";

    // Draw-one then play-or-pass state
    private bool _hasDrawnThisTurn;
    private string? _drawnCardId;

    // Wild Draw Four challenge tracking
    private bool _canChallengeWild4;
    private Guid? _wild4AttackerId;
    private Guid? _wild4VictimId;
    private bool _wild4WasIllegal;

    private sealed class PlayerSlot
    {
        public Guid Id { get; init; }
        public string Name { get; init; } = string.Empty;
        public List<UnoCard> Hand { get; } = new();
        public bool SaidUno { get; set; }
        public int Score { get; set; }
    }

    public UnoGameEngine(IEnumerable<(Guid Id, string Name)> participants)
    {
        var list = participants.ToList();
        if (list.Count < 2)
            throw new InvalidOperationException("UNO requires at least 2 players.");

        foreach (var (id, name) in list)
            _players.Add(new PlayerSlot { Id = id, Name = name });

        DealNewRound();
    }

    public void DealNewRound(bool resetScores = false)
    {
        _drawPile.Clear();
        _discardPile.Clear();
        _pendingDrawCount = 0;
        _direction = 1;
        _currentIndex = 0;
        _phaseRoundOver = false;
        _winnerId = null;
        _winnerName = null;
        _winningPoints = 0;
        _hasDrawnThisTurn = false;
        _drawnCardId = null;
        ClearWild4State();

        foreach (var p in _players)
        {
            p.Hand.Clear();
            p.SaidUno = false;
            if (resetScores) p.Score = 0;
        }

        int seq = 1;
        foreach (var color in Colors)
        {
            _drawPile.Add(new UnoCard($"c{seq++}", color, "0"));
            for (int n = 1; n <= 9; n++)
            {
                _drawPile.Add(new UnoCard($"c{seq++}", color, n.ToString()));
                _drawPile.Add(new UnoCard($"c{seq++}", color, n.ToString()));
            }
            for (int k = 0; k < 2; k++)
            {
                _drawPile.Add(new UnoCard($"c{seq++}", color, "skip"));
                _drawPile.Add(new UnoCard($"c{seq++}", color, "reverse"));
                _drawPile.Add(new UnoCard($"c{seq++}", color, "draw2"));
            }
        }
        for (int w = 0; w < 4; w++)
        {
            _drawPile.Add(new UnoCard($"c{seq++}", "wild", "wild"));
            _drawPile.Add(new UnoCard($"c{seq++}", "wild", "wild4"));
        }

        Shuffle(_drawPile);

        // Deal 7 cards to each player round-robin.
        for (int r = 0; r < 7; r++)
        {
            foreach (var p in _players)
                p.Hand.Add(DrawOneInternal());
        }

        // Flip starting card (official rule: never start on Wild Draw Four).
        UnoCard starter = DrawOneInternal();
        int guard = 0;
        while (starter.Value == "wild4" && guard++ < 108)
        {
            _drawPile.Insert(0, starter);
            Shuffle(_drawPile);
            starter = DrawOneInternal();
        }
        _discardPile.Add(starter);

        if (starter.Color == "wild")
        {
            _activeColor = Colors[RandomNumberGenerator.GetInt32(Colors.Length)];
            _lastAction = $"New UNO round! Opening Wild set to {_activeColor.ToUpperInvariant()}. {_players[_currentIndex].Name} goes first.";
        }
        else
        {
            _activeColor = starter.Color;
            switch (starter.Value)
            {
                case "skip":
                    var skipped = _players[_currentIndex].Name;
                    AdvanceTurn(1);
                    _lastAction = $"Opening Skip! {skipped} skipped — {_players[_currentIndex].Name} starts.";
                    break;
                case "reverse":
                    _direction = -1;
                    if (_players.Count > 2) AdvanceTurn(1);
                    _lastAction = $"Opening Reverse! Turn direction flipped — {_players[_currentIndex].Name} starts.";
                    break;
                case "draw2":
                    var first = _players[_currentIndex];
                    first.Hand.Add(DrawOneInternal());
                    first.Hand.Add(DrawOneInternal());
                    AdvanceTurn(1);
                    _lastAction = $"Opening +2! {first.Name} draws 2 — {_players[_currentIndex].Name} starts.";
                    break;
                default:
                    _lastAction = $"New UNO round dealt! {_players[_currentIndex].Name} starts.";
                    break;
            }
        }
    }

    public UnoCard TopCard => _discardPile[^1];

    public (bool Ok, string? Error) PlayCard(Guid playerId, string cardId, string? chosenColor = null)
    {
        if (_phaseRoundOver) return (false, "Round is over. Start a rematch!");
        if (_canChallengeWild4) return (false, "Resolve the Wild +4 challenge or accept and draw first.");

        var player = _players[_currentIndex];
        if (player.Id != playerId) return (false, "It's not your turn.");

        var card = player.Hand.FirstOrDefault(c => c.Id == cardId);
        if (card is null) return (false, "You don't hold that card.");

        // If player already drew a card this turn, only the drawn card may be played.
        if (_hasDrawnThisTurn && card.Id != _drawnCardId)
            return (false, "After drawing, you can only play the card you just drew or click Pass.");

        if (!IsCardPlayable(card))
            return (false, "That card does not match the active color or value.");

        // Check legality of Wild Draw Four BEFORE removing from hand (for challenge rule).
        bool hadMatchingColorBeforeWild4 = card.Value == "wild4" &&
            player.Hand.Any(c => c.Id != card.Id && c.Color == _activeColor);

        if (card.Color == "wild")
        {
            var normColor = NormalizeColor(chosenColor);
            if (normColor is null)
                return (false, "Choose a valid color (red, yellow, green, or blue).");
            _activeColor = normColor;
        }
        else
        {
            _activeColor = card.Color;
        }

        player.Hand.Remove(card);
        _discardPile.Add(card);
        _hasDrawnThisTurn = false;
        _drawnCardId = null;

        if (player.Hand.Count != 1)
            player.SaidUno = false;

        // Check win condition.
        if (player.Hand.Count == 0)
        {
            _phaseRoundOver = true;
            _winnerId = player.Id;
            _winnerName = player.Name;
            _winningPoints = _players.Where(p => p.Id != player.Id).Sum(p => p.Hand.Sum(c => c.Points));
            player.Score += _winningPoints;
            _lastAction = $"{player.Name} played their last card and WON UNO (+{_winningPoints} pts)!";
            return (true, null);
        }

        switch (card.Value)
        {
            case "skip":
                AdvanceTurn(1);
                var skipped = _players[_currentIndex].Name;
                AdvanceTurn(1);
                _lastAction = $"{player.Name} skipped {skipped}!";
                break;

            case "reverse":
                _direction *= -1;
                if (_players.Count == 2)
                {
                    AdvanceTurn(1);
                    var other = _players[_currentIndex].Name;
                    AdvanceTurn(1);
                    _lastAction = $"{player.Name} reversed (skips {other} in 2-player UNO)!";
                }
                else
                {
                    AdvanceTurn(1);
                    _lastAction = $"{player.Name} reversed turn order!";
                }
                break;

            case "draw2":
                AdvanceTurn(1);
                var victim2 = _players[_currentIndex];
                victim2.Hand.Add(DrawOneInternal());
                victim2.Hand.Add(DrawOneInternal());
                victim2.SaidUno = false;
                AdvanceTurn(1);
                _lastAction = $"{player.Name} played +2 on {victim2.Name} (draws 2 & skipped)!";
                break;

            case "wild4":
                AdvanceTurn(1);
                var victim4 = _players[_currentIndex];
                _canChallengeWild4 = true;
                _wild4AttackerId = player.Id;
                _wild4VictimId = victim4.Id;
                _wild4WasIllegal = hadMatchingColorBeforeWild4;
                _pendingDrawCount = 4;
                _lastAction = $"{player.Name} played Wild +4 → {_activeColor.ToUpperInvariant()}! {victim4.Name} can Draw 4 or Challenge!";
                break;

            default:
                AdvanceTurn(1);
                _lastAction = card.Color == "wild"
                    ? $"{player.Name} played Wild and switched color to {_activeColor.ToUpperInvariant()}!"
                    : $"{player.Name} played {card.Color.ToUpperInvariant()} {card.Value}.";
                break;
        }

        return (true, null);
    }

    public (bool Ok, string? Error) DrawCard(Guid playerId)
    {
        if (_phaseRoundOver) return (false, "Round is over.");

        var player = _players[_currentIndex];
        if (player.Id != playerId) return (false, "It's not your turn.");

        // Accept Wild +4 penalty without challenging.
        if (_canChallengeWild4 && _wild4VictimId == playerId)
        {
            for (int i = 0; i < 4; i++) player.Hand.Add(DrawOneInternal());
            player.SaidUno = false;
            ClearWild4State();
            AdvanceTurn(1);
            _lastAction = $"{player.Name} accepted the Wild +4 and drew 4 cards.";
            return (true, null);
        }

        if (_hasDrawnThisTurn)
            return (false, "You already drew a card this turn. Play it or click Pass.");

        var drawn = DrawOneInternal();
        player.Hand.Add(drawn);
        player.SaidUno = false;

        if (IsCardPlayable(drawn))
        {
            _hasDrawnThisTurn = true;
            _drawnCardId = drawn.Id;
            _lastAction = $"{player.Name} drew a card (playable — they may play it or Pass).";
        }
        else
        {
            _hasDrawnThisTurn = false;
            _drawnCardId = null;
            AdvanceTurn(1);
            _lastAction = $"{player.Name} drew a card and passed.";
        }
        return (true, null);
    }

    public (bool Ok, string? Error) PassTurn(Guid playerId)
    {
        if (_phaseRoundOver) return (false, "Round is over.");
        var player = _players[_currentIndex];
        if (player.Id != playerId) return (false, "It's not your turn.");
        if (!_hasDrawnThisTurn) return (false, "Draw a card before passing your turn.");

        _hasDrawnThisTurn = false;
        _drawnCardId = null;
        AdvanceTurn(1);
        _lastAction = $"{player.Name} kept their drawn card and passed.";
        return (true, null);
    }

    public (bool Ok, string? Error) ChallengeWild4(Guid challengerId)
    {
        if (!_canChallengeWild4 || _wild4VictimId != challengerId || _wild4AttackerId is null)
            return (false, "There is no Wild +4 to challenge right now.");

        var victim = _players.First(p => p.Id == challengerId);
        var attacker = _players.First(p => p.Id == _wild4AttackerId.Value);

        if (_wild4WasIllegal)
        {
            for (int i = 0; i < 4; i++) attacker.Hand.Add(DrawOneInternal());
            attacker.SaidUno = false;
            _lastAction = $"CHALLENGE WON! {attacker.Name} had a matching color and draws 4 cards!";
            ClearWild4State();
        }
        else
        {
            for (int i = 0; i < 6; i++) victim.Hand.Add(DrawOneInternal());
            victim.SaidUno = false;
            _lastAction = $"CHALLENGE FAILED! Wild +4 was legal — {victim.Name} draws 6 cards & loses turn!";
            ClearWild4State();
            AdvanceTurn(1);
        }

        return (true, null);
    }

    public (bool Ok, string? Error) DeclareUno(Guid playerId)
    {
        var player = _players.FirstOrDefault(p => p.Id == playerId);
        if (player is null) return (false, "Player not in game.");
        if (player.Hand.Count > 2) return (false, "You can only call UNO when down to 1 or 2 cards.");

        player.SaidUno = true;
        _lastAction = $"{player.Name} called UNO!";
        return (true, null);
    }

    public (bool Ok, string? Error) CatchUno(Guid catcherId, Guid targetId)
    {
        var target = _players.FirstOrDefault(p => p.Id == targetId);
        if (target is null) return (false, "Target not found.");
        if (target.Hand.Count != 1 || target.SaidUno)
            return (false, $"{target.Name} is safe!");

        target.Hand.Add(DrawOneInternal());
        target.Hand.Add(DrawOneInternal());
        var catcher = _players.FirstOrDefault(p => p.Id == catcherId);
        _lastAction = $"{catcher?.Name ?? "Someone"} caught {target.Name} forgetting UNO (+2 penalty cards)!";
        return (true, null);
    }

    public UnoPublicState GetViewForPlayer(Guid viewerParticipantId)
    {
        var self = _players.FirstOrDefault(p => p.Id == viewerParticipantId);
        return new UnoPublicState
        {
            Phase = _phaseRoundOver ? "RoundOver" : "Playing",
            TopCard = TopCard,
            ActiveColor = _activeColor,
            CurrentTurnParticipantId = _players[_currentIndex].Id,
            Direction = _direction,
            DeckCount = _drawPile.Count,
            DiscardCount = _discardPile.Count,
            PendingDrawCount = _pendingDrawCount,
            HasDrawnThisTurn = _hasDrawnThisTurn,
            DrawnCardId = _players[_currentIndex].Id == viewerParticipantId ? _drawnCardId : null,
            CanChallengeWild4 = _canChallengeWild4,
            Wild4AttackerId = _wild4AttackerId,
            Wild4VictimId = _wild4VictimId,
            LastAction = _lastAction,
            WinnerParticipantId = _winnerId,
            WinnerName = _winnerName,
            WinningPoints = _winningPoints,
            Players = _players.Select(p => new UnoPlayerView
            {
                ParticipantId = p.Id,
                DisplayName = p.Name,
                CardCount = p.Hand.Count,
                SaidUno = p.SaidUno,
                Score = p.Score
            }).ToList(),
            YourHand = self is not null ? self.Hand.ToList() : new List<UnoCard>()
        };
    }

    public IReadOnlyList<Guid> GetAllPlayerIds() => _players.Select(p => p.Id).ToList();

    private bool IsCardPlayable(UnoCard card) =>
        card.Color == "wild" ||
        card.Color == _activeColor ||
        card.Value == TopCard.Value;

    private static string? NormalizeColor(string? input)
    {
        var c = (input ?? string.Empty).Trim().ToLowerInvariant();
        return c switch
        {
            "red" or "crimson" => "red",
            "yellow" or "amber" => "yellow",
            "green" or "emerald" => "green",
            "blue" or "cobalt" => "blue",
            _ => null
        };
    }

    private void ClearWild4State()
    {
        _canChallengeWild4 = false;
        _wild4AttackerId = null;
        _wild4VictimId = null;
        _wild4WasIllegal = false;
        _pendingDrawCount = 0;
    }

    private void AdvanceTurn(int steps)
    {
        int n = _players.Count;
        _currentIndex = ((_currentIndex + _direction * steps) % n + n) % n;
    }

    private UnoCard DrawOneInternal()
    {
        if (_drawPile.Count == 0)
        {
            if (_discardPile.Count <= 1)
                throw new InvalidOperationException("No cards left to draw.");
            var top = _discardPile[^1];
            _discardPile.RemoveAt(_discardPile.Count - 1);
            _drawPile.AddRange(_discardPile);
            _discardPile.Clear();
            _discardPile.Add(top);
            Shuffle(_drawPile);
        }
        var last = _drawPile[^1];
        _drawPile.RemoveAt(_drawPile.Count - 1);
        return last;
    }

    private static void Shuffle<T>(IList<T> list)
    {
        for (int i = list.Count - 1; i > 0; i--)
        {
            int j = RandomNumberGenerator.GetInt32(i + 1);
            (list[i], list[j]) = (list[j], list[i]);
        }
    }
}
