# Roomverse — Real-Time Social Watch-Party Lounge

Roomverse is a production-ready, real-time social watch-party website built for couples, friends, and small groups. **Zero registrations, zero logins, zero accounts** — spin up a glowing private room in seconds, share your screen with crisp audio, hop into simultaneous video calls, sketch together on a synced whiteboard, and launch **10 live server-authoritative multiplayer games**.

---

## Tech Stack
- **Backend**: .NET SDK `11.0.101`, ASP.NET Core Web API, SignalR (`/hubs/room`), Background Cleanup Worker
- **Database**: SQL Server with **pure ADO.NET** (`SqlConnection`, `SqlCommand`, `SqlDataReader`, parameterized queries, transactional stored procedures). **No Entity Framework / No ORM.**
- **Frontend**: React 19, TypeScript, Vite, handcrafted CSS design system with 5 synchronized themes (`Cinema Night`, `Cozy Date`, `Neon Arcade`, `Rainy Evening`, `Space Lounge`) & Web Audio API soundscapes/SFX
- **Real-Time Media**: WebRTC (`getDisplayMedia` for host screen share with system/tab audio where supported, `getUserMedia` with echo cancellation & noise suppression for group calls), STUN + optional HMAC-SHA1 ephemeral TURN credentials
- **CI/CD & DevOps**: GitHub Actions (`ci.yml`, `deploy-azure.yml`), multi-stage `Dockerfile`, `docker-compose.yml`

---

## Project Structure
```text
Roomverse/
├── database/
│   ├── 001_schema.sql              # 10 tables, PK/FK/CHECK constraints, case-insensitive UNIQUE indexes
│   ├── 002_stored_procedures.sql   # 12 transactional stored procedures (UPDLOCK, HOLDLOCK)
│   ├── 003_seed_prompts.sql        # 82 original prompts for party games & trivia
│   └── setup-db.ps1                # One-command SQL Server setup script
├── backend/
│   ├── Roomverse.slnx
│   ├── Roomverse.Core/             # Domain models, DTOs, PBKDF2-SHA256 & CSPRNG security helpers, validator
│   ├── Roomverse.Data/             # Pure ADO.NET SqlConnectionFactory & repositories
│   ├── Roomverse.Games/            # 10 server-authoritative game engines (incl. PRISMA/UNO-style)
│   ├── Roomverse.Api/              # ASP.NET Core API, SignalR RoomHub, RoomCleanupService
│   └── Roomverse.Tests/            # xUnit test suite
├── frontend/
│   └── src/
│       ├── api/client.ts           # Typed REST & SignalR client
│       ├── audio/soundEngine.ts    # Generative Web Audio ambient soundscapes & SFX
│       ├── components/             # LandingPage, TheatreView, GameArcade, PrismaCardSvg, WhiteboardPanel, ChatSidebar
│       ├── styles/theme.css        # 5-theme atmospheric glass design system
│       └── types/roomverse.ts      # Strict TypeScript interfaces
├── .github/workflows/              # CI build/test & Azure deployment pipelines
├── Dockerfile                      # Multi-stage production container
└── docker-compose.yml              # Local SQL Server + app stack
```

---

## Local Quickstart

### 1. Set Up SQL Server Database
Requires SQL Server (or LocalDB). From the repo root:
```powershell
powershell -ExecutionPolicy Bypass -File .\database\setup-db.ps1
```
For LocalDB instead of `MSSQLSERVER`:
```powershell
powershell -ExecutionPolicy Bypass -File .\database\setup-db.ps1 -ServerInstance "(localdb)\MSSQLLocalDB"
```

### 2. Run the .NET 11 Backend
```powershell
dotnet run --project .\backend\Roomverse.Api\Roomverse.Api.csproj --urls http://localhost:5000
```
Health check: `http://localhost:5000/api/health`

### 3. Run the React + TypeScript Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Open a second incognito window to test multi-participant rooms, waiting rooms, games, whiteboard sync, and chat!

### 4. Run Automated Tests
```powershell
dotnet test .\backend\Roomverse.slnx
cd frontend; npx tsc --noEmit; npm run build
```

---

## Security Highlights
- **Anonymous sessions only**: 256-bit CSPRNG tokens; only SHA-256 hashes are stored in SQL Server.
- **Optional room passwords**: PBKDF2-SHA256 (`100,000` iterations, 32-byte salt, constant-time comparison).
- **Duplicate prevention**: Case-insensitive global unique room names and per-room unique usernames enforced by SQL Server `UNIQUE` indexes and `UPDLOCK, HOLDLOCK` transactions.
- **Server-side authorization**: Every host action (approve/reject/kick/ban/mute/permit unmute/lock/theme/mode/screen share/launch game/end room) is verified against SQL Server on every call.
- **Host disconnect grace period**: Unexpected disconnect opens a 90-second reconnection window; explicit host leave/end or grace expiry disconnects everyone and cascades room deletion.
- **Rate limiting & headers**: Fixed-window rate limiters on room creation/joining, `nosniff`, `DENY` framing, strict `Referrer-Policy` & `Permissions-Policy`.

---

## WebRTC Architecture & Scaling Notes
- **Current topology**: Mesh P2P WebRTC (zero server media cost, ultra-low latency for couples & small groups up to ~8–10 simultaneous video senders).
- **TURN server**: Public Google STUN servers work for most home networks. For strict corporate/mobile NATs, configure `Roomverse:Ice:TurnUrl` and `Roomverse:Ice:TurnSharedSecret` (e.g., self-hosted `coturn` or Metered.ca/Cloudflare Calls TURN).
- **Large room scaling**: To support 15–100+ viewers per room, swap the host screen-share peer connections for an SFU (LiveKit or mediasoup) while keeping the exact same SignalR auth/room coordination layer.
- **DRM & permissions**: Uses browser-native `getDisplayMedia` exclusively. Never attempts to bypass DRM or browser screen-capture permissions.

---

## Azure Deployment & GitHub Student Developer Pack Costs
Optimized for the **$100/year Azure for Students** credit:

| Service | Tier | Est. Monthly Cost |
| --- | --- | --- |
| Azure App Service (Linux) | `F1` Free (dev) / `B1` Basic (always-on + WebSockets) | \$0 (`F1`) – ~\$13 (`B1`) |
| Azure SQL Database | Serverless General Purpose (auto-pause after 1 hr) | ~\$0 – \$5 (low usage) |
| TURN Server (optional) | Self-hosted `coturn` on B1s VM or free tier TURN | \$0 – ~\$8 |
| GitHub Actions CI/CD | Public/student free minutes | \$0 |

> **Tip**: Always enable **WebSockets** on Azure App Service (`Configuration → General settings → WebSockets: On`) so SignalR connects directly over WSS without falling back to long-polling.

### Known External Requirements
- **TURN credentials** (`TurnUrl`, `TurnSharedSecret`) are optional for local/LAN testing and must be supplied for production users behind restrictive symmetric NATs.
- **Azure deployment** requires OIDC repository variables (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_WEBAPP_NAME`).
- **Transitive warning note**: `Microsoft.Data.SqlClient 8.0.0` currently pulls `Microsoft.Bcl.Cryptography 10.0.15` (NuGet advisory `NU1903`). Upgrade `Microsoft.Data.SqlClient` once Microsoft ships a patched transitive dependency.
