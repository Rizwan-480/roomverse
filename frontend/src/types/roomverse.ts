export type RoomTheme = 'cinema' | 'cozy' | 'neon' | 'rainy' | 'space';
export type RoomMode = 'Lounge' | 'Theatre' | 'Game';

export type GameKey =
  | 'prisma'
  | 'tictactoe'
  | 'truthordare'
  | 'wouldyourather'
  | 'neverhaveiever'
  | 'couplequiz'
  | 'trivia'
  | 'pictionary'
  | 'charades'
  | 'memory';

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

export interface PrismaCard {
  id: string;
  color: 'crimson' | 'amber' | 'emerald' | 'cobalt' | 'wild';
  value: string;
}

export interface PrismaState {
  gameType: 'prisma';
  phase: 'Playing' | 'RoundOver';
  topCard: PrismaCard;
  activeColor: 'crimson' | 'amber' | 'emerald' | 'cobalt';
  currentTurnParticipantId: string;
  direction: number;
  deckCount: number;
  pendingDrawCount: number;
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
  yourHand: PrismaCard[];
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
  totalCards: number;
  matchedIndices: number[];
  revealedSymbols: Record<number, string>;
  currentTurnId: string;
  currentTurnName: string;
  scores: Record<string, number>;
  isComplete: boolean;
  winnerName?: string | null;
  lastAction: string;
}

export interface PartyState {
  gameType: Exclude<GameKey, 'prisma' | 'tictactoe' | 'memory'>;
  promptId: number;
  category: string;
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

export interface ReactionOverlayItem {
  id: string;
  emoji: string;
  senderName: string;
}
