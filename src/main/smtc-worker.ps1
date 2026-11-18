$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime -ErrorAction Stop
} catch {
    Write-Output '{"type":"error","message":"Failed to load WindowsRuntime assembly"}'
}

$asTaskGeneric = $null
try {
    $asTaskGeneric = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and
        $_.GetParameters().Count -eq 1 -and
        $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    }
} catch {}

function Await-WinRt($WinRtTask, $ResultType) {
    if ($null -eq $WinRtTask -or $null -eq $asTaskGeneric) { return $null }
    try {
        $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
        $netTask = $asTask.Invoke($null, @($WinRtTask))
        $netTask.Wait(1200) | Out-Null
        return $netTask.Result
    } catch {
        return $null
    }
}

try {
    [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media, ContentType = WindowsRuntime] | Out-Null
    [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
} catch {}

$manager = $null
try {
    $asyncOp = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()
    $manager = Await-WinRt $asyncOp ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
} catch {}

$musicApps = @("spotify", "applemusic", "tidal", "vlc", "foobar2000", "musicbee", "aimp", "itunes", "winamp", "deezer", "qobuz", "cider", "plexamp")
$preferredApp = ""
$lastTrackFingerprint = ""
$lastStatus = ""
$lastHadTrack = $false
$lastEmittedPos = -1.0
$lastEmittedDur = 0.0
$lastEmittedTime = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$cachedBestSession = $null
$forceEmit = $false

# Non-blocking async stdin reader for instant (<20ms) media commands
$stdinTask = $null
try {
    $stdinTask = [Console]::In.ReadLineAsync()
} catch {}

function Handle-Command($cmdLine) {
    if ([string]::IsNullOrWhiteSpace($cmdLine)) { return }
    $cmd = $cmdLine.Trim()

    if ($cmd.StartsWith("prefer:")) {
        $script:preferredApp = $cmd.Substring(7).Trim().ToLower()
        $script:lastTrackFingerprint = ""
        $script:forceEmit = $true
        return
    }

    if ($cmd -eq "refresh") {
        $script:lastTrackFingerprint = ""
        $script:forceEmit = $true
        return
    }

    $session = $script:cachedBestSession
    if ($null -eq $session -and $null -ne $manager) {
        try { $session = $manager.GetCurrentSession() } catch {}
    }
    if ($null -eq $session) { return }

    try {
        if ($cmd -eq "play") {
            $session.TryPlayAsync() | Out-Null
        } elseif ($cmd -eq "pause") {
            $session.TryPauseAsync() | Out-Null
        } elseif ($cmd -eq "toggle") {
            $session.TryTogglePlayPauseAsync() | Out-Null
        } elseif ($cmd -eq "next") {
            $session.TrySkipNextAsync() | Out-Null
        } elseif ($cmd -eq "previous") {
            $session.TrySkipPreviousAsync() | Out-Null
        } elseif ($cmd.StartsWith("seek:")) {
            $secStr = $cmd.Substring(5).Trim()
            $secVal = 0.0
            if ([double]::TryParse($secStr, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$secVal)) {
                $ticks = [long]([Math]::Max(0.0, $secVal) * 10000000.0)
                $session.TryChangePlaybackPositionAsync($ticks) | Out-Null
            }
        }
        $script:forceEmit = $true
    } catch {}
}

$loopCount = 0

while ($true) {
    # Drain any pending stdin commands immediately (zero process-spawn overhead)
    try {
        while ($null -ne $stdinTask -and $stdinTask.IsCompleted) {
            $line = $stdinTask.Result
            if ($null -eq $line) {
                # Parent closed stdin -> exit cleanly
                exit 0
            }
            Handle-Command $line
            $stdinTask = [Console]::In.ReadLineAsync()
        }
    } catch {}

    # Poll SMTC every 5th tick (~750ms) or immediately when forced by a command
    if ($loopCount % 5 -eq 0 -or $forceEmit) {
        $forceEmit = $false
        $foundTrack = $false

        try {
            if ($null -ne $manager) {
                $sessions = $manager.GetSessions()
                $bestSession = $null
                $preferredSession = $null
                $playingMusicSession = $null
                $anyPlayingSession = $null
                $musicSession = $null
                $sessionNames = New-Object System.Collections.Generic.List[string]

                if ($null -ne $sessions -and $sessions.Count -gt 0) {
                    foreach ($s in $sessions) {
                        $pInfo = $s.GetPlaybackInfo()
                        $isPlay = ($null -ne $pInfo -and $pInfo.PlaybackStatus.ToString() -eq "Playing")
                        $appId = if ($s.SourceAppUserModelId) { $s.SourceAppUserModelId.ToLower() } else { "" }

                        if ($appId -ne "" -and -not $sessionNames.Contains($s.SourceAppUserModelId)) {
                            $sessionNames.Add($s.SourceAppUserModelId)
                        }

                        if ($preferredApp -ne "" -and $appId -like "*$preferredApp*") {
                            $preferredSession = $s
                            if ($isPlay) { break }
                        }

                        $isMusic = $false
                        foreach ($m in $musicApps) {
                            if ($appId -like "*$m*") {
                                $isMusic = $true
                                break
                            }
                        }

                        if ($isPlay -and $isMusic -and $null -eq $playingMusicSession) {
                            $playingMusicSession = $s
                        } elseif ($isPlay -and $null -eq $anyPlayingSession) {
                            $anyPlayingSession = $s
                        } elseif ($isMusic -and $null -eq $musicSession) {
                            $musicSession = $s
                        }
                    }

                    if ($null -ne $preferredSession) {
                        $bestSession = $preferredSession
                    } elseif ($null -ne $playingMusicSession) {
                        $bestSession = $playingMusicSession
                    } elseif ($null -ne $anyPlayingSession) {
                        $bestSession = $anyPlayingSession
                    } elseif ($null -ne $musicSession) {
                        $bestSession = $musicSession
                    } else {
                        $bestSession = $manager.GetCurrentSession()
                        if ($null -eq $bestSession -and $sessions.Count -gt 0) {
                            $bestSession = $sessions[0]
                        }
                    }
                }

                $cachedBestSession = $bestSession

                if ($null -ne $bestSession) {
                    $sourceAppId = if ($bestSession.SourceAppUserModelId) { $bestSession.SourceAppUserModelId } else { "" }
                    $playbackInfo = $bestSession.GetPlaybackInfo()
                    $status = "Unknown"
                    if ($null -ne $playbackInfo) {
                        $status = $playbackInfo.PlaybackStatus.ToString()
                    }

                    # Extract Timeline Position & Duration (lightweight struct call)
                    $positionSec = 0.0
                    $durationSec = 0.0
                    $lastUpdatedMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                    try {
                        $timeline = $bestSession.GetTimelineProperties()
                        if ($null -ne $timeline) {
                            $durationSec = [Math]::Max(0.0, [Math]::Round($timeline.EndTime.TotalSeconds, 2))
                            $rawPos = [Math]::Max(0.0, $timeline.Position.TotalSeconds)
                            if ($timeline.LastUpdatedTime.Year -gt 2000) {
                                $lastUpdatedMs = $timeline.LastUpdatedTime.ToUnixTimeMilliseconds()
                                if ($status -eq "Playing") {
                                    $deltaSec = ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - $lastUpdatedMs) / 1000.0
                                    if ($deltaSec -gt 0 -and $deltaSec -lt 600) {
                                        $rawPos = $rawPos + $deltaSec
                                    }
                                }
                            }
                            if ($durationSec -gt 0 -and $rawPos -gt $durationSec) { $rawPos = $durationSec }
                            $positionSec = [Math]::Round($rawPos, 2)
                        }
                    } catch {}

                    $mediaPropsAsync = $bestSession.TryGetMediaPropertiesAsync()
                    $mediaProps = Await-WinRt $mediaPropsAsync ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])

                    $title = if ($null -ne $mediaProps -and $null -ne $mediaProps.Title) { $mediaProps.Title } else { "" }
                    $artist = if ($null -ne $mediaProps -and $null -ne $mediaProps.Artist) { $mediaProps.Artist } else { "" }
                    $albumTitle = if ($null -ne $mediaProps -and $null -ne $mediaProps.AlbumTitle) { $mediaProps.AlbumTitle } else { "" }
                    $albumArtist = if ($null -ne $mediaProps -and $null -ne $mediaProps.AlbumArtist) { $mediaProps.AlbumArtist } else { "" }
                    $genres = if ($null -ne $mediaProps -and $null -ne $mediaProps.Genres) { ($mediaProps.Genres -join ", ") } else { "" }
                    $trackNumber = if ($null -ne $mediaProps) { $mediaProps.TrackNumber } else { 0 }

                    if ($title -ne "" -or $artist -ne "") {
                        $foundTrack = $true
                        $fingerprint = "$title|$artist|$albumTitle|$sourceAppId"
                        $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()

                        if ($fingerprint -ne $lastTrackFingerprint) {
                            # NEW TRACK -> Extract Base64 thumbnail ONCE per track!
                            $thumbnailBase64 = ""
                            if ($null -ne $mediaProps -and $null -ne $mediaProps.Thumbnail) {
                                try {
                                    $thumbStreamAsync = $mediaProps.Thumbnail.OpenReadAsync()
                                    $thumbStream = Await-WinRt $thumbStreamAsync ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
                                    if ($null -ne $thumbStream -and $thumbStream.Size -gt 0) {
                                        $reader = [Windows.Storage.Streams.DataReader]::new($thumbStream)
                                        $loadAsync = $reader.LoadAsync($thumbStream.Size)
                                        Await-WinRt $loadAsync ([uint32]) | Out-Null
                                        $bytes = New-Object byte[] $thumbStream.Size
                                        $reader.ReadBytes($bytes)
                                        $thumbnailBase64 = "data:" + $thumbStream.ContentType + ";base64," + [Convert]::ToBase64String($bytes)
                                        $reader.Dispose()
                                        $thumbStream.Dispose()
                                    }
                                } catch {}
                            }

                            $lastTrackFingerprint = $fingerprint
                            $lastStatus = $status
                            $lastHadTrack = $true
                            $lastEmittedPos = $positionSec
                            $lastEmittedDur = $durationSec
                            $lastEmittedTime = $nowMs

                            $obj = [PSCustomObject]@{
                                type = "track_update"
                                title = $title
                                artist = $artist
                                albumTitle = $albumTitle
                                albumArtist = $albumArtist
                                genres = $genres
                                trackNumber = $trackNumber
                                status = $status
                                sourceApp = $sourceAppId
                                position = $positionSec
                                duration = $durationSec
                                sessions = $sessionNames.ToArray()
                                hasThumbnail = ($thumbnailBase64 -ne "")
                                thumbnail = $thumbnailBase64
                            }
                            Write-Output ($obj | ConvertTo-Json -Compress)
                        } else {
                            # SAME TRACK -> Only emit lightweight ~90-byte timeline/status delta if status changed or position drifted/scrubbed (>1.8s)
                            $expectedPos = $lastEmittedPos
                            if ($lastStatus -eq "Playing") {
                                $expectedPos = $lastEmittedPos + (($nowMs - $lastEmittedTime) / 1000.0)
                            }
                            $posDrift = [Math]::Abs($positionSec - $expectedPos)
                            $durChanged = [Math]::Abs($durationSec - $lastEmittedDur) -gt 1.0

                            if ($status -ne $lastStatus -or $posDrift -gt 1.8 -or $durChanged) {
                                $lastStatus = $status
                                $lastEmittedPos = $positionSec
                                $lastEmittedDur = $durationSec
                                $lastEmittedTime = $nowMs

                                $deltaObj = [PSCustomObject]@{
                                    type = "timeline_update"
                                    status = $status
                                    position = $positionSec
                                    duration = $durationSec
                                    sessions = $sessionNames.ToArray()
                                }
                                Write-Output ($deltaObj | ConvertTo-Json -Compress)
                            }
                        }
                    }
                }
            }

            # Secondary Fallback: Spotify Process Window Title (only if SMTC found nothing)
            if (-not $foundTrack) {
                $spotifyProc = Get-Process -Name spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -ne '' -and $_.MainWindowTitle -ne 'Spotify' -and $_.MainWindowTitle -ne 'Spotify Free' -and $_.MainWindowTitle -ne 'Spotify Premium' } | Select-Object -First 1
                if ($null -ne $spotifyProc -and $spotifyProc.MainWindowTitle) {
                    $winTitle = $spotifyProc.MainWindowTitle
                    $parts = $winTitle -split ' - | – '
                    $pArtist = ""
                    $pTitle = ""
                    if ($parts.Count -ge 2) {
                        $pArtist = $parts[0].Trim()
                        $pTitle = ($parts[1..($parts.Count-1)] -join " - ").Trim()
                    } else {
                        $pTitle = $winTitle.Trim()
                        $pArtist = "Spotify"
                    }

                    if ($pTitle -ne "") {
                        $foundTrack = $true
                        $fp = "$pTitle|$pArtist|Spotify Playback|Spotify.exe"
                        if ($fp -ne $lastTrackFingerprint) {
                            $lastTrackFingerprint = $fp
                            $lastStatus = "Playing"
                            $lastHadTrack = $true
                            $obj = [PSCustomObject]@{
                                type = "track_update"
                                title = $pTitle
                                artist = $pArtist
                                albumTitle = "Spotify Playback"
                                albumArtist = $pArtist
                                genres = ""
                                trackNumber = 1
                                status = "Playing"
                                sourceApp = "Spotify.exe"
                                position = 0
                                duration = 0
                                sessions = @("Spotify.exe")
                                hasThumbnail = $false
                                thumbnail = ""
                            }
                            Write-Output ($obj | ConvertTo-Json -Compress)
                        }
                    }
                }
            }

            if (-not $foundTrack -and $lastHadTrack) {
                $lastHadTrack = $false
                $lastTrackFingerprint = ""
                $lastStatus = ""
                Write-Output '{"type":"no_session"}'
            }
        } catch {
            # Catch loop errors cleanly
        }
    }

    $loopCount++
    Start-Sleep -Milliseconds 150
}
