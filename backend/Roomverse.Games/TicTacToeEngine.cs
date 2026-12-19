namespace Roomverse.Games;

public sealed class TicTacToeState
{
    public string GameType => "tictactoe";
    public string?[] Board { get; set; } = new string?[9];
    public Guid PlayerXId { get; set; }
    public string PlayerXName { get; set; } = string.Empty;
    public Guid PlayerOId { get; set; }
    public string PlayerOName { get; set; } = string.Empty;
    public Guid CurrentTurnId { get; set; }
    public string? WinnerSymbol { get; set; }
    public Guid? WinnerId { get; set; }
    public string? WinnerName { get; set; }
    public int[]? WinningLine { get; set; }
    public bool IsDraw { get; set; }
}

/// <summary>
/// Server-authoritative Tic-Tac-Toe engine with win-line detection & rematch.
/// </summary>
public sealed class TicTacToeEngine
{
    private static readonly int[][] WinLines =
    [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];

    public TicTacToeState State { get; private set; }

    public TicTacToeEngine(Guid playerXId, string playerXName, Guid playerOId, string playerOName)
    {
        State = new TicTacToeState
        {
            PlayerXId = playerXId,
            PlayerXName = playerXName,
            PlayerOId = playerOId,
            PlayerOName = playerOName,
            CurrentTurnId = playerXId
        };
    }

    public (bool Ok, string? Error) MakeMove(Guid participantId, int cellIndex)
    {
        if (State.WinnerSymbol is not null || State.IsDraw)
            return (false, "Game is already over. Start a rematch!");
        if (cellIndex is < 0 or > 8)
            return (false, "Invalid cell index.");
        if (State.CurrentTurnId != participantId)
            return (false, "It's not your turn.");
        if (State.Board[cellIndex] is not null)
            return (false, "Cell is already occupied.");

        string symbol = participantId == State.PlayerXId ? "X" : "O";
        State.Board[cellIndex] = symbol;

        foreach (var line in WinLines)
        {
            if (State.Board[line[0]] == symbol &&
                State.Board[line[1]] == symbol &&
                State.Board[line[2]] == symbol)
            {
                State.WinnerSymbol = symbol;
                State.WinnerId = participantId;
                State.WinnerName = symbol == "X" ? State.PlayerXName : State.PlayerOName;
                State.WinningLine = line;
                return (true, null);
            }
        }

        if (State.Board.All(c => c is not null))
        {
            State.IsDraw = true;
            return (true, null);
        }

        State.CurrentTurnId = participantId == State.PlayerXId ? State.PlayerOId : State.PlayerXId;
        return (true, null);
    }

    public void Reset()
    {
        // Alternate who goes first on rematch for fairness.
        State = new TicTacToeState
        {
            PlayerXId = State.PlayerOId,
            PlayerXName = State.PlayerOName,
            PlayerOId = State.PlayerXId,
            PlayerOName = State.PlayerXName,
            CurrentTurnId = State.PlayerOId
        };
    }
}
