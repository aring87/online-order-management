# Stops the Butcher Shop Orders program if it's running in the background (and the demo, if it's open).
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$server = "$root\src\server.js".ToLower()

# The program's ports: PORT from .env (default 3000), and 3001 for the demo with the store's real orders.
$ports = @(3000, 3001)
if (Test-Path "$root\.env") {
    $line = Get-Content "$root\.env" | Where-Object { $_ -match '^\s*PORT\s*=\s*(\d+)' } | Select-Object -First 1
    if ($line -and $line -match '(\d+)') { $ports += [int]$Matches[1] }
}
$listening = @()
foreach ($port in ($ports | Select-Object -Unique)) {
    $listening += Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess
}

# Ours: started with this folder's full path (the desktop icon, the demo), or started as "src/server.js"
# (start-windows.bat from older versions) and answering on one of the program's ports.
$procs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object {
    $cmd = if ($_.CommandLine) { $_.CommandLine.ToLower() } else { '' }
    $cmd.Contains($server) -or (($listening -contains $_.ProcessId) -and $cmd -match 'src[\\/]server\.js')
}
foreach ($p in $procs) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }

Add-Type -AssemblyName PresentationFramework
if ($procs) { $msg = 'The orders program has been stopped. Your data is saved.' }
else { $msg = 'The orders program was not running.' }
if (-not $args -or $args[0] -ne '-Quiet') { [void][System.Windows.MessageBox]::Show($msg, 'Butcher Shop Orders') }
