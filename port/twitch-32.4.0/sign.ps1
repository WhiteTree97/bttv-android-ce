# Sign a BTTV Android CE APK built by build.py, with Android SDK Build-Tools 36.0.0.
# APK Signature Scheme v2 + v3 only (v1 and v4 off), exactly one signer, PKCS12 keystore.
# The APK itself requires Android 9 (API 28); signing uses --min-sdk-version 24 so that apksigner from
# build-tools 33+ still writes the v2 signature (it omits v2 for --min-sdk-version 28 and higher).
# apksigner prompts for the keystore password on the console (or reads -PasswordFile); no password
# appears in a command line, file or log.
# apksigner.jar and zipalign.exe are pinned by SHA-256 (build-tools 36.0.0 for Windows). zipalign only
# CHECKS the APK (-c): 4-byte STORED alignment and 16 KiB native libraries (-P 16), before and after
# signing. The unsigned APK is never modified.
# -ExpectedCertificateSha256 makes the script refuse any other signing certificate (maintainer releases
# use C03ABF50F3E83F3976BEC5FB8D52FEC4D55DE70AED694F65AE6A450B412CCA15).
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$UnsignedApk,
    [Parameter(Mandatory = $true)][string]$UnsignedSha256,
    [Parameter(Mandatory = $true)][string]$OutputApk,
    [Parameter(Mandatory = $true)][string]$Keystore,
    [Parameter(Mandatory = $true)][string]$KeyAlias,
    [Parameter(Mandatory = $true)][string]$BuildTools,
    [string]$ExpectedCertificateSha256,
    [string]$PasswordFile,
    [string]$ApkSignerSha256 = '3716D9311E55D2B0918A2FD9D54BA9E406C5F6ABEEA700B287F11259BC163DEC',
    [string]$ZipalignSha256 = 'C503C7DA88BD4F6CDDBCC8D3FEBD41E1E5022A525147F05F8CAF4602353409C0'
)
$ErrorActionPreference = 'Stop'
# The app requires API 28 (manifest minSdk, unchanged). apksigner from build-tools 33+ omits the v2
# signature when --min-sdk-version >= 28 (v3 covers those devices) even with --v2-signing-enabled true.
# Signing for the v2 range (24) keeps v2 + v3, as 0.45.0-beta (build-tools 30.0.3) had. This changes
# only which signature schemes are written, not the APK's own minSdk.
$SigningMinSdk = '24'
$ApkSignerJar = Join-Path $BuildTools 'lib\apksigner.jar'
$Zipalign = Join-Path $BuildTools 'zipalign.exe'

function Require-Hash($path, $expected, $what) {
    if (-not (Test-Path -LiteralPath $path)) { throw "$what not found: $path" }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $expected.ToUpper()) { throw "$what SHA-256 mismatch" }
}
function Run-Quiet([string]$exe, [string[]]$arguments) {
    # Collect stderr as text: newer Java prints native-access warnings there.
    $ErrorActionPreference = 'Continue'
    $text = (& $exe @arguments 2>&1 | ForEach-Object { "$_" }) -join "`n"
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    return @($code, $text)
}

$java = (Get-Command java -ErrorAction Stop).Source
if ((Get-FileHash -LiteralPath $UnsignedApk -Algorithm SHA256).Hash -ne $UnsignedSha256.ToUpper()) { throw 'Unsigned APK SHA-256 mismatch' }
Require-Hash $ApkSignerJar $ApkSignerSha256 'apksigner.jar'
Require-Hash $Zipalign $ZipalignSha256 'zipalign.exe'
if (Test-Path -LiteralPath $OutputApk) { throw 'Output already exists; choose a new path' }
if (Test-Path -LiteralPath ($OutputApk + '.verify.txt')) { Remove-Item -LiteralPath ($OutputApk + '.verify.txt') }
if (-not (Test-Path -LiteralPath $Keystore)) { throw 'Keystore not found; pass -Keystore with its path' }
$keyFull = (Resolve-Path -LiteralPath $Keystore).Path
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if ($keyFull.StartsWith($repo + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Keep the keystore outside the repository' }
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $OutputApk) | Out-Null

# Use --enable-native-access=ALL-UNNAMED only if this JDK accepts it.
$javaPrefix = @()
$probe = Run-Quiet $java @('--enable-native-access=ALL-UNNAMED', '-version')
if ($probe[0] -eq 0) { $javaPrefix = @('--enable-native-access=ALL-UNNAMED') }
else { Write-Host 'This JDK does not accept --enable-native-access; continuing without it.' }

# Alignment check of the unsigned APK (read-only).
$align = Run-Quiet $Zipalign @('-c', '-P', '16', '4', $UnsignedApk)
if ($align[0] -ne 0) { throw "Unsigned APK fails zipalign -c -P 16 4:`n$($align[1])" }

$passArgs = @()
if ($PasswordFile) {
    if (-not (Test-Path -LiteralPath $PasswordFile)) { throw 'Password file not found' }
    $passArgs = @('--ks-pass', ('file:' + (Resolve-Path -LiteralPath $PasswordFile).Path))
} else {
    Write-Host 'apksigner will now ask for the keystore password (and the key password if different).'
}
$signArgs = $javaPrefix + @('-jar', $ApkSignerJar, 'sign', '--ks', $keyFull, '--ks-type', 'PKCS12',
    '--ks-key-alias', $KeyAlias) + $passArgs + @(
    '--min-sdk-version', $SigningMinSdk, '--v1-signing-enabled', 'false', '--v2-signing-enabled', 'true',
    '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false', '--out', $OutputApk, $UnsignedApk)
if ($PasswordFile) {
    $sign = Run-Quiet $java $signArgs
    $sign[1] -split "`n" | Where-Object { $_ -and $_ -notmatch '^WARNING: ' }
    $signExit = $sign[0]
} else {
    # Interactive password prompts need the console, so the streams are left alone.
    $ErrorActionPreference = 'Continue'
    & $java @signArgs
    $signExit = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
}
if ($signExit -ne 0 -or -not (Test-Path -LiteralPath $OutputApk)) { throw 'Signing failed' }

$verify = Run-Quiet $java ($javaPrefix + @('-jar', $ApkSignerJar, 'verify', '--min-sdk-version', $SigningMinSdk,
    '--verbose', '--print-certs', $OutputApk))
$text = $verify[1]
# Keep the full verification report next to the output (pass or fail) for diagnosis.
[IO.File]::WriteAllText($OutputApk + '.verify.txt', $text + "`n", (New-Object Text.UTF8Encoding($false)))
$fail = $null
if ($verify[0] -ne 0) { $fail = 'Signature verification failed' }
elseif ($text -notmatch 'Verified using v2 scheme \(APK Signature Scheme v2\): true') { $fail = 'Missing v2 signature' }
elseif ($text -notmatch 'Verified using v3 scheme \(APK Signature Scheme v3\): true') { $fail = 'Missing v3 signature' }
elseif ($text -notmatch 'Verified using v1 scheme \(JAR signing\): false') { $fail = 'Unexpected v1 signature' }
else {
    $found = [regex]::Matches($text, 'Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]+)')
    if ($found.Count -ne 1) { $fail = 'Expected exactly one signer' }
    else {
        $certificate = $found[0].Groups[1].Value.ToUpper()
        if ($ExpectedCertificateSha256 -and $certificate -ne $ExpectedCertificateSha256.ToUpper()) { $fail = 'Signed with an unexpected certificate' }
    }
}
if (-not $fail) {
    $align = Run-Quiet $Zipalign @('-c', '-P', '16', '4', $OutputApk)
    if ($align[0] -ne 0) { $fail = "Signed APK fails zipalign -c -P 16 4" }
}
if ($fail) { Remove-Item -LiteralPath $OutputApk; throw "$fail; output removed (verification report: $OutputApk.verify.txt)" }

$hash = (Get-FileHash -LiteralPath $OutputApk -Algorithm SHA256).Hash
[IO.File]::WriteAllText($OutputApk + '.sha256', $hash + "`n", (New-Object Text.UTF8Encoding($false)))
Write-Output ('Signature verified (v2+v3, one signer). Certificate SHA-256: ' + $certificate)
Write-Output 'Alignment verified: zipalign -c -P 16 4'
Write-Output ('APK SHA-256: ' + $hash)
