import { useState } from 'react';
import { Crown, RotateCcw, Send, Sparkles, Trophy, Flame, ShieldAlert, X, Circle } from 'lucide-react';
import type {
  DrawStroke,
  GameKey,
  MemoryState,
  PartyState,
  PrismaCard,
  PrismaState,
  TicTacToeState,
} from '../types/roomverse';
import { IconGlyph } from './IconGlyph';
import { PrismaCardSvg } from './PrismaCardSvg';
import { WhiteboardPanel } from './WhiteboardPanel';

const GAME_CATALOG: { key: GameKey; name: string; tag: string; desc: string }[] = [
  { key: 'prisma', name: 'PRISMA Cards', tag: '2–12 players', desc: '108-card deck, +4 challenges, UNO calls and official scoring.' },
  { key: 'tictactoe', name: 'Tic-Tac-Toe', tag: '2 players', desc: 'Head-to-head grid with win highlights and instant rematch.' },
  { key: 'truthordare', name: 'Truth or Dare', tag: '2+ players', desc: 'Curated truths and dares with synchronized turn rotation.' },
  { key: 'wouldyourather', name: 'Would You Rather', tag: '2+ players', desc: 'Secret simultaneous votes and animated percentage reveals.' },
  { key: 'neverhaveiever', name: 'Never Have I Ever', tag: '2+ players', desc: 'Share stories and compare live room vote counters.' },
  { key: 'couplequiz', name: 'Couple Quiz', tag: '2+ players', desc: 'Lock in secret answers to reveal your compatibility score.' },
  { key: 'trivia', name: 'Trivia Blitz', tag: '1+ players', desc: 'Timed trivia across cinema, space, science and music.' },
  { key: 'pictionary', name: 'Pictionary', tag: '2+ players', desc: 'Secret prompt for the drawer, live canvas sync and guessing.' },
  { key: 'charades', name: 'Charades', tag: '2+ players', desc: 'Act prompts on camera while friends race to guess.' },
  { key: 'memory', name: 'Memory Match', tag: '1+ players', desc: 'Synchronized icon grid with turn rotation and pair scoring.' },
];

const WILD_COLORS: { key: 'crimson' | 'amber' | 'emerald' | 'cobalt'; label: string; hex: string }[] = [
  { key: 'crimson', label: 'Crimson', hex: '#e11d48' },
  { key: 'amber', label: 'Amber', hex: '#f59e0b' },
  { key: 'emerald', label: 'Emerald', hex: '#10b981' },
  { key: 'cobalt', label: 'Cobalt', hex: '#3b82f6' },
];

export function GameArcade({
  isHost,
  myId,
  gameState,
  strokes,
  onLaunchGame,
  onGameAction,
  onAddStroke,
  onClearBoard,
  onUndoBoard,
}: {
  isHost: boolean;
  myId: string;
  gameState: PrismaState | TicTacToeState | MemoryState | PartyState | null;
  strokes: DrawStroke[];
  onLaunchGame: (key: GameKey) => void;
  onGameAction: (action: string, payloadA?: string, payloadB?: string) => void;
  onAddStroke: (stroke: DrawStroke) => void;
  onClearBoard: () => void;
  onUndoBoard: () => void;
}) {
  const [pendingWildCard, setPendingWildCard] = useState<PrismaCard | null>(null);
  const [guessInput, setGuessInput] = useState('');

  if (!gameState) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ fontSize: '1.5rem' }}>Game Arcade</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              {isHost
                ? 'Launch any server-authoritative game to bring everyone in automatically.'
                : 'Waiting for the host to launch a game session.'}
            </p>
          </div>
          <span className="pill pill-accent"><Sparkles size={13} strokeWidth={1.75} /> 10 Live Games</span>
        </div>

        <div className="arcade-grid">
          {GAME_CATALOG.map((g) => (
            <div key={g.key} className="surface-soft animate-in" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent-glow)', border: '1px solid var(--border-strong)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
                  <IconGlyph name={g.key} size={18} />
                </div>
                <span className="pill" style={{ fontSize: '0.68rem' }}>{g.tag}</span>
              </div>
              <div className="font-ui" style={{ fontWeight: 700, fontSize: '0.98rem' }}>{g.name}</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.4, flex: 1 }}>{g.desc}</p>
              <button
                type="button"
                className={`btn btn-sm ${isHost ? 'btn-primary' : ''}`}
                disabled={!isHost}
                onClick={() => onLaunchGame(g.key)}
              >
                {isHost ? 'Launch Game' : 'Host Launches'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const renderSwitcherBar = () =>
    isHost ? (
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
        {GAME_CATALOG.map((g) => (
          <button
            key={g.key}
            type="button"
            className={`btn btn-sm ${gameState.gameType === g.key ? 'btn-primary' : ''}`}
            onClick={() => onLaunchGame(g.key)}
            style={{ whiteSpace: 'nowrap' }}
          >
            <IconGlyph name={g.key} size={13} />
            <span>{g.name}</span>
          </button>
        ))}
      </div>
    ) : null;

  if (gameState.gameType === 'prisma') {
    const isMyTurn = gameState.currentTurnParticipantId === myId;
    const isWild4Victim = gameState.canChallengeWild4 && gameState.wild4VictimId === myId;
    const myCardCount = gameState.yourHand.length;
    const isPlayable = (c: PrismaCard) =>
      isMyTurn &&
      !gameState.canChallengeWild4 &&
      (c.color === 'wild' || c.color === gameState.activeColor || c.value === gameState.topCard.value);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {renderSwitcherBar()}

        <div className="surface-soft" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="font-ui" style={{ fontWeight: 700, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <IconGlyph name="prisma" size={17} color="var(--accent)" /> PRISMA
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{gameState.lastAction}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="pill" style={{ borderColor: WILD_COLORS.find((w) => w.key === gameState.activeColor)?.hex }}>
              Color: <strong style={{ textTransform: 'uppercase', color: WILD_COLORS.find((w) => w.key === gameState.activeColor)?.hex }}>{gameState.activeColor}</strong>
            </span>
            <span className="pill">Deck: {gameState.deckCount}</span>
            {isHost && gameState.phase === 'RoundOver' && (
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onGameAction('rematch')}>
                <RotateCcw size={14} /> Rematch
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {gameState.players.map((p) => {
            const active = p.participantId === gameState.currentTurnParticipantId && gameState.phase === 'Playing';
            return (
              <div
                key={p.participantId}
                className="surface-soft"
                style={{
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  borderColor: active ? 'var(--accent)' : undefined,
                  boxShadow: active ? '0 0 0 2px var(--accent-glow)' : undefined,
                }}
              >
                <span className="font-ui" style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                  {p.displayName} {p.participantId === myId ? '(You)' : ''}
                </span>
                <span className="pill">{p.cardCount} cards</span>
                <span className="pill">{p.score} pts</span>
                {p.saidUno && <span className="pill pill-accent">PRISMA</span>}
                {p.cardCount === 1 && !p.saidUno && p.participantId !== myId && (
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => onGameAction('catchUno', p.participantId)}>
                    Catch
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="surface-card" style={{ padding: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 28, minHeight: 220 }}>
          {gameState.phase === 'RoundOver' ? (
            <div style={{ textAlign: 'center' }}>
              <Trophy size={42} color="var(--accent)" strokeWidth={1.75} />
              <h3 style={{ fontSize: '1.8rem', marginTop: 8 }}>{gameState.winnerName} Wins</h3>
              <p style={{ color: 'var(--text-secondary)' }}>+{gameState.winningPoints} points awarded from remaining hands.</p>
            </div>
          ) : (
            <>
              <div style={{ textAlign: 'center' }}>
                <PrismaCardSvg card={gameState.topCard} size="lg" />
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 6 }}>Discard Pile</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button type="button" className="btn btn-primary" disabled={!isMyTurn} onClick={() => onGameAction('draw')}>
                  {isWild4Victim ? 'Accept and Draw +4' : 'Draw Card'}
                </button>
                {isWild4Victim && (
                  <button type="button" className="btn btn-danger" onClick={() => onGameAction('challenge')}>
                    <ShieldAlert size={15} /> Challenge Wild +4
                  </button>
                )}
                <button type="button" className="btn" disabled={myCardCount > 2} onClick={() => onGameAction('uno')}>
                  <Flame size={15} /> Call PRISMA
                </button>
              </div>
            </>
          )}
        </div>

        {pendingWildCard && (
          <div className="surface-card" style={{ padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="font-ui" style={{ fontWeight: 600 }}>Pick a color:</span>
            {WILD_COLORS.map((wc) => (
              <button
                key={wc.key}
                type="button"
                className="btn btn-sm"
                style={{ background: wc.hex, color: '#fff', border: 'none' }}
                onClick={() => {
                  onGameAction('play', pendingWildCard.id, wc.key);
                  setPendingWildCard(null);
                }}
              >
                {wc.label}
              </button>
            ))}
            <button type="button" className="btn btn-sm" onClick={() => setPendingWildCard(null)}>Cancel</button>
          </div>
        )}

        <div className="surface-soft" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span className="font-ui" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
              Your Private Hand ({myCardCount} cards)
            </span>
            <span className={`pill ${isMyTurn ? 'pill-accent' : ''}`}>
              {isMyTurn ? 'Your Turn' : 'Waiting'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '12px 4px 6px' }}>
            {gameState.yourHand.map((card) => (
              <PrismaCardSvg
                key={card.id}
                card={card}
                playable={isPlayable(card)}
                onClick={
                  isPlayable(card)
                    ? () => {
                        if (card.color === 'wild') setPendingWildCard(card);
                        else onGameAction('play', card.id);
                      }
                    : undefined
                }
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (gameState.gameType === 'tictactoe') {
    const isMyTurn = gameState.currentTurnId === myId && !gameState.winnerSymbol && !gameState.isDraw;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {renderSwitcherBar()}
        <div className="surface-card" style={{ padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <h3 style={{ fontSize: '1.5rem' }}>
            {gameState.winnerName
              ? `${gameState.winnerName} (${gameState.winnerSymbol}) Wins`
              : gameState.isDraw
              ? "It's a Draw"
              : isMyTurn
              ? 'Your Turn'
              : `Waiting for ${gameState.currentTurnId === gameState.playerXId ? gameState.playerXName : gameState.playerOName}`}
          </h3>
          <div style={{ display: 'flex', gap: 12 }}>
            <span className="pill"><X size={13} color="#fb7185" /> {gameState.playerXName}</span>
            <span className="pill"><Circle size={12} color="#38bdf8" /> {gameState.playerOName}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, min(92px, 24vw))', gap: 10 }}>
            {gameState.board.map((cell, i) => {
              const winCell = gameState.winningLine?.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Cell ${i + 1} ${cell || 'empty'}`}
                  disabled={!isMyTurn || cell !== null}
                  onClick={() => onGameAction('move', String(i))}
                  style={{
                    aspectRatio: '1',
                    borderRadius: 14,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: isMyTurn && !cell ? 'pointer' : 'default',
                    background: winCell ? 'var(--accent-glow)' : 'rgba(255,255,255,0.04)',
                    border: winCell ? '2px solid var(--accent)' : '1px solid var(--border-subtle)',
                  }}
                >
                  {cell === 'X' && <X size={38} strokeWidth={2.5} color="#fb7185" />}
                  {cell === 'O' && <Circle size={32} strokeWidth={2.5} color="#38bdf8" />}
                </button>
              );
            })}
          </div>
          {isHost && (gameState.winnerSymbol || gameState.isDraw) && (
            <button type="button" className="btn btn-primary" onClick={() => onGameAction('rematch')}>
              <RotateCcw size={15} /> Rematch
            </button>
          )}
        </div>
      </div>
    );
  }

  if (gameState.gameType === 'memory') {
    const isMyTurn = gameState.currentTurnId === myId && !gameState.isComplete;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {renderSwitcherBar()}
        <div className="surface-soft" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div className="font-ui" style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
              <IconGlyph name="memory" size={17} color="var(--accent)" /> Memory Match
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{gameState.lastAction}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {Object.entries(gameState.scores).map(([name, sc]) => (
              <span key={name} className="pill">{name}: {sc}</span>
            ))}
          </div>
        </div>
        {gameState.isComplete && (
          <div className="surface-card" style={{ padding: 16, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Crown size={22} color="var(--accent)" /> <strong>{gameState.winnerName}</strong> matched the most pairs.
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(60px, 1fr))', gap: 10, maxWidth: 480, margin: '0 auto', width: '100%' }}>
          {Array.from({ length: gameState.totalCards }).map((_, idx) => {
            const sym = gameState.revealedSymbols[idx];
            const matched = gameState.matchedIndices.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                aria-label={sym ? `Card ${sym}` : `Hidden card ${idx + 1}`}
                disabled={!isMyTurn || Boolean(sym)}
                onClick={() => onGameAction('flip', String(idx))}
                style={{
                  aspectRatio: '1',
                  borderRadius: 12,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isMyTurn && !sym ? 'pointer' : 'default',
                  background: matched
                    ? 'rgba(52, 211, 153, 0.16)'
                    : sym
                    ? 'var(--accent-glow)'
                    : 'rgba(255,255,255,0.05)',
                  border: matched ? '1px solid var(--success)' : '1px solid var(--border-subtle)',
                  color: matched ? 'var(--success)' : sym ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {sym ? <IconGlyph name={sym} size={28} /> : <Sparkles size={18} strokeWidth={1.5} />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const party = gameState as PartyState;
  const totalVotes = Object.values(party.votesBreakdown).reduce((a, b) => a + b, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {renderSwitcherBar()}

      <div className="surface-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span className="pill pill-accent" style={{ textTransform: 'uppercase' }}>
            <IconGlyph name={party.gameType} size={13} /> {party.gameType}
          </span>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{party.lastAction}</span>
        </div>

        <h3 style={{ fontSize: '1.45rem', lineHeight: 1.3 }}>
          {party.gameType === 'truthordare' && <span className="pill" style={{ marginRight: 8, verticalAlign: 'middle' }}>{party.actorName}</span>}
          {party.promptText}
        </h3>

        {party.gameType === 'couplequiz' && party.isRevealed && party.compatibilityPercent !== null && (
          <div className="surface-soft" style={{ padding: 14, textAlign: 'center', borderColor: 'var(--accent)' }}>
            <div style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--accent)' }}>{party.compatibilityPercent}%</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Room Compatibility Match</div>
          </div>
        )}

        {party.gameType === 'truthordare' && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => onGameAction('next', 'truth')}>Pick Truth</button>
            <button type="button" className="btn btn-danger" onClick={() => onGameAction('next', 'dare')}>Pick Dare</button>
          </div>
        )}

        {(party.gameType === 'wouldyourather' || party.gameType === 'couplequiz') && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            {(['A', 'B'] as const).map((opt) => {
              const label = opt === 'A' ? party.optionA : party.optionB;
              const votes = party.votesBreakdown[opt] ?? 0;
              const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
              const picked = party.yourAnswer === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onGameAction('answer', opt)}
                  className="surface-soft"
                  style={{
                    padding: 16,
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: picked ? 'var(--accent)' : undefined,
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="font-ui" style={{ fontWeight: 700, marginBottom: 6 }}>Option {opt}</div>
                  <div style={{ fontSize: '0.95rem', marginBottom: 10 }}>{label}</div>
                  {party.isRevealed && (
                    <div>
                      <div style={{ height: 8, background: 'rgba(255,255,255,0.08)', borderRadius: 999, overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, var(--accent), var(--accent-2))' }} />
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>{votes} vote(s) · {pct}%</div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {party.gameType === 'neverhaveiever' && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {['I Have', 'Never'].map((choice) => (
              <button
                key={choice}
                type="button"
                className={`btn ${party.yourAnswer === choice ? 'btn-primary' : ''}`}
                onClick={() => onGameAction('answer', choice)}
              >
                {choice} {party.isRevealed ? `(${party.votesBreakdown[choice] ?? 0})` : ''}
              </button>
            ))}
          </div>
        )}

        {party.gameType === 'trivia' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {party.choices.map((choice, idx) => {
              const isCorrect = party.isRevealed && party.correctAnswerIndex === idx;
              const picked = party.yourAnswer === String(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  className="btn"
                  style={{
                    justifyContent: 'flex-start',
                    borderColor: isCorrect ? 'var(--success)' : picked ? 'var(--accent)' : undefined,
                    background: isCorrect ? 'rgba(52, 211, 153, 0.16)' : undefined,
                  }}
                  onClick={() => onGameAction('answer', String(idx))}
                >
                  <span className="pill">{String.fromCharCode(65 + idx)}</span> {choice}
                </button>
              );
            })}
          </div>
        )}

        {party.gameType === 'pictionary' && (
          <WhiteboardPanel
            strokes={strokes}
            onAddStroke={onAddStroke}
            onClear={onClearBoard}
            onUndo={onUndoBoard}
            readOnly={!party.isYouActor}
            title={party.isYouActor ? `Draw: ${party.promptText.toUpperCase()}` : `${party.actorName} is drawing — guess the word`}
          />
        )}

        {(party.gameType === 'pictionary' || party.gameType === 'charades') && !party.isYouActor && (
          <form
            style={{ display: 'flex', gap: 8 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!guessInput.trim()) return;
              onGameAction('answer', guessInput.trim());
              setGuessInput('');
            }}
          >
            <input className="input" placeholder="Type your guess..." value={guessInput} onChange={(e) => setGuessInput(e.target.value)} />
            <button type="submit" className="btn btn-primary"><Send size={15} /> Guess</button>
          </form>
        )}

        {party.isRevealed && Object.keys(party.namedAnswers).length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {Object.entries(party.namedAnswers).map(([name, val]) => (
              <span key={name} className="pill">{name}: <strong>{val}</strong></span>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {Object.entries(party.scores).map(([name, sc]) => (
              <span key={name} className="pill">{name}: {sc} pts</span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {isHost && !party.isRevealed && party.gameType !== 'truthordare' && (
              <button type="button" className="btn btn-sm" onClick={() => onGameAction('reveal')}>Reveal</button>
            )}
            {(isHost || party.isYouActor) && (
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onGameAction('next')}>Next Round</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
