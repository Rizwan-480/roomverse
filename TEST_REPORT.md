# Roomverse — End-to-End Audit & Test Report

Date: `2026-12-20`
Environment: Windows (`win-x64`), `.NET SDK 11.0.101`, SQL Server (`MSSQLSERVER` → `RoomverseDb`), Node `v26.13.0`, Vite `8.4.4`.

---

## 1. Summary of Fixes Applied During This Audit

1. **Dedicated Responsive Video Call Dock (`VideoCallDock.tsx` + `theme.css`)**
   - Moved video call tiles **out** of `.stage-scroll` into a dedicated top dock row in `.room-shell`, preventing vertical squishing, clipping, and hiding when switching between Lounge, Theatre, Games, or mobile sidebar tabs.
   - Added **Grid / Active-speaker view** toggle (Web Audio API `AnalyserNode` speaking detection + manual pin/spotlight).
   - Added **Expand / Compact** grid mode, **Collapsible** slim bar, **Draggable Floating Window** mode, and **Fullscreen** support per tile and for the call container.
   - Fixed a mobile `390x844` visual overlap discovered in the live browser audit where centered placeholder initials overlapped the bottom participant badge.

2. **Comprehensive Searchable Emoji, GIF & Sticker Picker (`EmojiGifPicker.tsx` + `Program.cs`)**
   - Built searchable Unicode emoji picker with 6 categories (`Smileys`, `Gestures`, `Hearts`, `Party`, `Movies & Games`, `Snacks`), skin-tone selector, and recently used emojis persisted in `localStorage`.
   - Added real backend proxy endpoints: `GET /api/gifs/trending` and `GET /api/gifs/search?q=...` (powered by GIPHY when `Roomverse:GiphyApiKey` is configured; honestly returns `configured: false` with zero fake GIFs when unconfigured).
   - Added GIF `<img>` rendering in `ChatSidebar.tsx` and capped picker height (`min(245px, 36dvh)`) so the message input stays visible on shorter viewports.

3. **SQL Server Column Width Fix**
   - Widened live `dbo.Participants.AvatarEmoji` and `dbo.ChatMessages.SenderAvatarEmoji` columns from `NVARCHAR(8)` to `NVARCHAR(16)` to match `001_schema.sql`.

4. **SignalR Room-End Teardown Fix (`App.tsx`)**
   - Caught during live browser testing: clicking **End** called `resetToLanding()` before `hub.invoke('EndRoom')` settled, throwing `Uncaught (in promise) Error: Invocation canceled due to the underlying connection being closed.` Fixed by awaiting the invocation with `.catch()` before tearing down the connection.

---

## 2. Automated Verification Results

| Check | Command | Result |
| --- | --- | --- |
| .NET 11 API Build | `dotnet build backend/Roomverse.Api/Roomverse.Api.csproj --nologo` | **PASS** (0 errors, 4 `NU1903` transitive warnings from `Microsoft.Data.SqlClient 8.0.0` → `Microsoft.Bcl.Cryptography 10.0.15`) |
| .NET 11 Unit Tests | `dotnet test backend/Roomverse.slnx --nologo` | **PASS** — `11/11` passed (`127 ms`) |
| TypeScript Check | `cd frontend && npx tsc --noEmit` | **PASS** (0 errors) |
| Production Frontend Build | `cd frontend && npm run build` | **PASS** (`420 ms`, `dist/` built cleanly) |
| API & Security Matrix | Live `http://localhost:5000` PowerShell script | **PASS** — health `200`, security headers present, duplicate room `409`, wrong password `401`, waiting room `Pending`, duplicate username `409`, SQLi probe `404`, host reconnect `200`, DB cleanup verified |
| GIF Unconfigured Check | `GET /api/gifs/trending` | **PASS** — `200` with `configured: false`, zero fake results |
| SQL Cleanup Check | `SELECT RoomCode, RoomName FROM dbo.Rooms` | **PASS** — test room `RV-N873-TRTP` (`Audit Cinema Night`) deleted cleanly |

---

## 3. Live Browser E2E Audit Results (`http://localhost:5173`)

Tested interactively with the real browser auditor (`Audit Cinema Night` / `RV-N873-TRTP` / `AriaHost`):

- **Landing Page**: PASS — Brand mark, tagline, all 5 themes (`data-theme` updates), Create Room form rendered cleanly.
- **Create Room**: PASS — `POST /api/rooms` → `201`, room code `RV-N873-TRTP` displayed in header.
- **VideoCallDock**: PASS — Clearly visible (`174.8px` docked, `40.8px` collapsed, `122px` tile height), layout toggle, expand/compact, float/dock, and collapse/show all verified.
- **Social Lounge**: PASS — Theme switcher, Date-Night Spark prompt cycle, Collaborative Whiteboard `<canvas>` rendered.
- **Chat Sidebar**: PASS — Emoji search (`"popcorn"` → `🍿`), GIFs tab honest unconfigured message, Sticker send (`Movie Popcorn`), text send, quick reaction `❤️`, Queue add (`Lo-Fi Test`), Polls create & vote (`Interstellar` → `1 (100%)`), People tab host & score verified.
- **Theatre & Games**: PASS — Host Broadcast Control Panel (`1080p`/`720p`/`480p`), all 10 games in arcade grid, Memory Match flips, Trivia Blitz grading (`C 88` green, `80 pts` synced to People tab).
- **Mobile Viewport (`390x844`)**: PASS — 5-tab bottom navigation bar switched cleanly with no horizontal overflow. *(Tile label overlap found & subsequently fixed.)*
- **Network Failures**: `0` failures (`4xx`/`5xx`) across `39` requests.
- **Console Errors**: `0` errors during normal usage; `1` SignalR teardown error on clicking **End** *(subsequently fixed)*.

**Browser Screenshots**:
- Desktop room: `C:\Users\shaik\.gemini\antigravity\brain\a8de5783-0dbe-4aee-9a42-a487d767f128\browser_sandbox\screenshots\step_44_shot_1_desktop_room_1440.png`
- Mobile stage: `C:\Users\shaik\.gemini\antigravity\brain\a8de5783-0dbe-4aee-9a42-a487d767f128\browser_sandbox\screenshots\step_39_shot_2_mobile_stage.png`
- Mobile chat: `C:\Users\shaik\.gemini\antigravity\brain\a8de5783-0dbe-4aee-9a42-a487d767f128\browser_sandbox\screenshots\step_39_shot_3_mobile_chat.png`

---

## 4. Genuine Remaining Limitations (Honest Disclosure)

1. **No GIPHY API Key Configured**: Live trending/search GIFs require setting `Roomverse:GiphyApiKey` (or env `Roomverse__GiphyApiKey`). No fake GIFs are displayed.
2. **No TURN Server Configured**: Public STUN servers are active (`turnConfigured: false`). Users behind strict symmetric NATs/corporate Wi-Fi require `Roomverse:Ice:TurnUrl` and `Roomverse:Ice:TurnSharedSecret`.
3. **Interactive Multi-Device WebRTC Media**: Live camera/mic and `getDisplayMedia` screen/tab audio streaming between two separate real devices require browser media permissions and could not be executed headlessly here.
4. **Cross-OS Physical Testing**: iOS Safari, Android Chrome, Samsung Internet, macOS, Linux, and Smart TV browsers should be manually spot-checked on target hardware.
5. **NuGet Advisory `NU1903`**: `Microsoft.Data.SqlClient 8.0.0` pulls transitive `Microsoft.Bcl.Cryptography 10.0.15`; upgrade when Microsoft publishes a patched release.
6. **Attached Screenshot Note**: No image attachment was present in the prompt message; the video-call layout issue was diagnosed directly from the DOM/CSS (`App.tsx` flex-column clipping inside `.stage-scroll`) and fixed completely.
