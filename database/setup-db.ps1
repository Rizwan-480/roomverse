<#
.SYNOPSIS
    Sets up the Roomverse SQL Server database (schema, stored procedures, and seed data).
.PARAMETER ServerInstance
    SQL Server instance name. Defaults to "localhost" (works with MSSQLSERVER).
    Use "(localdb)\MSSQLLocalDB" if using SQL Server LocalDB.
.PARAMETER DatabaseName
    Target database name. Defaults to "RoomverseDb".
#>
param(
    [string]$ServerInstance = "localhost",
    [string]$DatabaseName = "RoomverseDb"
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host " Roomverse Database Setup ($ServerInstance / $DatabaseName)" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

$CreateDbSql = "IF DB_ID(N'$DatabaseName') IS NULL CREATE DATABASE [$DatabaseName];"
sqlcmd -S $ServerInstance -E -C -b -Q $CreateDbSql

foreach ($File in @("001_schema.sql", "002_stored_procedures.sql", "003_seed_prompts.sql")) {
    $FullPath = Join-Path $ScriptDir $File
    Write-Host "Running $File..." -ForegroundColor Yellow
    sqlcmd -S $ServerInstance -d $DatabaseName -E -C -b -i $FullPath
}

Write-Host "Roomverse database setup completed successfully!" -ForegroundColor Green
