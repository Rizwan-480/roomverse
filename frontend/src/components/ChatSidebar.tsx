import { useEffect, useRef, useState } from 'react';
import {
  Send,
  Smile,
  Gift,
  ListMusic,
  BarChart3,
  Users,
  MessageSquare,
  Reply,
  X,
  ThumbsUp,
  Trash2,
  Play,
  Shield,
  VolumeX,
  Volume2,
  Ban,
  UserX,
  Check,
  Sparkles,
  Heart,
  Clock,
  Award,
} from 'lucide-react';
import type { ChatMessage, Participant, PlaylistItem, Poll, ScheduledSecretInfo } from '../types/roomverse';
import { EmojiGifPicker } from './EmojiGifPicker';
import { IconGlyph } from './IconGlyph';

// User-generated chat reactions (emojis are explicitly allowed in user chat & reactions)
const QUICK_REACTIONS = ['❤️', '😂', '🔥', '👏', '😮', '🍿'];

const GIFTS = [
  { id: 'svg:rose', label: 'Velvet Rose', icon: 'gift' },
  { id: 'svg:crown', label: 'Golden Crown', icon: 'crown' },
  { id: 'svg:coffee', label: 'Warm Cocoa', icon: 'coffee' },
  { id: 'svg:starburst', label: 'Starburst', icon: 'sparkles' },
];

export function ChatSidebar({
  myId,
  isHost,
  messages,
  participants,
  pendingParticipants,
  playlist,
  polls,
  typingUsers,
  achievements,
  scheduledSecrets,
  activeTab,
  onTabChange,
  onSendChat,
  onSendScheduledSecret,
  onTyping,
  onToggleReaction,
  onSendOverlay,
  onRevealSurprise,
  onAddPlaylist,
  onUpvotePlaylist,
  onSetCurrentPlaylist,
  onRemovePlaylist,
  onCreatePoll,
  onVotePoll,
  onClosePoll,
  onModerate,
}: {
  myId: string;
  isHost: boolean;
  messages: ChatMessage[];
  participants: Participant[];
  pendingParticipants: Participant[];
  playlist: PlaylistItem[];
  polls: Poll[];
  typingUsers: string[];
  achievements: Record<string, string[]>;
  scheduledSecrets: ScheduledSecretInfo[];
  activeTab: 'chat' | 'playlist' | 'polls' | 'people';
  onTabChange: (tab: 'chat' | 'playlist' | 'polls' | 'people') => void;
  onSendChat: (content: string, type?: ChatMessage['messageType'], mediaRef?: string, replyId?: string, replySnippet?: string) => void;
  onSendScheduledSecret: (content: string, delaySeconds: number) => void;
  onTyping: (typing: boolean) => void;
  onToggleReaction: (msgId: string, emoji: string) => void;
  onSendOverlay: (emoji: string) => void;
  onRevealSurprise: (msgId: string) => void;
  onAddPlaylist: (title: string, url: string, kind: string) => void;
  onUpvotePlaylist: (id: string) => void;
  onSetCurrentPlaylist: (id: string) => void;
  onRemovePlaylist: (id: string) => void;
  onCreatePoll: (question: string, options: string[]) => void;
  onVotePoll: (pollId: string, optionIdx: number) => void;
  onClosePoll: (pollId: string) => void;
  onModerate: (targetId: string, action: string) => void;
}) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [showGifts, setShowGifts] = useState(false);
  const [surpriseMode, setSurpriseMode] = useState(false);
  const [secretDelaySec, setSecretDelaySec] = useState(0); // 0 = manual reveal, >0 = scheduled auto-reveal
  const [nowMs, setNowMs] = useState(() => Date.now());
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scheduledSecrets.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [scheduledSecrets.length]);

  const [plTitle, setPlTitle] = useState('');
  const [plUrl, setPlUrl] = useState('');
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState('Option A\nOption B');

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeTab]);

  function submitChat(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    if (surpriseMode && secretDelaySec > 0) {
      onSendScheduledSecret(text.trim(), secretDelaySec);
    } else {
      onSendChat(
        text.trim(),
        surpriseMode ? 'Surprise' : 'Text',
        undefined,
        replyTo?.messageId,
        replyTo?.content.slice(0, 80)
      );
    }
    setText('');
    setReplyTo(null);
    setSurpriseMode(false);
    setSecretDelaySec(0);
    onTyping(false);
  }

  return (
    <aside className="surface-card sidebar-shell">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', borderBottom: '1px solid var(--border-subtle)', padding: 6, gap: 4 }}>
        <button type="button" className={`btn btn-sm ${activeTab === 'chat' ? 'btn-primary' : ''}`} onClick={() => onTabChange('chat')} style={{ padding: '7px 4px', fontSize: '0.75rem' }}>
          <MessageSquare size={13} /> Chat
        </button>
        <button type="button" className={`btn btn-sm ${activeTab === 'playlist' ? 'btn-primary' : ''}`} onClick={() => onTabChange('playlist')} style={{ padding: '7px 4px', fontSize: '0.75rem' }}>
          <ListMusic size={13} /> Queue
        </button>
        <button type="button" className={`btn btn-sm ${activeTab === 'polls' ? 'btn-primary' : ''}`} onClick={() => onTabChange('polls')} style={{ padding: '7px 4px', fontSize: '0.75rem' }}>
          <BarChart3 size={13} /> Polls
        </button>
        <button type="button" className={`btn btn-sm ${activeTab === 'people' ? 'btn-primary' : ''}`} onClick={() => onTabChange('people')} style={{ padding: '7px 4px', fontSize: '0.75rem' }}>
          <Users size={13} /> {participants.length}{pendingParticipants.length > 0 && isHost ? `+${pendingParticipants.length}` : ''}
        </button>
      </div>

      {activeTab === 'chat' && (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.length === 0 && (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: 28 }}>
                Say hello, drop a reaction, or send a sealed surprise note.
              </div>
            )}
            {messages.map((m) => (
              <div key={m.messageId} className="surface-soft" style={{ padding: '9px 11px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ width: 24, height: 24, borderRadius: '50%', background: m.senderAvatarColor, color: '#100c08', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <IconGlyph name={m.senderAvatarEmoji} size={13} strokeWidth={2} />
                    </span>
                    <span className="font-ui" style={{ fontWeight: 600, fontSize: '0.82rem' }}>{m.senderName}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" aria-label="Reply to message" onClick={() => setReplyTo(m)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                      <Reply size={13} />
                    </button>
                    <button type="button" aria-label="Like message" onClick={() => onToggleReaction(m.messageId, '❤️')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                      <Heart size={13} />
                    </button>
                  </div>
                </div>

                {m.replyToSnippet && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', borderLeft: '2px solid var(--accent)', paddingLeft: 6 }}>
                    {m.replyToSnippet}
                  </div>
                )}

                {m.messageType === 'Surprise' && !m.isRevealed ? (() => {
                  const sched = scheduledSecrets.find((s) => s.messageId === m.messageId);
                  if (sched) {
                    const leftSec = Math.max(0, Math.ceil((new Date(sched.revealAtUtc).getTime() - nowMs) / 1000));
                    return (
                      <div className="pill pill-accent" style={{ alignSelf: 'flex-start' }}>
                        <Clock size={12} /> Unlocks in {leftSec}s
                      </div>
                    );
                  }
                  return (
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => onRevealSurprise(m.messageId)}>
                      <Sparkles size={13} /> Open Sealed Surprise Note
                    </button>
                  );
                })() : m.messageType === 'Gif' && m.mediaRef ? (
                  <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#09080c' }}>
                    <img src={m.mediaRef} alt={m.content || 'GIF'} style={{ display: 'block', width: '100%', maxHeight: 200, objectFit: 'cover' }} loading="lazy" />
                  </div>
                ) : m.messageType === 'Sticker' || m.messageType === 'Gift' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 2px', color: 'var(--accent)' }}>
                    <IconGlyph name={m.mediaRef?.replace('svg:', '') || 'gift'} size={22} />
                    <span style={{ fontSize: '0.86rem' }}>{m.content}</span>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.88rem', lineHeight: 1.42, wordBreak: 'break-word' }}>{m.content}</div>
                )}

                {Object.keys(m.reactions || {}).length > 0 && (
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {Object.entries(m.reactions).map(([em, users]) => (
                      <button
                        key={em}
                        type="button"
                        className="pill"
                        style={{ cursor: 'pointer', padding: '2px 7px', fontSize: '0.72rem' }}
                        onClick={() => onToggleReaction(m.messageId, em)}
                      >
                        {em} {users.length}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {typingUsers.length > 0 && (
            <div style={{ padding: '0 12px 4px', fontSize: '0.75rem', color: 'var(--accent)' }}>
              {typingUsers.join(', ')} typing...
            </div>
          )}

          {/* User-generated live reaction bar */}
          <div aria-label="Quick chat reactions" style={{ display: 'flex', justifyContent: 'space-around', padding: '6px 8px', borderTop: '1px solid var(--border-subtle)' }}>
            {QUICK_REACTIONS.map((em) => (
              <button
                key={em}
                type="button"
                aria-label={`Send ${em} reaction`}
                onClick={() => onSendOverlay(em)}
                style={{ background: 'none', border: 'none', fontSize: '1.15rem', cursor: 'pointer', padding: 4 }}
              >
                {em}
              </button>
            ))}
          </div>

          {showPicker && (
            <EmojiGifPicker
              onSelectEmoji={(em) => setText((prev) => `${prev}${em}`)}
              onSelectGif={(gif) => {
                onSendChat(gif.title, 'Gif', gif.url);
                setShowPicker(false);
              }}
              onSelectSticker={(id, label) => {
                onSendChat(`sent ${label}`, 'Sticker', id);
                setShowPicker(false);
              }}
              onClose={() => setShowPicker(false)}
            />
          )}

          {showGifts && (
            <div style={{ display: 'flex', gap: 6, padding: 8, borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
              {GIFTS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    onSendChat(`gifted a ${g.label}`, 'Gift', `svg:${g.icon}`);
                    setShowGifts(false);
                  }}
                >
                  <IconGlyph name={g.icon} size={14} color="var(--accent)" /> {g.label}
                </button>
              ))}
            </div>
          )}

          {replyTo && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 10px', background: 'rgba(255,255,255,0.04)', fontSize: '0.75rem' }}>
              <span>Replying to <strong>{replyTo.senderName}</strong></span>
              <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={13} /></button>
            </div>
          )}

          <form onSubmit={submitChat} style={{ padding: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 5 }}>
              <button type="button" className={`btn btn-sm ${showPicker ? 'btn-primary' : ''}`} onClick={() => { setShowPicker(!showPicker); setShowGifts(false); }} title="Emoji, GIFs & Stickers" aria-label="Emoji, GIFs and Stickers">
                <Smile size={14} /> Emoji / GIF
              </button>
              <button type="button" className={`btn btn-sm ${showGifts ? 'btn-primary' : ''}`} onClick={() => { setShowGifts(!showGifts); setShowPicker(false); }} title="Virtual Gifts" aria-label="Virtual Gifts">
                <Gift size={14} />
              </button>
              <button type="button" className={`btn btn-sm ${surpriseMode ? 'btn-primary' : ''}`} onClick={() => setSurpriseMode(!surpriseMode)} title="Send sealed surprise note">
                <Sparkles size={14} /> {surpriseMode ? 'Surprise On' : 'Surprise'}
              </button>
              {surpriseMode && (
                <select
                  aria-label="Scheduled secret reveal delay"
                  className="input"
                  style={{ width: 92, padding: '4px 6px', fontSize: '0.72rem', minHeight: 34 }}
                  value={secretDelaySec}
                  onChange={(e) => setSecretDelaySec(Number(e.target.value))}
                >
                  <option value={0}>Manual</option>
                  <option value={15}>15 sec</option>
                  <option value={30}>30 sec</option>
                  <option value={60}>1 min</option>
                  <option value={300}>5 min</option>
                </select>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                style={{ padding: '9px 12px', minHeight: 40 }}
                placeholder={surpriseMode ? 'Write a sealed surprise note...' : 'Message the room...'}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  onTyping(e.target.value.length > 0);
                }}
              />
              <button type="submit" className="btn btn-primary btn-sm" aria-label="Send message" style={{ minWidth: 40, minHeight: 40 }}><Send size={15} /></button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'playlist' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!plTitle.trim() || !plUrl.trim()) return;
              onAddPlaylist(plTitle.trim(), plUrl.trim(), plUrl.includes('youtu') ? 'youtube' : 'link');
              setPlTitle('');
              setPlUrl('');
            }}
          >
            <input className="input" placeholder="Title (e.g., Lo-Fi Chill Mix)" value={plTitle} onChange={(e) => setPlTitle(e.target.value)} />
            <input className="input" placeholder="https://youtube.com/..." value={plUrl} onChange={(e) => setPlUrl(e.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm">Add to Shared Queue</button>
          </form>

          {playlist.map((item) => (
            <div key={item.itemId} className="surface-soft" style={{ padding: 10, borderColor: item.isCurrent ? 'var(--accent)' : undefined }}>
              <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{item.title}</div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>Added by {item.addedByName}</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm" onClick={() => onUpvotePlaylist(item.itemId)}>
                  <ThumbsUp size={12} /> {item.votes}
                </button>
                <a className="btn btn-sm" href={item.mediaUrl} target="_blank" rel="noreferrer">Open</a>
                {isHost && (
                  <>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => onSetCurrentPlaylist(item.itemId)}>
                      <Play size={12} /> Now
                    </button>
                    <button type="button" className="btn btn-sm btn-danger" aria-label="Remove item" onClick={() => onRemovePlaylist(item.itemId)}>
                      <Trash2 size={12} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'polls' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
            onSubmit={(e) => {
              e.preventDefault();
              const opts = pollOpts.split('\n').map((s) => s.trim()).filter(Boolean);
              if (!pollQ.trim() || opts.length < 2) return;
              onCreatePoll(pollQ.trim(), opts);
              setPollQ('');
            }}
          >
            <input className="input" placeholder="Poll question..." value={pollQ} onChange={(e) => setPollQ(e.target.value)} />
            <textarea className="input" rows={3} placeholder="One option per line" value={pollOpts} onChange={(e) => setPollOpts(e.target.value)} />
            <button type="submit" className="btn btn-primary btn-sm">Create Poll</button>
          </form>

          {polls.map((poll) => {
            const total = poll.voteCounts.reduce((a, b) => a + b, 0);
            return (
              <div key={poll.pollId} className="surface-soft" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                  <strong style={{ fontSize: '0.88rem' }}>{poll.question}</strong>
                  {poll.isClosed && <span className="pill">Closed</span>}
                </div>
                {poll.options.map((opt, idx) => {
                  const cnt = poll.voteCounts[idx] ?? 0;
                  const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={poll.isClosed}
                      className="btn btn-sm"
                      style={{ justifyContent: 'space-between', width: '100%' }}
                      onClick={() => onVotePoll(poll.pollId, idx)}
                    >
                      <span>{opt}</span>
                      <span>{cnt} ({pct}%)</span>
                    </button>
                  );
                })}
                {isHost && !poll.isClosed && (
                  <button type="button" className="btn btn-sm" onClick={() => onClosePoll(poll.pollId)}>Close Poll</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'people' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {isHost && pendingParticipants.length > 0 && (
            <div className="surface-soft" style={{ padding: 10, borderColor: 'var(--accent)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="pill pill-accent">Waiting Room ({pendingParticipants.length})</span>
              {pendingParticipants.map((p) => (
                <div key={p.participantId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <IconGlyph name={p.avatarEmoji} size={14} color="var(--accent)" /> {p.displayName}
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className="btn btn-sm btn-primary" aria-label="Approve participant" onClick={() => onModerate(p.participantId, 'Approve')}><Check size={13} /></button>
                    <button type="button" className="btn btn-sm btn-danger" aria-label="Reject participant" onClick={() => onModerate(p.participantId, 'Reject')}><X size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {participants.map((p) => (
            <div key={p.participantId} className="surface-soft" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 28, height: 28, borderRadius: '50%', background: p.avatarColor, color: '#100c08', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <IconGlyph name={p.avatarEmoji} size={14} strokeWidth={2} />
                  </span>
                  <div>
                    <div className="font-ui" style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                      {p.displayName} {p.participantId === myId ? '(You)' : ''}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {p.isHost ? 'Host' : 'Viewer'} · {p.score} pts · {p.isConnected ? 'Online' : 'Reconnecting'}
                    </div>
                  </div>
                </div>
                {p.isHost && <Shield size={14} color="var(--accent)" />}
              </div>

              {(achievements[p.participantId]?.length ?? 0) > 0 && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {achievements[p.participantId].map((b) => (
                    <span key={b} className="pill pill-accent" style={{ fontSize: '0.66rem', padding: '2px 7px' }}>
                      <Award size={10} /> {b}
                    </span>
                  ))}
                </div>
              )}

              {isHost && !p.isHost && (
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onModerate(p.participantId, p.isMutedByHost ? 'PermitUnmute' : 'Mute')}
                  >
                    {p.isMutedByHost ? <Volume2 size={12} /> : <VolumeX size={12} />}
                    {p.isMutedByHost ? 'Permit Unmute' : 'Mute'}
                  </button>
                  <button type="button" className="btn btn-sm" aria-label="Kick participant" onClick={() => onModerate(p.participantId, 'Kick')}>
                    <UserX size={12} />
                  </button>
                  <button type="button" className="btn btn-sm btn-danger" aria-label="Ban participant" onClick={() => onModerate(p.participantId, 'Ban')}>
                    <Ban size={12} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
