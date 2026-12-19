# Roomverse — End-to-End Audit Checklist

Last verified: `2026-12-20` (local environment: `.NET SDK 11.0.101`, `MSSQLSERVER`, Vite `8.4.4`, `http://localhost:5000` & `http://localhost:5173`).

Legend: `[x]` Verified working | `[~]` Partially verified / requires external key or physical hardware | `[ ]` Not yet interactively tested

## Rooms, Auth & Security
- [x] Create room with unique name, secure room code (`RV-XXXX-XXXX`), and invite token (`POST /api/rooms` → `201`)
- [x] Duplicate room name prevention (case-insensitive, SQL `UNIQUE` + `UPDLOCK, HOLDLOCK` → `409 Conflict`)
- [x] Join room by room code, name, or invite token (`POST /api/rooms/join`)
- [x] Duplicate username prevention within same room (case-insensitive → `409 Conflict`)
- [x] Optional room password (PBKDF2-SHA256 hashed, wrong password → `401 Unauthorized`)
- [x] Waiting room approval flow (`Status: Pending` returned on join)
- [x] Anonymous session reconnection (`POST /api/rooms/reconnect` → `200`, restores pending count)
- [x] SQL injection probe on join identifier (`' OR 1=1 --` → `404`, parameterized stored procedure)
- [x] Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`)
- [x] Host explicitly ends room → room deleted from SQL Server (`dbo.Rooms` verified via `sqlcmd`)
- [x] Uncaught SignalR teardown error on clicking **End** fixed (`await`/`catch` before `resetToLanding()`)

## Video Call Dock & Layout
- [x] Dedicated responsive `VideoCallDock` placed outside `.stage-scroll` (accessible across Lounge, Theatre, Chat, and Games)
- [x] Grid / Active-speaker view toggle verified in browser
- [x] Expand / Compact toggle verified in browser
- [x] Draggable floating window mode & Dock back verified in browser
- [x] Collapse / Show toggle verified in browser
- [x] Mobile tile label overlap on `390x844` fixed (removed duplicate centered initials behind footer badge)
- [~] Live camera/microphone streaming & active-speaker audio analysis between 2 physical devices (requires user camera/mic permissions)

## Real-Time Theatre & Screen Sharing
- [x] Theatre Host Broadcast Control Panel (`Start Screen Share`, `1080p`/`720p`/`480p`, `Auto-tuned for connection`, `Standby` stage) verified in browser
- [x] Feature detection hides unsupported capture/PiP/fullscreen controls
- [~] Actual screen/tab sharing with system audio & viewer auto-redirect across two real browser windows (requires user `getDisplayMedia` prompt)
- [~] TURN relay for strict symmetric NATs (STUN configured; TURN requires `Roomverse:Ice:TurnUrl` and `TurnSharedSecret`)

## Multiplayer Games & Activities
- [x] All 10 games listed in Game Arcade grid (`PRISMA Cards`, `Tic-Tac-Toe`, `Truth or Dare`, `Would You Rather`, `Never Have I Ever`, `Couple Quiz`, `Trivia Blitz`, `Pictionary`, `Charades`, `Memory Match`)
- [x] PRISMA Cards, Tic-Tac-Toe, Pictionary secret-word hiding, input validator & crypto covered by xUnit (`11/11 passed`)
- [x] Memory Match launched & card flips verified in real browser
- [x] Trivia Blitz launched, answer graded green, score updated in both game and People tab (`80 pts`)
- [x] Collaborative Whiteboard `<canvas>` rendered with color, brush, eraser, undo, clear, and PNG export controls
- [x] Date-Night Spark prompt switcher verified in browser

## Chat, Emoji, GIFs, Stickers, Queue & Polls
- [x] Searchable Unicode Emoji Picker (`EmojiGifPicker`) with categories, skin tones, and `localStorage` recent emojis verified in browser
- [x] Picker layout fix: capped height (`min(245px, 36dvh)`) and `overflow: hidden` keeps chat input pinned on short desktop heights
- [x] Live GIPHY backend proxy endpoints (`/api/gifs/trending`, `/api/gifs/search`) return honest `configured: false` when `GiphyApiKey` is empty (zero fake GIFs)
- [~] Live GIF search results (requires setting `Roomverse:GiphyApiKey` or env `Roomverse__GiphyApiKey`)
- [x] Handcrafted SVG Stickers tab verified (sent `Movie Popcorn` sticker)
- [x] Real-time chat message send & quick reaction verified in browser
- [x] Shared Playlist Queue add item verified in browser
- [x] Live Polls create & vote verified in browser (`0%` → `100%`)
- [x] People tab lists Host, score, and online status

## Branding, Icons & Cross-Platform Compatibility
- [x] Name **Roomverse** & tagline *"Different places. One universe."* verified on landing & workspace
- [x] Zero UI emojis (automated scan confirms only user-generated chat reaction emojis in `ChatSidebar.tsx`)
- [x] PWA manifest, service worker, offline fallback, favicon, splash screen implemented
- [x] Responsive desktop (`1440x900`) and mobile (`390x844`) 5-tab bottom nav (`Stage`, `Chat`, `Queue`, `Polls`, `People`) verified in real browser
- [~] Physical testing on iOS Safari, Android Chrome, Samsung Internet, macOS, Linux, and Smart TVs (not available in this environment)
