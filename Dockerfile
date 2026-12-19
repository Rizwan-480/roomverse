# ============================================================================
# Stage 1: Build React + TypeScript Frontend
# ============================================================================
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ============================================================================
# Stage 2: Build & Publish .NET 11 ASP.NET Core Backend
# ============================================================================
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS backend-build
WORKDIR /src
COPY backend/Roomverse.slnx backend/
COPY backend/Roomverse.Core/ backend/Roomverse.Core/
COPY backend/Roomverse.Data/ backend/Roomverse.Data/
COPY backend/Roomverse.Games/ backend/Roomverse.Games/
COPY backend/Roomverse.Api/ backend/Roomverse.Api/
COPY backend/Roomverse.Tests/ backend/Roomverse.Tests/

RUN dotnet restore backend/Roomverse.Api/Roomverse.Api.csproj
RUN dotnet publish backend/Roomverse.Api/Roomverse.Api.csproj -c Release -o /app/publish --no-restore

# Embed compiled React SPA inside ASP.NET Core wwwroot
COPY --from=frontend-build /app/frontend/dist /app/publish/wwwroot

# ============================================================================
# Stage 3: Minimal Production Runtime
# ============================================================================
FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime
WORKDIR /app
COPY --from=backend-build /app/publish ./

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

ENTRYPOINT ["dotnet", "Roomverse.Api.dll"]
