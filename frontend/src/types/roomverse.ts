export type RoomTheme = 'cinema' | 'cozy' | 'neon' | 'rainy' | 'space';
export type RoomMode = 'Lounge' | 'Theatre' | 'Game';

export type GameKey =
  | 'uno'
  | 'tictactoe'
  | 'truthordare'
  | 'wouldyourather'
  | 'neverhaveiever'
  | 'couplequiz'
  | 'friendship'
  | 'trivia'
  | 'song'
  | 'pictionary'
  | 'charades'
  | 'memory'
  | 'reaction'
  | 'story';

export interface RoomSummary {
  roomId: string;
  roomName: string;
  roomCode: string;
  inviteToken: string;
  hasPassword: boolean;
  theme: RoomTheme;
  currentMode: RoomMode;
  activeGameType?: GameKey | null;
  waitingRoomEnabled: boolean;
  isLocked: boolean;
  isScreenSharing: boolean;
  maxParticipants: number;
  status: 'Active' | 'HostReconnecting' | 'Closing';
  graceExpiresAtUtc?: string | null;
}

export interface Participant {
  participantId: string;
  displayName: string;
  avatarColor: string;
  avatarEmoji: string;
  isHost: boolean;
  status: 'Approved' | 'Pending' | 'Rejected' | 'Kicked' | 'Banned' | 'Left';
  isMutedByHost: boolean;
  canUnmute: boolean;
  isConnected: boolean;
  score: number;
}

export interface ChatMessage {
  messageId: string;
  roomId: string;
  participantId?: string | null;
  senderName: string;
  senderAvatarColor: string;
  senderAvatarEmoji: string;
  messageType: 'Text' | 'Sticker' | 'Gif' | 'Gift' | 'System' | 'Surprise';
  content: string;
  mediaRef?: string | null;
  replyToMessageId?: string | null;
  replyToSnippet?: string | null;
  reactions: Record<string, string[]>;
  isRevealed: boolean;
  createdAtUtc: string;
}

export interface PlaylistItem {
  itemId: string;
  roomId: string;
  title: string;
  mediaUrl: string;
  mediaKind: 'youtube' | 'audio' | 'video' | 'link';
  addedByParticipantId: string;
  addedByName: string;
  votes: number;
  sortOrder: number;
  isCurrent: boolean;
  createdAtUtc: string;
}

export interface Poll {
  pollId: string;
  roomId: string;
  question: string;
  options: string[];
  voteCounts: number[];
  createdByParticipantId: string;
  createdByName: string;
  isClosed: boolean;
  createdAtUtc: string;
}

export interface SessionResponse {
  sessionToken: string;
  room: RoomSummary;
  participant: Participant;
  participants: Participant[];
  pendingParticipants: Participant[];
  recentMessages: ChatMessage[];
  playlist: PlaylistItem[];
  polls: Poll[];
}

export interface RoomLookupResponse {
  roomId: string;
  roomName: string;
  roomCode: string;
  hasPassword: boolean;
  waitingRoomEnabled: boolean;
  isLocked: boolean;
  theme: RoomTheme;
  activeParticipantCount: number;
  maxParticipants: number;
  status: string;
}

export interface IceServerConfig {
  urls: string[];
  username?: string;
  credential?: string;
}

export interface IceConfigResponse {
  iceServers: IceServerConfig[];
  turnConfigured: boolean;
  architectureNote: string;
}

export interface DrawStroke {
  id: string;
  color: string;
  width: number;
  isEraser: boolean;
  points: number[][];
  drawerName: string;
}

export interface UnoCard {
  id: string;
  color: 'red' | 'yellow' | 'green' | 'blue' | 'wild';
  value: string;
}

export interface UnoState {
  gameType: 'uno';
  phase: 'Playing' | 'RoundOver';
  topCard: UnoCard;
  activeColor: 'red' | 'yellow' | 'green' | 'blue';
  currentTurnParticipantId: string;
  direction: number;
  deckCount: number;
  discardCount: number;
  pendingDrawCount: number;
  hasDrawnThisTurn: boolean;
  drawnCardId?: string | null;
  canChallengeWild4: boolean;
  wild4AttackerId?: string | null;
  wild4VictimId?: string | null;
  lastAction?: string | null;
  winnerParticipantId?: string | null;
  winnerName?: string | null;
  winningPoints: number;
  players: {
    participantId: string;
    displayName: string;
    cardCount: number;
    saidUno: boolean;
    score: number;
  }[];
  yourHand: UnoCard[];
}

export interface TicTacToeState {
  gameType: 'tictactoe';
  board: (string | null)[];
  playerXId: string;
  playerXName: string;
  playerOId: string;
  playerOName: string;
  currentTurnId: string;
  winnerSymbol?: string | null;
  winnerId?: string | null;
  winnerName?: string | null;
  winningLine?: number[] | null;
  isDraw: boolean;
}

export interface MemoryState {
  gameType: 'memory';
  generation: number;
  totalCards: number;
  matchedPairs: number;
  totalPairs: number;
  moves: number;
  matchedIndices: number[];
  revealedSymbols: Record<number, string>;
  currentTurnId: string;
  currentTurnName: string;
  scores: Record<string, number>;
  isComplete: boolean;
  winnerName?: string | null;
  isTie: boolean;
  lastAction: string;
}

export interface ReactionState {
  gameType: 'reaction';
  phase: 'Idle' | 'Waiting' | 'Go' | 'Complete';
  round: number;
  generation: number;
  results: {
    participantId: string;
    displayName: string;
    reactionMs: number;
    falseStart: boolean;
  }[];
  winnerName?: string | null;
  winnerMs?: number | null;
  scores: Record<string, number>;
  lastAction: string;
}

export interface StoryState {
  gameType: 'story';
  starter: string;
  lines: {
    authorName: string;
    text: string;
    createdAtUtc: string;
  }[];
  currentTurnId: string;
  currentTurnName: string;
  roundCount: number;
  lastAction: string;
}

export interface PartyState {
  gameType: Exclude<GameKey, 'uno' | 'tictactoe' | 'memory' | 'reaction' | 'story'>;
  promptId: number;
  roundNumber: number;
  remainingUniquePrompts: number;
  category: string;
  difficulty?: string;
  categoryFilter?: string;
  difficultyFilter?: string;
  availableCategories?: string[];
  todPhase?: 'Choosing' | 'Active';
  todChoice?: 'truth' | 'dare' | null;
  players?: {
    participantId: string;
    displayName: string;
    score: number;
    completed: number;
    skipped: number;
  }[];
  promptText: string;
  secretLength: number;
  optionA?: string | null;
  optionB?: string | null;
  choices: string[];
  correctAnswerIndex?: number | null;
  actorId: string;
  actorName: string;
  isYouActor: boolean;
  isRevealed: boolean;
  answeredCount: number;
  totalPlayers: number;
  yourAnswer?: string | null;
  votesBreakdown: Record<string, number>;
  namedAnswers: Record<string, string>;
  compatibilityPercent?: number | null;
  roundWinnerName?: string | null;
  scores: Record<string, number>;
  lastAction: string;
}

export interface RoomChallenge {
  id: string;
  title: string;
  description: string;
  category: 'couple' | 'group' | 'surprise';
  points: number;
  createdBy: string;
  createdAtUtc: string;
  completedBy: string[];
}

export interface ScheduledSecretInfo {
  messageId: string;
  revealAtUtc: string;
  senderName: string;
}

export interface DateNightActivity {
  id: string;
  title: string;
  description: string;
  suggestedTheme: RoomTheme;
  selectedBy: string;
}

export interface RouletteSpinEvent {
  pool?: GameKey[];
  pickedIndex?: number;
  pickedGame: GameKey;
  spinDegrees: number;
  spunBy: string;
  autoLaunchMs?: number;
}

export interface CelebrationEvent {
  title: string;
  subtitle: string;
}

export interface ReactionOverlayItem {
  id: string;
  emoji: string;
  senderName: string;
}
