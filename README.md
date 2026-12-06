# SalesFlow

SalesFlow is a sales-management application with a React frontend and an ASP.NET Core API. The codebase includes lead, customer, product, opportunity, quote, and order workflows, sales reporting, Identity/JWT authentication, and a Gemini-backed assistant.

## Technology

- React 19 and Vite
- .NET 10 Web API
- Entity Framework Core 10 with Npgsql
- PostgreSQL
- ASP.NET Core Identity and JWT bearer authentication
- Google Gemini through the backend API

## Repository layout

- `frontend/` — React application, assets, styles, and frontend tooling
- `SalesManagement.Api/Controllers/` — API controllers
- `SalesManagement.Api/Data/` — EF Core context, entities, and Identity setup
- `SalesManagement.Api/Migrations/` — versioned EF Core schema migrations
- `SalesManagement.Api/Services/` — authentication and assistant services
- `AUTHENTICATION.md` — authentication setup and operational notes

## Prerequisites

- .NET 10 SDK
- Node.js and npm versions supported by the Vite version in `frontend/package.json`
- PostgreSQL compatible with the Npgsql provider (the current development setup uses PostgreSQL 18)
- EF Core CLI (`dotnet tool install --global dotnet-ef --version 10.0.12`) for migration inspection and management

## Local configuration

The API reads `ConnectionStrings:DefaultConnection` through ASP.NET Core configuration. The checked-in `appsettings.json` files contain safe logging/host settings only. The local launch profiles use the `Development` environment, where ASP.NET Core User Secrets are loaded. Keep connection strings, JWT signing keys, and Gemini credentials out of source files and frontend environment variables.

The API project already has a `UserSecretsId`. From the repository root, supply development values locally (initialize User Secrets only when setting up a project copy without an ID):

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "<local PostgreSQL connection string>" --project .\SalesManagement.Api
dotnet user-secrets set "Jwt:Issuer" "<issuer>" --project .\SalesManagement.Api
dotnet user-secrets set "Jwt:Audience" "<audience>" --project .\SalesManagement.Api
dotnet user-secrets set "Jwt:SigningKey" "<random key of at least 32 UTF-8 bytes>" --project .\SalesManagement.Api
dotnet user-secrets set "Jwt:AccessTokenMinutes" "15" --project .\SalesManagement.Api
dotnet user-secrets set "Gemini:ApiKey" "<Gemini API key>" --project .\SalesManagement.Api
```

The placeholders above are not credentials. Avoid putting real values in shared command logs or shell history. For non-development hosting, provide equivalent settings through a protected environment or secret manager; ASP.NET Core environment-variable names use double underscores, for example `ConnectionStrings__DefaultConnection` and `Jwt__SigningKey`. `VITE_*` values are bundled into browser code and must never contain secrets. The frontend's `.env.local` is local-only.

The API requires JWT issuer, audience, signing key, and access-token lifetime configuration. Gemini settings are backend-only; the API key is read as `Gemini:ApiKey`, with optional model settings. See `AUTHENTICATION.md` for account setup and role details.

## Restore, build, and run

```powershell
dotnet restore .\SalesManagement.Api\SalesManagement.Api.csproj
dotnet run --project .\SalesManagement.Api --launch-profile http
```

In another terminal:

```powershell
cd .\frontend
npm ci
npm run dev
```

The launch profile configures the API for local Development on `http://localhost:5213`; Vite normally serves the frontend on `http://localhost:5173`. Check local API URL settings if your ports differ.

Build and lint commands:

```powershell
dotnet build .\SalesManagement.Api\SalesManagement.Api.csproj -c Release
cd .\frontend
npm run lint
npm run build
```

## Database migrations

EF Core migration source and snapshots are kept in `SalesManagement.Api/Migrations/`. Inspect the configured target and migration history before any schema update:

```powershell
cd .\SalesManagement.Api
$oldEnvironment = $env:ASPNETCORE_ENVIRONMENT
try {
  $env:ASPNETCORE_ENVIRONMENT = 'Development'
  dotnet ef migrations list --configuration Release
  dotnet ef migrations script --idempotent --configuration Release --output (Join-Path $env:TEMP 'migration-review.sql')
} finally {
  if ($oldEnvironment) { $env:ASPNETCORE_ENVIRONMENT = $oldEnvironment }
  else { Remove-Item Env:ASPNETCORE_ENVIRONMENT -ErrorAction SilentlyContinue }
}
```

Review the generated SQL and take and verify a database backup before applying migrations. `dotnet ef database update` changes the configured database; run it only after confirming the target, reviewing the effects, and obtaining the required approval. The `auth-build/` directory and `SalesManagement.Api/auth-migration.sql` are generated artifacts; EF migration source is authoritative.

## Authentication and roles

ASP.NET Core Identity stores users and password hashes in PostgreSQL. The API issues short-lived JWT bearer tokens. The application roles are `Admin` and `Sales Rep`; User Management and privileged operations are enforced by the API. The initial Admin bootstrap is an interactive local command:

```powershell
cd .\SalesManagement.Api
dotnet run -- --bootstrap-admin
```

It prompts for credentials and does not require hardcoded accounts. Review `AUTHENTICATION.md` before setting up accounts or changing security configuration.

## Security and repository hygiene

- User Secrets are local to the developer profile and are not committed.
- Do not commit `.env.local`, real credentials, JWTs, certificates/private keys, logs, database files, or backups.
- Keep production secrets in a managed secret store and use HTTPS outside local development.
- The repository ignore rules preserve safe base and environment configuration templates; review any configuration file before committing it.
- Database backups belong outside the source repository.
