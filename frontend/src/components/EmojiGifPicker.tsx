import { useEffect, useMemo, useState } from 'react';
import { Search, Clock, Smile, Film, Sparkles, X } from 'lucide-react';
import { fetchTrendingGifs, searchGifs, type GifItem } from '../api/client';
import { IconGlyph } from './IconGlyph';

const RECENT_KEY = 'roomverse_recent_emojis';

const SKIN_TONES = [
  { id: 'none', label: 'Default', mod: '', swatch: '#f5b553' },
  { id: 'light', label: 'Light', mod: '\u{1F3FB}', swatch: '#f7d7c4' },
  { id: 'medlight', label: 'Medium-Light', mod: '\u{1F3FC}', swatch: '#d8b08f' },
  { id: 'medium', label: 'Medium', mod: '\u{1F3FD}', swatch: '#b9835b' },
  { id: 'meddark', label: 'Medium-Dark', mod: '\u{1F3FE}', swatch: '#8a5735' },
  { id: 'dark', label: 'Dark', mod: '\u{1F3FF}', swatch: '#543522' },
];

interface EmojiEntry {
  char: string;
  name: string;
  toneable?: boolean;
}

const EMOJI_CATEGORIES: { id: string; label: string; items: EmojiEntry[] }[] = [
  {
    id: 'smileys',
    label: 'Smileys',
    items: [
      { char: '😀', name: 'grinning happy smile' },
      { char: '😄', name: 'smile joy laugh' },
      { char: '😁', name: 'beam grin' },
      { char: '😂', name: 'laugh tears lol' },
      { char: '🤣', name: 'rofl laughing floor' },
      { char: '😊', name: 'blush warm smile' },
      { char: '😍', name: 'heart eyes love' },
      { char: '🥰', name: 'smiling hearts adore love' },
      { char: '😘', name: 'kiss blow heart' },
      { char: '😎', name: 'cool sunglasses' },
      { char: '🤩', name: 'star struck excited' },
      { char: '🥳', name: 'party celebrate birthday' },
      { char: '😉', name: 'wink playful' },
      { char: '🤔', name: 'thinking hmm curious' },
      { char: '😮', name: 'surprised wow oh' },
      { char: '😲', name: 'astonished shock' },
      { char: '😭', name: 'crying sad tears' },
      { char: '🥺', name: 'pleading cute puppy' },
      { char: '😴', name: 'sleepy tired' },
      { char: '🤯', name: 'mind blown shock' },
      { char: '🤗', name: 'hug warm' },
      { char: '🤭', name: 'giggle oops' },
      { char: '😌', name: 'relieved peaceful' },
      { char: '😏', name: 'smirk' },
    ],
  },
  {
    id: 'gestures',
    label: 'Gestures',
    items: [
      { char: '👍', name: 'thumbs up yes good', toneable: true },
      { char: '👎', name: 'thumbs down no', toneable: true },
      { char: '👏', name: 'clap bravo applause', toneable: true },
      { char: '🙌', name: 'raised hands hooray', toneable: true },
      { char: '👋', name: 'wave hello bye', toneable: true },
      { char: '🤝', name: 'handshake agree' },
      { char: '🙏', name: 'please thanks pray', toneable: true },
      { char: '✌️', name: 'peace victory', toneable: true },
      { char: '🤞', name: 'fingers crossed luck', toneable: true },
      { char: '🫶', name: 'heart hands love', toneable: true },
      { char: '👌', name: 'ok nice', toneable: true },
      { char: '💪', name: 'strong muscle flex', toneable: true },
      { char: '🤙', name: 'call shaka chill', toneable: true },
      { char: '🫡', name: 'salute respect' },
    ],
  },
  {
    id: 'hearts',
    label: 'Hearts',
    items: [
      { char: '❤️', name: 'red heart love' },
      { char: '🧡', name: 'orange heart' },
      { char: '💛', name: 'yellow heart' },
      { char: '💚', name: 'green heart' },
      { char: '💙', name: 'blue heart' },
      { char: '💜', name: 'purple heart' },
      { char: '🖤', name: 'black heart' },
      { char: '💖', name: 'sparkling heart' },
      { char: '💗', name: 'growing heart' },
      { char: '💓', name: 'beating heart' },
      { char: '💞', name: 'revolving hearts' },
      { char: '💕', name: 'two hearts' },
      { char: '💘', name: 'cupid arrow heart' },
      { char: '💋', name: 'kiss mark' },
    ],
  },
  {
    id: 'celebration',
    label: 'Party',
    items: [
      { char: '🎉', name: 'party popper confetti' },
      { char: '🎊', name: 'confetti ball celebrate' },
      { char: '🔥', name: 'fire lit hot' },
      { char: '✨', name: 'sparkles magic shine' },
      { char: '⭐', name: 'star favorite' },
      { char: '🌟', name: 'glowing star' },
      { char: '💯', name: 'hundred perfect' },
      { char: '🏆', name: 'trophy win champion' },
      { char: '👑', name: 'crown royal king queen' },
      { char: '🎈', name: 'balloon party' },
      { char: '🎁', name: 'gift present' },
      { char: '🥂', name: 'cheers toast champagne' },
    ],
  },
  {
    id: 'activities',
    label: 'Movies & Games',
    items: [
      { char: '🍿', name: 'popcorn movie snack' },
      { char: '🎬', name: 'clapperboard cinema movie' },
      { char: '🎮', name: 'game controller play' },
      { char: '🎧', name: 'headphones music listen' },
      { char: '🎵', name: 'music note song' },
      { char: '🎶', name: 'notes melody' },
      { char: '🎤', name: 'microphone sing' },
      { char: '🃏', name: 'card joker prisma uno' },
      { char: '🎲', name: 'dice board game' },
      { char: '🎨', name: 'art palette draw pictionary' },
      { char: '🎭', name: 'drama theater charades' },
      { char: '🌙', name: 'moon night cozy' },
      { char: '🚀', name: 'rocket space launch' },
    ],
  },
  {
    id: 'food',
    label: 'Snacks',
    items: [
      { char: '🍕', name: 'pizza slice' },
      { char: '🍔', name: 'burger' },
      { char: '🍟', name: 'fries' },
      { char: '🍩', name: 'donut' },
      { char: '🍪', name: 'cookie' },
      { char: '🍫', name: 'chocolate' },
      { char: '🍦', name: 'ice cream' },
      { char: '☕', name: 'coffee cocoa warm' },
      { char: '🧋', name: 'boba bubble tea' },
      { char: '🍓', name: 'strawberry' },
    ],
  },
];

const STICKERS = [
  { id: 'svg:popcorn', label: 'Movie Popcorn', icon: 'popcorn' },
  { id: 'svg:heart', label: 'Cozy Heart', icon: 'heart' },
  { id: 'svg:star', label: 'Starlight', icon: 'star' },
  { id: 'svg:award', label: 'Bravo', icon: 'award' },
  { id: 'svg:rocket', label: 'To The Moon', icon: 'rocket' },
  { id: 'svg:music', label: 'Good Vibes', icon: 'music' },
];

function applySkinTone(entry: EmojiEntry, mod: string): string {
  if (!entry.toneable || !mod) return entry.char;
  // Remove variation selector FE0F when appending skin tone modifier
  return `${entry.char.replace(/\uFE0F/g, '')}${mod}`;
}

export function EmojiGifPicker({
  onSelectEmoji,
  onSelectGif,
  onSelectSticker,
  onClose,
}: {
  onSelectEmoji: (emoji: string) => void;
  onSelectGif: (gif: GifItem) => void;
  onSelectSticker: (stickerId: string, label: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'emoji' | 'gif' | 'stickers'>('emoji');
  const [category, setCategory] = useState<string>('smileys');
  const [query, setQuery] = useState('');
  const [skinTone, setSkinTone] = useState(SKIN_TONES[0]);
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      return raw ? (JSON.parse(raw) as string[]).slice(0, 16) : [];
    } catch {
      return [];
    }
  });

  // GIF provider state
  const [gifQuery, setGifQuery] = useState('');
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [gifConfigured, setGifConfigured] = useState(true);
  const [gifNotice, setGifNotice] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== 'gif') return;
    setGifLoading(true);
    setGifNotice(null);
    void fetchTrendingGifs()
      .then((res) => {
        setGifConfigured(res.configured);
        setGifs(res.items);
        if (!res.configured) setGifNotice(res.message || 'GIF provider is not configured.');
        else if (res.error) setGifNotice(res.error);
      })
      .catch(() => setGifNotice('Unable to reach GIF service right now.'))
      .finally(() => setGifLoading(false));
  }, [tab]);

  function handleGifSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!gifQuery.trim()) return;
    setGifLoading(true);
    setGifNotice(null);
    void searchGifs(gifQuery.trim())
      .then((res) => {
        setGifConfigured(res.configured);
        setGifs(res.items);
        if (!res.configured) setGifNotice(res.message || 'GIF provider is not configured.');
        else if (res.items.length === 0) setGifNotice('No GIFs found for that search.');
      })
      .catch(() => setGifNotice('Search failed. Please try again.'))
      .finally(() => setGifLoading(false));
  }

  function pickEmoji(char: string) {
    onSelectEmoji(char);
    const next = [char, ...recent.filter((r) => r !== char)].slice(0, 16);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  }

  const filteredEmojis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return EMOJI_CATEGORIES.flatMap((c) => c.items).filter((item) =>
        item.name.toLowerCase().includes(q)
      );
    }
    if (category === 'recent') {
      return recent.map((char) => ({ char, name: 'recent' }));
    }
    return EMOJI_CATEGORIES.find((c) => c.id === category)?.items ?? [];
  }, [query, category, recent]);

  return (
    <div className="picker-popover surface-card animate-in" role="dialog" aria-label="Emoji, GIF, and sticker picker">
      <div className="picker-header">
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className={`btn btn-sm ${tab === 'emoji' ? 'btn-primary' : ''}`} onClick={() => setTab('emoji')}>
            <Smile size={13} /> Emoji
          </button>
          <button type="button" className={`btn btn-sm ${tab === 'gif' ? 'btn-primary' : ''}`} onClick={() => setTab('gif')}>
            <Film size={13} /> GIFs
          </button>
          <button type="button" className={`btn btn-sm ${tab === 'stickers' ? 'btn-primary' : ''}`} onClick={() => setTab('stickers')}>
            <Sparkles size={13} /> Stickers
          </button>
        </div>
        <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close picker" style={{ padding: '4px 7px', minHeight: 28 }}>
          <X size={13} />
        </button>
      </div>

      {tab === 'emoji' && (
        <div className="picker-body">
          <div style={{ position: 'relative' }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="input"
              style={{ padding: '6px 10px 6px 30px', fontSize: '0.82rem' }}
              placeholder="Search emojis (e.g., love, popcorn, laugh)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 3, overflowX: 'auto' }}>
              <button
                type="button"
                className={`btn btn-sm ${category === 'recent' && !query ? 'btn-primary' : ''}`}
                style={{ padding: '3px 7px', minHeight: 26, fontSize: '0.72rem' }}
                onClick={() => { setCategory('recent'); setQuery(''); }}
                title="Recently used"
              >
                <Clock size={12} />
              </button>
              {EMOJI_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`btn btn-sm ${category === cat.id && !query ? 'btn-primary' : ''}`}
                  style={{ padding: '3px 7px', minHeight: 26, fontSize: '0.71rem', whiteSpace: 'nowrap' }}
                  onClick={() => { setCategory(cat.id); setQuery(''); }}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }} title="Skin tone">
              {SKIN_TONES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  aria-label={`Skin tone ${st.label}`}
                  onClick={() => setSkinTone(st)}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    background: st.swatch,
                    border: skinTone.id === st.id ? '2px solid var(--text-primary)' : '1px solid rgba(255,255,255,0.2)',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="emoji-grid">
            {filteredEmojis.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: 14 }}>
                {category === 'recent' && !query ? 'No recently used emojis yet.' : 'No matching emojis.'}
              </div>
            ) : (
              filteredEmojis.map((entry, idx) => {
                const finalChar = applySkinTone(entry, skinTone.mod);
                return (
                  <button
                    key={`${finalChar}-${idx}`}
                    type="button"
                    className="emoji-cell"
                    title={entry.name}
                    aria-label={entry.name}
                    onClick={() => pickEmoji(finalChar)}
                  >
                    {finalChar}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'gif' && (
        <div className="picker-body">
          <form onSubmit={handleGifSearch} style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              placeholder="Search GIFs (via GIPHY)..."
              value={gifQuery}
              onChange={(e) => setGifQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-sm btn-primary">Search</button>
          </form>

          {gifLoading ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem', padding: 18 }}>Loading GIFs...</div>
          ) : !gifConfigured ? (
            <div className="surface-soft" style={{ padding: 12, fontSize: '0.79rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              <strong>Live GIF provider not configured yet.</strong>
              <p style={{ marginTop: 4, color: 'var(--text-muted)' }}>
                {gifNotice || 'Set Roomverse:GiphyApiKey in appsettings.json (or env Roomverse__GiphyApiKey) to enable real trending and searchable GIPHY GIFs.'}
              </p>
            </div>
          ) : gifNotice ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem', padding: 16 }}>{gifNotice}</div>
          ) : (
            <div className="gif-grid">
              {gifs.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="gif-cell"
                  title={g.title}
                  onClick={() => onSelectGif(g)}
                >
                  <img src={g.previewUrl} alt={g.title} loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'stickers' && (
        <div className="picker-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {STICKERS.map((s) => (
              <button
                key={s.id}
                type="button"
                className="btn btn-sm"
                style={{ justifyContent: 'flex-start', padding: '10px 12px' }}
                onClick={() => onSelectSticker(s.id, s.label)}
              >
                <IconGlyph name={s.icon} size={18} color="var(--accent)" />
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
