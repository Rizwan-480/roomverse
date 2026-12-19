import type {
  IceConfigResponse,
  RoomLookupResponse,
  RoomTheme,
  SessionResponse,
} from '../types/roomverse';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchIceConfig(): Promise<IceConfigResponse> {
  const res = await fetch(`${API_BASE}/api/config/ice-servers`);
  return parseJsonOrThrow<IceConfigResponse>(res);
}

export async function lookupRoom(identifier: string): Promise<RoomLookupResponse> {
  const res = await fetch(`${API_BASE}/api/rooms/lookup/${encodeURIComponent(identifier.trim())}`);
  return parseJsonOrThrow<RoomLookupResponse>(res);
}

export async function createRoom(payload: {
  roomName: string;
  hostDisplayName: string;
  avatarColor: string;
  avatarEmoji: string;
  password?: string;
  theme: RoomTheme;
  waitingRoomEnabled: boolean;
  maxParticipants: number;
}): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<SessionResponse>(res);
}

export async function joinRoom(payload: {
  identifier: string;
  displayName: string;
  avatarColor: string;
  avatarEmoji: string;
  password?: string;
}): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE}/api/rooms/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<SessionResponse>(res);
}

export async function reconnectSession(sessionToken: string): Promise<SessionResponse> {
  const res = await fetch(`${API_BASE}/api/rooms/reconnect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionToken }),
  });
  return parseJsonOrThrow<SessionResponse>(res);
}

export function getHubUrl(): string {
  return `${API_BASE}/hubs/room`;
}

export interface GifItem {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
}

export interface GifSearchResponse {
  configured: boolean;
  provider: string;
  message?: string;
  error?: string;
  items: GifItem[];
}

export async function fetchTrendingGifs(): Promise<GifSearchResponse> {
  const res = await fetch(`${API_BASE}/api/gifs/trending`);
  return parseJsonOrThrow<GifSearchResponse>(res);
}

export async function searchGifs(query: string): Promise<GifSearchResponse> {
  const res = await fetch(`${API_BASE}/api/gifs/search?q=${encodeURIComponent(query.trim())}`);
  return parseJsonOrThrow<GifSearchResponse>(res);
}
