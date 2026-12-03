# Updates Butcher Shop Orders to the latest version, then opens it again.
# Your orders (the data folder) and settings (.env) are never touched.
#   - A folder set up with git is updated with "git pull".
#   - Otherwise the latest version is downloaded from GitHub and copied over the program files.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # the download progress bar slows Windows PowerShell down a lot
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $root
$repo = 'aring87/online-order-management'
$branch = 'main'

function Show-Message($text, $icon = 'Information') {
    Add-Type -AssemblyName PresentationFramework
    [void][System.Windows.MessageBox]::Show($text, 'Butcher Shop Orders', 'OK', $icon)
}
function Step($text) { Write-Host "  $text" }

# Port from .env (default 3000), to check the program has really stopped.
$port = 3000
if (Test-Path "$root\.env") {
    $line = Get-Content "$root\.env" | Where-Object { $_ -match '^\s*PORT\s*=\s*(\d+)' } | Select-Object -First 1
    if ($line -and $line -match '(\d+)') { $port = [int]$Matches[1] }
}
function Test-Running {
    $client = New-Object System.Net.Sockets.TcpClient
    try { return $client.ConnectAsync('127.0.0.1', $port).Wait(500) -and $client.Connected }
    catch { return $false }
    finally { $client.Dispose() }
}

# The Start-menu shortcut for next time (the first update is usually started from update-windows.bat).
$link = "$([Environment]::GetFolderPath('Programs'))\Update Butcher Shop Orders.lnk"
if (-not (Test-Path $link)) {
    try {
        $s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
        $s.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
        $s.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$root\scripts\windows\update.ps1`""
        $s.WorkingDirectory = $root
        $s.IconLocation = "$root\public\icons\orders.ico,0"
        $s.Description = 'Update the Butcher Shop orders program to the latest version'
        $s.Save()
    } catch { }
}

Write-Host ''
Write-Host '  Updating Butcher Shop Orders. Your orders and settings are not touched.'
Write-Host ''

try {
    Step 'Stopping the program...'
    & "$PSScriptRoot\stop.ps1" -Quiet
    Start-Sleep -Seconds 1
    if (Test-Running) {
        Show-Message "The program is still running in a black window.`n`nClose that window, then run the update again." 'Warning'
        exit 1
    }

    if ((Test-Path "$root\.git") -and (Get-Command git -ErrorAction SilentlyContinue)) {
        Step 'Getting the latest version...'
        & git -C $root pull --ff-only origin $branch
        if ($LASTEXITCODE -ne 0) { throw "git couldn't update this folder. It may have changes of its own." }
    } else {
        Step 'Downloading the latest version...'
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $tmp = Join-Path $env:TEMP "butcher-orders-update-$(Get-Random)"
        New-Item -ItemType Directory -Path $tmp | Out-Null
        try {
            $zip = Join-Path $tmp 'latest.zip'
            Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$repo/archive/refs/heads/$branch.zip" -OutFile $zip
            Expand-Archive -Path $zip -DestinationPath $tmp
            $src = Get-ChildItem -Path $tmp -Directory | Select-Object -First 1
            if (-not $src) { throw 'The download was empty.' }
            Step 'Copying the new files...'
            # /E = with subfolders. The data folder, settings and installed packages are left alone.
            robocopy $src.FullName $root /E /NFL /NDL /NJH /NJS /NP /XD data node_modules .git /XF .env | Out-Null
            if ($LASTEXITCODE -ge 8) { throw "Copying the new files failed (robocopy code $LASTEXITCODE)." }
        } finally {
            if ($tmp.StartsWith($env:TEMP)) { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
        }
    }

    Step 'Installing what the new version needs...'
    $node = (Get-Command node -ErrorAction SilentlyContinue).Source
    if (-not $node -and (Test-Path "$env:ProgramFiles\nodejs\node.exe")) { $node = "$env:ProgramFiles\nodejs\node.exe" }
    if (-not $node) { throw 'Node.js is not installed on this computer.' }
    & (Join-Path (Split-Path $node) 'npm.cmd') install --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'Installing the new version''s packages failed.' }

    $what = ''
    try {
        $c = Invoke-RestMethod -UseBasicParsing -Uri "https://api.github.com/repos/$repo/commits/$branch"
        $what = "`n`nLatest change: " + ($c.commit.message -split "`n")[0]
    } catch { }

    Step 'Starting the program...'
    & "$PSScriptRoot\open.ps1"
    Show-Message "Updated to the latest version.$what`n`nYour orders and settings were not touched."
} catch {
    Show-Message "The update didn't finish:`n`n$($_.Exception.Message)`n`nYour orders are safe. The program will open again." 'Warning'
    & "$PSScriptRoot\open.ps1"
}
