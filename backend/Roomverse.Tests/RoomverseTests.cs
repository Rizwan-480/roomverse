using Roomverse.Core.Security;
using Roomverse.Core.Validation;
using Roomverse.Core.Domain;
using Roomverse.Games;
using Xunit;

namespace Roomverse.Tests;

public class PrismaGameTests
{
    [Fact]
    public void DealNewRound_DealsSevenCardsEachAndConserves108Cards()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new PrismaGameEngine([p1, p2]);

        var v1 = engine.GetViewForPlayer(p1.Item1);
        var v2 = engine.GetViewForPlayer(p2.Item1);

        Assert.Equal(7, v1.YourHand.Count);
        Assert.Equal(7, v2.YourHand.Count);
        // 7 + 7 + 1 top card + deckCount == 108
        Assert.Equal(108, v1.YourHand.Count + v2.YourHand.Count + 1 + v1.DeckCount);
    }

    [Fact]
    public void OutOfTurnPlay_IsRejectedByServer()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new PrismaGameEngine([p1, p2]);

        var v2 = engine.GetViewForPlayer(p2.Item1);
        var res = engine.PlayCard(p2.Item1, v2.YourHand[0].Id, "crimson");

        Assert.False(res.Ok);
        Assert.Contains("turn", res.Error, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void DrawCard_AddsOneCardAndPassesTurn()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new PrismaGameEngine([p1, p2]);

        var res = engine.DrawCard(p1.Item1);
        Assert.True(res.Ok);

        var v1 = engine.GetViewForPlayer(p1.Item1);
        Assert.Equal(8, v1.YourHand.Count);
        Assert.Equal(p2.Item1, v1.CurrentTurnParticipantId);
    }

    [Fact]
    public void CatchUno_FailsWhenPlayerHasMoreThanOneCard()
    {
        var p1 = (Guid.NewGuid(), "Aria");
        var p2 = (Guid.NewGuid(), "Leo");
        var engine = new PrismaGameEngine([p1, p2]);

        var res = engine.CatchUno(p1.Item1, p2.Item1);
        Assert.False(res.Ok);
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
