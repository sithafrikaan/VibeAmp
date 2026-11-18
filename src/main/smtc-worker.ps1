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

$musicApps = @("spotify", "applemusic", "tidal", "vlc", "foobar2000", "musicbee", "aimp", "itunes", "winamp", "deezer", "qobuz")

while ($true) {
    $foundTrack = $false

    try {
        if ($null -ne $manager) {
            $sessions = $manager.GetSessions()
            $bestSession = $null
            $playingMusicSession = $null
            $anyPlayingSession = $null
            $musicSession = $null

            if ($null -ne $sessions -and $sessions.Count -gt 0) {
                foreach ($s in $sessions) {
                    $pInfo = $s.GetPlaybackInfo()
                    $isPlay = ($null -ne $pInfo -and $pInfo.PlaybackStatus.ToString() -eq "Playing")
                    $appId = if ($s.SourceAppUserModelId) { $s.SourceAppUserModelId.ToLower() } else { "" }

                    $isMusic = $false
                    foreach ($m in $musicApps) {
                        if ($appId -like "*$m*") {
                            $isMusic = $true
                            break
                        }
                    }

                    if ($isPlay -and $isMusic) {
                        $playingMusicSession = $s
                        break
                    } elseif ($isPlay -and $null -eq $anyPlayingSession) {
                        $anyPlayingSession = $s
                    } elseif ($isMusic -and $null -eq $musicSession) {
                        $musicSession = $s
                    }
                }

                if ($null -ne $playingMusicSession) {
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

            if ($null -ne $bestSession) {
                $sourceAppId = $bestSession.SourceAppUserModelId
                $playbackInfo = $bestSession.GetPlaybackInfo()
                $status = "Unknown"
                if ($null -ne $playbackInfo) {
                    $status = $playbackInfo.PlaybackStatus.ToString()
                }

                $mediaPropsAsync = $bestSession.TryGetMediaPropertiesAsync()
                $mediaProps = Await-WinRt $mediaPropsAsync ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])

                $title = if ($null -ne $mediaProps -and $null -ne $mediaProps.Title) { $mediaProps.Title } else { "" }
                $artist = if ($null -ne $mediaProps -and $null -ne $mediaProps.Artist) { $mediaProps.Artist } else { "" }
                $albumTitle = if ($null -ne $mediaProps -and $null -ne $mediaProps.AlbumTitle) { $mediaProps.AlbumTitle } else { "" }
                $albumArtist = if ($null -ne $mediaProps -and $null -ne $mediaProps.AlbumArtist) { $mediaProps.AlbumArtist } else { "" }
                $genres = if ($null -ne $mediaProps -and $null -ne $mediaProps.Genres) { ($mediaProps.Genres -join ", ") } else { "" }
                $trackNumber = if ($null -ne $mediaProps) { $mediaProps.TrackNumber } else { 0 }

                # Thumbnail extraction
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

                if ($title -ne "" -or $artist -ne "") {
                    $foundTrack = $true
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
                        hasThumbnail = ($thumbnailBase64 -ne "")
                        thumbnail = $thumbnailBase64
                    }

                    $json = $obj | ConvertTo-Json -Compress
                    Write-Output $json
                }
            }
        }

        # Secondary Fallback: Spotify Process Window Title
        if (-not $foundTrack) {
            $spotifyProc = Get-Process -Name spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -ne '' -and $_.MainWindowTitle -ne 'Spotify' -and $_.MainWindowTitle -ne 'Spotify Free' -and $_.MainWindowTitle -ne 'Spotify Premium' } | Select-Object -First 1
            if ($null -ne $spotifyProc -and $spotifyProc.MainWindowTitle) {
                $winTitle = $spotifyProc.MainWindowTitle
                # Format is usually: "Artist - Title" or "Artist – Title"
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
                        hasThumbnail = $false
                        thumbnail = ""
                    }
                    $json = $obj | ConvertTo-Json -Compress
                    Write-Output $json
                }
            }
        }

        if (-not $foundTrack) {
            Write-Output '{"type":"no_session"}'
        }
    } catch {
        # Catch loop errors
    }

    Start-Sleep -Milliseconds 700
}
