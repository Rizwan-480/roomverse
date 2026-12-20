using Roomverse.Core.Security;
using Roomverse.Core.Validation;
using Roomverse.Core.Domain;
using Roomverse.Games;
using Xunit;

namespace Roomverse.Tests;

public class UnoGameTests
{
    [Fact]
    public void DealNewRound_DealsSevenCardsEachAndConserves108Cards()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new UnoGameEngine([p1, p2]);

        var v1 = engine.GetViewForPlayer(p1.Item1);
        var v2 = engine.GetViewForPlayer(p2.Item1);

        Assert.Equal(7, v1.YourHand.Count);
        Assert.Equal(7, v2.YourHand.Count);
        // Opening card may be Draw2 (which adds 2 cards to p1), so conserve total across hands + discard + deck.
        Assert.Equal(108, v1.YourHand.Count + v2.YourHand.Count + v1.DiscardCount + v1.DeckCount);
    }

    [Fact]
    public void OutOfTurnPlay_IsRejectedByServer()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new UnoGameEngine([p1, p2]);

        var v1 = engine.GetViewForPlayer(p1.Item1);
        var notTurnId = v1.CurrentTurnParticipantId == p1.Item1 ? p2.Item1 : p1.Item1;
        var hand = engine.GetViewForPlayer(notTurnId).YourHand;
        var res = engine.PlayCard(notTurnId, hand[0].Id, "red");

        Assert.False(res.Ok);
        Assert.Contains("turn", res.Error, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void DrawCard_AddsOneCardAndEnforcesPlayOrPass()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new UnoGameEngine([p1, p2]);

        var turnId = engine.GetViewForPlayer(p1.Item1).CurrentTurnParticipantId;
        var before = engine.GetViewForPlayer(turnId).YourHand.Count;

        var res = engine.DrawCard(turnId);
        Assert.True(res.Ok);

        var afterView = engine.GetViewForPlayer(turnId);
        Assert.Equal(before + 1, afterView.YourHand.Count);

        if (afterView.HasDrawnThisTurn)
        {
            Assert.True(engine.PassTurn(turnId).Ok);
            Assert.NotEqual(turnId, engine.GetViewForPlayer(turnId).CurrentTurnParticipantId);
        }
        else
        {
            Assert.NotEqual(turnId, afterView.CurrentTurnParticipantId);
        }
    }

    [Fact]
    public void CatchUno_FailsWhenPlayerHasMoreThanOneCard()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new UnoGameEngine([p1, p2]);

        var res = engine.CatchUno(p1.Item1, p2.Item1);
        Assert.False(res.Ok);
    }
}

public class MemoryAndNewGamesTests
{
    [Fact]
    public void MemoryMatch_GenerationGuardPreventsStaleTimerCorruption()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var mem = new MemoryMatchEngine([p1, p2], pairs: 4);
        int oldGen = mem.CurrentGeneration;

        mem.Reset();
        Assert.True(mem.CurrentGeneration > oldGen);
        Assert.False(mem.ResolveMismatch(oldGen));
    }

    [Fact]
    public void PartyGameEngine_DoesNotRepeatPromptsUntilDeckExhausted()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var prompts = Enumerable.Range(1, 5)
            .Select(i => new GamePromptRecord { PromptId = i, GameType = "trivia", PromptText = $"Q{i}", Choices = ["A", "B"], CorrectAnswerIndex = 0 })
            .ToList();

        var engine = new PartyGameEngine("trivia", prompts, [p1]);
        var seen = new HashSet<int> { engine.CurrentPrompt.PromptId };
        for (int i = 0; i < 4; i++)
        {
            engine.NextRound();
            Assert.True(seen.Add(engine.CurrentPrompt.PromptId), "Duplicate prompt appeared before deck exhausted!");
        }
        Assert.Equal(5, seen.Count);
    }

    [Fact]
    public void ReactionChallenge_HandlesFalseStartAndValidWinner()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var rx = new ReactionChallengeEngine([p1, p2]);

        var (_, gen) = rx.BeginCountdown();
        var early = rx.Tap(p1.Item1);
        Assert.True(early.Ok);
        Assert.False(early.ScoredWin);

        Assert.True(rx.TriggerGo(gen));
        var valid = rx.Tap(p2.Item1);
        Assert.True(valid.Ok);
        Assert.True(valid.ScoredWin);
        Assert.Equal(p2.Item1, valid.WinnerId);
    }

    [Fact]
    public void CollaborativeStory_RotatesTurnsCleanly()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var st = new CollaborativeStoryEngine([p1, p2]);

        Assert.False(st.AddLine(p2.Item1, "Wrong turn!").Ok);
        Assert.True(st.AddLine(p1.Item1, "A golden envelope slid under the door.").Ok);
        Assert.Equal(p2.Item1, st.GetState().CurrentTurnId);
    }

    [Fact]
    public void TruthOrDare_SupportsPlayerSelectionChooseCompleteAndSkip()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var prompts = new List<GamePromptRecord>
        {
            new() { PromptId = 1, GameType = "truthordare", Category = "truth", Difficulty = "easy", PromptText = "Truth 1" },
            new() { PromptId = 2, GameType = "truthordare", Category = "dare", Difficulty = "medium", PromptText = "Dare 1" }
        };

        var tod = new PartyGameEngine("truthordare", prompts, [p1, p2]);
        Assert.True(tod.SelectActor(p2.Item1));
        Assert.Equal(p2.Item1, tod.CurrentActor.Id);

        Assert.True(tod.ChooseTruthOrDare(p2.Item1, "dare").Ok);
        Assert.Equal("Dare 1", tod.CurrentPrompt.PromptText);

        var complete = tod.CompleteTruthOrDare(p2.Item1, true);
        Assert.True(complete.Ok);
        Assert.Equal(35, complete.PointsAwarded);
        Assert.Equal(p2.Item1, complete.ScorerId);
        // Turn advances to next player
        Assert.Equal(p1.Item1, tod.CurrentActor.Id);

        Assert.True(tod.ChooseTruthOrDare(p1.Item1, "truth").Ok);
        var skip = tod.CompleteTruthOrDare(p1.Item1, false);
        Assert.True(skip.Ok);
        Assert.Equal(0, skip.PointsAwarded);
        Assert.Equal(p2.Item1, tod.CurrentActor.Id);
    }
}

public class TicTacToeTests
{
    [Fact]
    public void WinDetection_TopRowWins()
    {
        var x = Guid.NewGuid();
        var o = Guid.NewGuid();
        var g = new TicTacToeEngine(x, "Host", o, "Guest");

        Assert.True(g.MakeMove(x, 0).Ok);
        Assert.True(g.MakeMove(o, 3).Ok);
        Assert.True(g.MakeMove(x, 1).Ok);
        Assert.True(g.MakeMove(o, 4).Ok);
        Assert.True(g.MakeMove(x, 2).Ok);

        Assert.Equal("X", g.State.WinnerSymbol);
        Assert.Equal(x, g.State.WinnerId);
        Assert.Equal(new[] { 0, 1, 2 }, g.State.WinningLine);
    }

    [Fact]
    public void OccupiedCell_IsRejected()
    {
        var x = Guid.NewGuid();
        var o = Guid.NewGuid();
        var g = new TicTacToeEngine(x, "Host", o, "Guest");

        Assert.True(g.MakeMove(x, 4).Ok);
        Assert.False(g.MakeMove(o, 4).Ok);
    }
}

public class PartyAndSecurityTests
{
    [Fact]
    public void Pictionary_HidesSecretWordFromGuessersAndScoresExactMatch()
    {
        var drawer = (Guid.NewGuid(), "Maya");
        var guesser = (Guid.NewGuid(), "Sam");
        var prompts = new List<GamePromptRecord>
        {
            new() { PromptId = 1, GameType = "pictionary", PromptText = "lighthouse" }
        };

        var engine = new PartyGameEngine("pictionary", prompts, [drawer, guesser]);
        var actorId = engine.CurrentActor.Id;
        var otherId = actorId == drawer.Item1 ? guesser.Item1 : drawer.Item1;

        var actorViewJson = System.Text.Json.JsonSerializer.Serialize(engine.GetViewForPlayer(actorId));
        var guesserViewJson = System.Text.Json.JsonSerializer.Serialize(engine.GetViewForPlayer(otherId));

        Assert.Contains("lighthouse", actorViewJson);
        Assert.DoesNotContain("lighthouse", guesserViewJson);

        var res = engine.SubmitResponse(otherId, "  LIGHT-HOUSE! ");
        Assert.True(res.Ok);
        Assert.True(res.CorrectGuess);
        Assert.Equal(100, res.PointsAwarded);
    }

    [Fact]
    public void PasswordHashing_VerifiesCorrectAndRejectsWrong()
    {
        var (hash, salt) = SecurityHelpers.HashPassword("cozy-night-2026");
        Assert.True(SecurityHelpers.VerifyPassword("cozy-night-2026", hash, salt));
        Assert.False(SecurityHelpers.VerifyPassword("wrong-password", hash, salt));
    }

    [Fact]
    public void RoomCode_MatchesExpectedSecureFormat()
    {
        var code = SecurityHelpers.GenerateRoomCode();
        Assert.Matches(@"^RV-[A-Z2-9]{4}-[A-Z2-9]{4}$", code);
    }

    [Fact]
    public void TurnCredentials_AreGeneratedWithExpiry()
    {
        var (user, cred) = SecurityHelpers.CreateTurnCredentials("super-secret", 600);
        Assert.EndsWith(":roomverse", user);
        Assert.False(string.IsNullOrWhiteSpace(cred));
    }

    [Fact]
    public void InputValidator_BlocksUnsafeUrlsAndInvalidNames()
    {
        Assert.False(InputValidator.IsSafeHttpUrl("javascript:alert(1)"));
        Assert.True(InputValidator.IsSafeHttpUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"));
        Assert.False(InputValidator.ValidateRoomName("a").IsValid);
        Assert.True(InputValidator.ValidateRoomName("Midnight Cinema Club").IsValid);
        Assert.Equal("popcorn", InputValidator.NormalizeGuess("  Pop-Corn! "));
    }
}
