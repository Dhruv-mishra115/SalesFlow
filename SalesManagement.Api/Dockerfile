FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["SalesManagement.Api.csproj", "./"]
RUN dotnet restore "SalesManagement.Api.csproj"

COPY . .
RUN dotnet publish "SalesManagement.Api.csproj" \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    && rm -f /app/publish/appsettings.Development.json

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

ENTRYPOINT ["dotnet", "SalesManagement.Api.dll"]
