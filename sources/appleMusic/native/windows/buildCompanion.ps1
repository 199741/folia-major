param()
$ErrorActionPreference = 'Stop'

# Build on Windows with the installed .NET SDK first. Visual Studio MSBuild remains
# a fallback for machines that do not have the dotnet CLI on PATH.
if ($env:OS -ne 'Windows_NT') { throw 'Build this companion on Windows.' }

$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../../..'))
$outputDirectory = Join-Path $repositoryRoot 'build/apple-music-native/windows'
$project = Join-Path $PSScriptRoot 'FoliaAppleMusicCompanion.csproj'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null

$buildArguments = @(
    $project
    '/restore'
    '/p:Configuration=Release'
    '/p:RestoreSources=https://api.nuget.org/v3/index.json'
    "/p:OutputPath=$outputDirectory/"
    '/nologo'
)

$dotnet = Get-Command dotnet -ErrorAction SilentlyContinue
if ($dotnet) {
    Write-Host "[apple-music] Building with .NET SDK MSBuild: $($dotnet.Source)"
    & $dotnet.Source msbuild @buildArguments
} else {
    $msbuild = Get-Command msbuild -ErrorAction SilentlyContinue
    if ($msbuild) {
        Write-Host "[apple-music] Building with Visual Studio MSBuild: $($msbuild.Source)"
        & $msbuild.Source @buildArguments
    } else {
        $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/Installer/vswhere.exe'
        if (-not (Test-Path $vswhere)) {
            throw 'Install the .NET SDK or Visual Studio Build Tools with .NET desktop build tools and .NET Framework 4.8 targeting pack.'
        }
        $resolved = & $vswhere -latest -products '*' -requires Microsoft.Component.MSBuild -find 'MSBuild/**/Bin/MSBuild.exe' | Select-Object -First 1
        if (-not $resolved) { throw 'MSBuild was not found.' }
        Write-Host "[apple-music] Building with Visual Studio MSBuild: $resolved"
        & $resolved @buildArguments
    }
}

if ($LASTEXITCODE -ne 0) { throw "Apple Music companion build failed with exit code $LASTEXITCODE." }
Write-Output (Join-Path $outputDirectory 'FoliaAppleMusicCompanion.exe')
