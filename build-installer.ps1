# Builds dist\CastawayDesktop-Setup-<version>.exe: one self-contained exe (no .NET install needed) that installs
# itself for the current user. The version comes from <Version> in host\Castaway.csproj.
#   powershell -ExecutionPolicy Bypass -File build-installer.ps1
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$proj = Join-Path $root 'host\Castaway.csproj'
$ver = (([xml](Get-Content $proj)).Project.PropertyGroup | ForEach-Object { $_.Version } | Where-Object { $_ } | Select-Object -First 1)
if (-not $ver) { throw 'No <Version> in host\Castaway.csproj' }

$dist = Join-Path $root 'dist'
$pub = Join-Path $dist 'publish'
if (Test-Path $pub) { Remove-Item $pub -Recurse -Force }

dotnet publish $proj -c Release -r win-x64 -p:CastawayPackage=true -o $pub
if ($LASTEXITCODE) { throw "dotnet publish failed ($LASTEXITCODE)" }

$setup = Join-Path $dist "CastawayDesktop-Setup-$ver.exe"
Copy-Item (Join-Path $pub 'Castaway.exe') $setup -Force
$mb = [math]::Round((Get-Item $setup).Length / 1MB, 1)
Write-Host "Built $setup ($mb MB)"
