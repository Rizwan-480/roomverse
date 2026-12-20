import { useState } from 'react';
import {
  Crown,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Flame,
  ShieldAlert,
  X,
  Circle,
  Dices,
  Zap,
  Copy,
  Check,
  Forward,
} from 'lucide-react';
import type {
  DrawStroke,
  GameKey,
  MemoryState,
  PartyState,
  ReactionState,
  RouletteSpinEvent,
  StoryState,
  TicTacToeState,
  UnoCard,
  UnoState,
} from '../types/roomverse';
import { IconGlyph } from './IconGlyph';
import { RouletteWheel } from './RouletteWheel';
import { UnoCardSvg } from './UnoCardSvg';
import { WhiteboardPanel } from './WhiteboardPanel';

const GAME_CATALOG: { key: GameKey; name: string; tag: string; desc: string }[] = [
  { key: 'uno', name: 'UNO', tag: '2–12 players', desc: 'Official 108-card deck, +4 challenges, draw/pass rule and scoring.' },
  { key: 'tictactoe', name: 'Tic-Tac-Toe', tag: '2 players', desc: 'Head-to-head grid with win highlights and instant rematch.' },
  { key: 'memory', name: 'Memory Match', tag: '1+ players', desc: 'Synchronized icon grid with turn tracking, moves and rematch.' },
  { key: 'reaction', name: 'Reaction Race', tag: '1+ players', desc: 'Wait for green and tap fast — false starts get caught!' },
  { key: 'story', name: 'Story Builder', tag: '1+ players', desc: 'Build a wild collaborative story one sentence at a time.' },
  { key: 'truthordare', name: 'Truth or Dare', tag: '2+ players', desc: 'Funny, romantic and creative prompts with zero session repeats.' },
  { key: 'wouldyourather', name: 'Would You Rather', tag: '2+ players', desc: 'Secret simultaneous votes and animated percentage reveals.' },
  { key: 'neverhaveiever', name: 'Never Have I Ever', tag: '2+ players', desc: 'Share stories and compare live room vote counters.' },
  { key: 'couplequiz', name: 'Couple Quiz', tag: '2+ players', desc: 'Lock in secret answers to reveal your compatibility score.' },
  { key: 'friendship', name: 'Friendship Quiz', tag: '2+ players', desc: 'Test how well your group actually thinks alike.' },
  { key: 'trivia', name: 'Trivia Blitz', tag: '1+ players', desc: 'Cinema, space, science, history and music with speed scoring.' },
  { key: 'song', name: 'Guess the Song', tag: '1+ players', desc: 'Iconic song clues across pop, rock, disco and film scores.' },
  { key: 'pictionary', name: 'Pictionary', tag: '2+ players', desc: 'Secret prompt for the drawer, live canvas sync and guessing.' },
  { key: 'charades', name: 'Charades', tag: '2+ players', desc: 'Act hilarious prompts on camera while friends race to guess.' },
];

const WILD_COLORS: { key: 'red' | 'yellow' | 'green' | 'blue'; label: string; hex: string }[] = [
  { key: 'red', label: 'Red', hex: '#e11d48' },
  { key: 'yellow', label: 'Yellow', hex: '#f59e0b' },
  { key: 'green', label: 'Green', hex: '#10b981' },
  { key: 'blue', label: 'Blue', hex: '#2563eb' },
];

export type AnyGameState = UnoState | TicTacToeState | MemoryState | ReactionState | StoryState | PartyState;

export function GameArcade({
  isHost,
  myId,
  gameState,
  strokes,
  rouletteResult,
  onSpinRoulette,
  onLaunchGame,
  onGameAction,
  onAddStroke,
  onClearBoard,
  onUndoBoard,
}: {
  isHost: boolean;
  myId: string;
  gameState: AnyGameState | null;
  strokes: DrawStroke[];
  rouletteResult: RouletteSpinEvent | null;
  onSpinRoulette: () => void;
  onLaunchGame: (key: GameKey) => void;
  onGameAction: (action: string, payloadA?: string, payloadB?: string) => void;
  onAddStroke: (stroke: DrawStroke) => void;
  onClearBoard: () => void;
  onUndoBoard: () => void;
}) {
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [storyInput, setStoryInput] = useState('');
  const [copiedStory, setCopiedStory] = useState(false);
  const [showWheelOverlay, setShowWheelOverlay] = useState(false);

  const handleSpin = () => {
    setShowWheelOverlay(true);
    onSpinRoulette();
  };

  if (!gameState) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ fontSize: '1.5rem' }}>Game Arcade</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              {isHost
                ? 'Launch any server-authoritative game to bring everyone in automatically.'
                : 'Waiting for the host to launch a game session.'}
            </p>
          </div>
          <span className="pill pill-accent"><Sparkles size={13} strokeWidth={1.75} /> {GAME_CATALOG.length} Live Games</span>
        </div>

        <RouletteWheel
          isHost={isHost}
          rouletteResult={rouletteResult}
          onSpin={handleSpin}
          onLaunchNow={onLaunchGame}
        />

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

  const renderSwitcherBar = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {isHost && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
          <button
            type="button"
            className={`btn btn-sm ${showWheelOverlay ? 'btn-primary' : ''}`}
            onClick={() => setShowWheelOverlay((v) => !v)}
            title="Open Roulette Wheel"
            style={{ whiteSpace: 'nowrap' }}
          >
            <Dices size={13} /> Roulette
          </button>
          {GAME_CATALOG.map((g) => (
            <button
              key={g.key}
              type="button"
              className={`btn btn-sm ${gameState.gameType === g.key ? 'btn-primary' : ''}`}
              onClick={() => { setShowWheelOverlay(false); onLaunchGame(g.key); }}
              style={{ whiteSpace: 'nowrap' }}
            >
              <IconGlyph name={g.key} size={13} />
              <span>{g.name}</span>
            </button>
          ))}
        </div>
      )}
      {showWheelOverlay && (
        <RouletteWheel
          isHost={isHost}
          rouletteResult={rouletteResult}
          onSpin={handleSpin}
          onLaunchNow={(k) => { setShowWheelOverlay(false); onLaunchGame(k); }}
        />
      )}
    </div>
  );

  // --------------------------------------------------------------------------
  // 1. UNO (Official 108-card rules)
  // --------------------------------------------------------------------------
  if (gameState.gameType === 'uno') {
    const isMyTurn = gameState.currentTurnParticipantId === myId;
    const isWild4Victim = gameState.canChallengeWild4 && gameState.wild4VictimId === myId;
    const myCardCount = gameState.yourHand.length;
    const isPlayable = (c: UnoCard) => {
      if (!isMyTurn || gameState.canChallengeWild4) return false;
      if (gameState.hasDrawnThisTurn && c.id !== gameState.drawnCardId) return false;
      return c.color === 'wild' || c.color === gameState.activeColor || c.value === gameState.topCard.value;
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {renderSwitcherBar()}

        <div className="surface-soft" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="font-ui" style={{ fontWeight: 700, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <IconGlyph name="uno" size={17} color="var(--accent)" /> UNO
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{gameState.lastAction}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="pill" style={{ borderColor: WILD_COLORS.find((w) => w.key === gameState.activeColor)?.hex }}>
              Color: <strong style={{ textTransform: 'uppercase', color: WILD_COLORS.find((w) => w.key === gameState.activeColor)?.hex }}>{gameState.activeColor}</strong>
            </span>
            <span className="pill">Deck: {gameState.deckCount}</span>
            <span className="pill">{gameState.direction === 1 ? 'Clockwise' : 'Reversed'}</span>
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
                {p.saidUno && <span className="pill pill-accent">UNO!</span>}
                {p.cardCount === 1 && !p.saidUno && p.participantId !== myId && (
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => onGameAction('catchUno', p.participantId)}>
                    Catch!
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
              <h3 style={{ fontSize: '1.8rem', marginTop: 8 }}>{gameState.winnerName} Wins UNO</h3>
              <p style={{ color: 'var(--text-secondary)' }}>+{gameState.winningPoints} points awarded from remaining hands.</p>
            </div>
          ) : (
            <>
              <div style={{ textAlign: 'center' }}>
                <UnoCardSvg card={gameState.topCard} size="lg" />
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 6 }}>Discard Pile ({gameState.discardCount})</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {gameState.hasDrawnThisTurn && isMyTurn ? (
                  <button type="button" className="btn btn-primary" onClick={() => onGameAction('pass')}>
                    <Forward size={15} /> Keep Card & Pass
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" disabled={!isMyTurn} onClick={() => onGameAction('draw')}>
                    {isWild4Victim ? 'Accept & Draw +4' : 'Draw Card'}
                  </button>
                )}
                {isWild4Victim && (
                  <button type="button" className="btn btn-danger" onClick={() => onGameAction('challenge')}>
                    <ShieldAlert size={15} /> Challenge Wild +4
                  </button>
                )}
                <button type="button" className="btn" disabled={myCardCount > 2} onClick={() => onGameAction('uno')}>
                  <Flame size={15} /> Call UNO
                </button>
              </div>
            </>
          )}
        </div>

        {pendingWildCard && (
          <div className="surface-card" style={{ padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="font-ui" style={{ fontWeight: 600 }}>Choose a color:</span>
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
              {isMyTurn ? (gameState.hasDrawnThisTurn ? 'Play drawn card or Pass' : 'Your Turn') : 'Waiting'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '12px 4px 6px' }}>
            {gameState.yourHand.map((card) => (
              <UnoCardSvg
                key={card.id}
                card={card}
                playable={isPlayable(card)}
                highlight={gameState.hasDrawnThisTurn && card.id === gameState.drawnCardId}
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

  // --------------------------------------------------------------------------
  // 2. TIC-TAC-TOE
  // --------------------------------------------------------------------------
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

  // --------------------------------------------------------------------------
  // 3. MEMORY MATCH
  // --------------------------------------------------------------------------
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
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="pill">{gameState.matchedPairs}/{gameState.totalPairs} pairs</span>
            <span className="pill">{gameState.moves} moves</span>
            {Object.entries(gameState.scores).map(([name, sc]) => (
              <span key={name} className="pill">{name}: {sc}</span>
            ))}
            {isHost && (
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onGameAction('rematch')}>
                <RotateCcw size={13} /> Rematch
              </button>
            )}
          </div>
        </div>
        {gameState.isComplete && (
          <div className="surface-card" style={{ padding: 16, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Crown size={22} color="var(--accent)" />
            <strong>{gameState.isTie ? `Tie between ${gameState.winnerName}!` : `${gameState.winnerName} wins!`}</strong>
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

  // --------------------------------------------------------------------------
  // 4. REACTION CHALLENGE
  // --------------------------------------------------------------------------
  if (gameState.gameType === 'reaction') {
    const myRes = gameState.results.find((r) => r.participantId === myId);
    const padBg =
      gameState.phase === 'Go' ? '#10b981'
      : gameState.phase === 'Waiting' ? '#f59e0b'
      : 'rgba(255,255,255,0.06)';

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {renderSwitcherBar()}
        <div className="surface-card" style={{ padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Zap size={20} color="var(--accent)" />
            <h3 style={{ fontSize: '1.45rem' }}>Reaction Race · Round {gameState.round}</h3>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{gameState.lastAction}</p>

          <button
            type="button"
            disabled={gameState.phase === 'Idle' || gameState.phase === 'Complete' || Boolean(myRes)}
            onClick={() => onGameAction('tap')}
            style={{
              width: 'min(340px, 100%)',
              height: 150,
              borderRadius: 16,
              border: '1px solid var(--border-strong)',
              background: padBg,
              color: gameState.phase === 'Go' || gameState.phase === 'Waiting' ? '#09080c' : 'var(--text-primary)',
              fontSize: '1.5rem',
              fontWeight: 800,
              fontFamily: 'Space Grotesk, sans-serif',
              cursor: gameState.phase === 'Go' || gameState.phase === 'Waiting' ? 'pointer' : 'default',
            }}
          >
            {gameState.phase === 'Idle' && 'Waiting for Host'}
            {gameState.phase === 'Waiting' && 'HOLD...'}
            {gameState.phase === 'Go' && 'TAP NOW!'}
            {gameState.phase === 'Complete' && (gameState.winnerName ? `${gameState.winnerName} (${gameState.winnerMs} ms)` : 'Round Complete')}
          </button>

          {isHost && (gameState.phase === 'Idle' || gameState.phase === 'Complete') && (
            <button type="button" className="btn btn-primary" onClick={() => onGameAction('start')}>
              <Zap size={15} /> {gameState.round === 0 ? 'Start Round' : 'Next Round'}
            </button>
          )}

          {gameState.results.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {gameState.results.map((r) => (
                <span key={r.participantId} className="pill">
                  {r.displayName}: {r.falseStart ? 'False Start' : `${r.reactionMs} ms`}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 5. COLLABORATIVE STORYTELLING
  // --------------------------------------------------------------------------
  if (gameState.gameType === 'story') {
    const isMyTurn = gameState.currentTurnId === myId;
    const copyFullStory = () => {
      const full = [gameState.starter, ...gameState.lines.map((l) => l.text)].join(' ');
      void navigator.clipboard.writeText(full);
      setCopiedStory(true);
      setTimeout(() => setCopiedStory(false), 2000);
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {renderSwitcherBar()}
        <div className="surface-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div className="font-ui" style={{ fontWeight: 700, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <IconGlyph name="story" size={18} color="var(--accent)" /> Collaborative Story
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-sm" onClick={copyFullStory}>
                {copiedStory ? <Check size={13} /> : <Copy size={13} />} {copiedStory ? 'Copied' : 'Copy Story'}
              </button>
              {isHost && (
                <button type="button" className="btn btn-sm btn-primary" onClick={() => onGameAction('newStory')}>
                  New Story
                </button>
              )}
            </div>
          </div>

          <div className="surface-soft" style={{ padding: 14, fontStyle: 'italic', color: 'var(--accent)', lineHeight: 1.55 }}>
            {gameState.starter}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
            {gameState.lines.map((line, idx) => (
              <div key={idx} className="surface-soft" style={{ padding: '9px 12px' }}>
                <span className="pill" style={{ marginRight: 8, fontSize: '0.68rem' }}>{line.authorName}</span>
                <span style={{ fontSize: '0.92rem' }}>{line.text}</span>
              </div>
            ))}
          </div>

          <form
            style={{ display: 'flex', gap: 8 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!storyInput.trim()) return;
              onGameAction('addLine', storyInput.trim());
              setStoryInput('');
            }}
          >
            <input
              className="input"
              disabled={!isMyTurn}
              placeholder={isMyTurn ? 'Add the next sentence to the story...' : `Waiting for ${gameState.currentTurnName}...`}
              value={storyInput}
              onChange={(e) => setStoryInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={!isMyTurn}>
              <Send size={14} /> Add
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 6. PARTY PROMPT GAMES (Zero-repeat deck)
  // --------------------------------------------------------------------------
  const party = gameState as PartyState;
  const totalVotes = Object.values(party.votesBreakdown).reduce((a, b) => a + b, 0);
  const canControlTod = isHost || party.isYouActor;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {renderSwitcherBar()}

      <div className="surface-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="pill pill-accent" style={{ textTransform: 'uppercase' }}>
              <IconGlyph name={party.gameType} size={13} /> {party.gameType}
            </span>
            <span className="pill">Round {party.roundNumber} · {party.remainingUniquePrompts} fresh left</span>
            {party.difficulty && <span className="pill" style={{ textTransform: 'capitalize' }}>{party.difficulty}</span>}
          </div>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{party.lastAction}</span>
        </div>

        {/* Host Category & Difficulty Filter Controls */}
        {isHost && (party.availableCategories?.length ?? 0) > 1 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Category
              <select
                className="input"
                style={{ width: 130, padding: '4px 8px', fontSize: '0.78rem', minHeight: 32 }}
                value={party.categoryFilter ?? 'all'}
                onChange={(e) => onGameAction('filter', e.target.value, party.difficultyFilter ?? 'all')}
              >
                <option value="all">All</option>
                {party.availableCategories!.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Difficulty
              <select
                className="input"
                style={{ width: 110, padding: '4px 8px', fontSize: '0.78rem', minHeight: 32 }}
                value={party.difficultyFilter ?? 'all'}
                onChange={(e) => onGameAction('filter', party.categoryFilter ?? 'all', e.target.value)}
              >
                <option value="all">All</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          </div>
        )}

        {/* Truth or Dare Player Selector & Stats Strip */}
        {party.gameType === 'truthordare' && party.players && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {party.players.map((p) => {
              const isCurrent = p.participantId === party.actorId;
              return (
                <button
                  key={p.participantId}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onGameAction('pickPlayer', p.participantId)}
                  className="surface-soft"
                  style={{
                    padding: '6px 11px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: isHost ? 'pointer' : 'default',
                    borderColor: isCurrent ? 'var(--accent)' : undefined,
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                  }}
                >
                  <strong>{p.displayName}</strong>
                  <span className="pill" style={{ padding: '1px 6px', fontSize: '0.68rem' }}>{p.score} pts</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{p.completed}✓ {p.skipped}↷</span>
                </button>
              );
            })}
          </div>
        )}

        <h3 style={{ fontSize: '1.45rem', lineHeight: 1.3 }}>
          {party.gameType === 'truthordare' && (
            <span className="pill pill-accent" style={{ marginRight: 8, verticalAlign: 'middle', textTransform: 'uppercase' }}>
              {party.todPhase === 'Active' ? (party.todChoice ?? 'ACTIVE') : party.actorName}
            </span>
          )}
          {party.promptText}
        </h3>

        {(party.gameType === 'couplequiz' || party.gameType === 'friendship') && party.isRevealed && party.compatibilityPercent !== null && (
          <div className="surface-soft" style={{ padding: 14, textAlign: 'center', borderColor: 'var(--accent)' }}>
            <div style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--accent)' }}>{party.compatibilityPercent}%</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {party.gameType === 'friendship' ? 'Squad Match Score' : 'Couple Compatibility Match'}
            </div>
          </div>
        )}

        {party.gameType === 'truthordare' && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {party.todPhase !== 'Active' ? (
              <>
                <button type="button" className="btn btn-primary" disabled={!canControlTod} onClick={() => onGameAction('choose', 'truth')}>
                  Pick Truth (+25 pts)
                </button>
                <button type="button" className="btn btn-danger" disabled={!canControlTod} onClick={() => onGameAction('choose', 'dare')}>
                  Pick Dare (+35 pts)
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-primary" disabled={!canControlTod} onClick={() => onGameAction('complete')}>
                  Mark Completed
                </button>
                <button type="button" className="btn" disabled={!canControlTod} onClick={() => onGameAction('skip')}>
                  Skip Turn
                </button>
                <button type="button" className="btn" disabled={!canControlTod} onClick={() => onGameAction('choose', party.todChoice ?? 'truth')}>
                  New {party.todChoice === 'dare' ? 'Dare' : 'Truth'}
                </button>
              </>
            )}
          </div>
        )}

        {(party.gameType === 'wouldyourather' || party.gameType === 'couplequiz' || party.gameType === 'friendship') && (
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

        {(party.gameType === 'trivia' || party.gameType === 'song') && (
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
