# Authentication setup

The API uses ASP.NET Core Identity in PostgreSQL and short lived JWT bearer tokens (15 minutes by default). The React client keeps its access token in `sessionStorage` for the current tab, sends it in the `Authorization` header, and clears it at sign out or after a 401. A copied token remains usable until it expires; logout clears the browser session and does not revoke a token already copied elsewhere. Keep the lifetime short and use HTTPS outside local development.

The JWT role claim uses `ClaimTypes.Role`; the user identifier is the JWT `sub` claim. The only application roles initialized are `Admin` and `Sales Rep`. Sales records have no owner or assigned-representative field, so Sales Rep access is shared-data access. Both roles can use the sales workflow and view shared sales data. Customer DELETE requests are Admin-only archival operations: they retain related sales history, and Admins can restore a customer with `POST /api/customers/{id}/restore`. Admin-only physical DELETE operations apply to Leads, Products, Opportunities, Quotes, and Orders. Quote approval/rejection and `/api/users` are also Admin-only. Admins can create Sales Rep accounts through `POST /api/users/sales-reps`; there is no API for assigning Admin to another account.

## Configure development secrets

The API project has a `UserSecretsId` configured. Store development-only issuer, audience, signing key, and token-lifetime settings in User Secrets. From `SalesManagement.Api`, configure values locally and generate the signing key in memory rather than hardcoding it:

```powershell
dotnet user-secrets set "Jwt:Issuer" "SalesManagement.Api" --project .
dotnet user-secrets set "Jwt:Audience" "SalesManagement.Frontend" --project .
$jwtSigningKey = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
dotnet user-secrets set "Jwt:SigningKey" $jwtSigningKey --project .
Remove-Variable jwtSigningKey
dotnet user-secrets set "Jwt:AccessTokenMinutes" "15" --project .
```

The project already has User Secrets enabled. JWT settings and the Gemini key are stored there. Database credentials must also be supplied through development User Secrets or a protected environment variable; do not put connection strings or credentials in `appsettings.json`. A database credential that was previously stored in source configuration must be rotated before relying on this setup. Supply production values through a secret manager, and require HTTPS.

## Apply the schema and bootstrap the first Admin

Migration `20261014183432_AddIdentityAuthentication` only creates the ASP.NET Core Identity tables and indexes. It does not touch any sales table or sales record. The SQL can be reviewed with:

```powershell
dotnet ef migrations script AddOrders AddIdentityAuthentication --output (Join-Path $env:TEMP 'auth-migration.sql')
```

Migration state is environment-specific. Before applying any migration, verify the active `ConnectionStrings:DefaultConnection`, inspect that database's migration history, review the generated SQL, and take a verified backup. Do not assume that another developer or environment has the same migration state. Apply only after the target and migration effects have been reviewed and approved:

```powershell
dotnet ef database update
```

Then create the first Admin from an interactive console. Email is entered at the prompt and the password is typed without echo, so credentials are not passed as command-line arguments:

```powershell
dotnet run -- --bootstrap-admin
```

Choose a unique email and a strong password of at least 12 characters with upper and lower case letters, a digit, and a symbol. The command creates the two application roles idempotently, creates an Admin only when no account conflicts and no other Admin exists, and never changes an existing account's role or password. Rerunning it for the already created Admin makes no account changes.

Normal API startup requires valid JWT settings and does not run demo seeding or role bootstrap. Admins can add Sales Rep accounts using `POST /api/users/sales-reps` with a unique email and strong password. User management endpoints return generic account setup errors.

## Start and verify

```powershell
# terminal 1
dotnet run --project .\SalesManagement.Api

# terminal 2
cd .\frontend
npm run dev
```

Check the login screen, sign in, refresh the page in the same tab, and sign out. Test `GET /api/leads` without a token (401), with a malformed or expired token (401), and with a valid token. Test Sales Rep `DELETE /api/leads/1`, quote status approval, and `GET /api/users` (403); test the same authorized operations with an Admin. Verify orders still reject unapproved quotes and duplicate quote orders. API role checks remain authoritative if the UI is bypassed.
