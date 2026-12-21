import React, { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import Hls from 'hls.js'
import { fetchSources, fetchSubtitles, recordHistory } from '../lib/api'

const VideoPlayer = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const videoRef = useRef(null)
  const hlsRef = useRef(null)

  const contentType = searchParams.get('type') || 'movie'
  const contentId = searchParams.get('id') || ''
  const initialQuality = searchParams.get('quality') || ''

  const [sources, setSources] = useState([])
  const [subtitles, setSubtitles] = useState([])
  const [currentQuality, setCurrentQuality] = useState(initialQuality)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [playbackRate, setPlaybackRate] = useState(1)

  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!contentId) {
        setError('No video specified. Open a title and press Play.')
        setLoading(false)
        return
      }
      const [srcs, subs] = await Promise.all([
        fetchSources(contentType, contentId),
        fetchSubtitles(contentType, contentId),
      ])
      if (!alive) return
      setSources(srcs)
      setSubtitles(subs)
      const preferred = srcs.find((s) => s.quality === initialQuality) || srcs.find((s) => s.quality === '720p') || srcs[0]
      setCurrentQuality(preferred?.quality || '')
      setLoading(false)
      recordHistory(contentType, contentId)
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId, contentType])

  const selectedSource = sources.find((s) => s.quality === currentQuality) || sources[0]
  const videoUrl = selectedSource?.video_url || ''
  const isHls = videoUrl.includes('.m3u8')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !videoUrl) return undefined

    if (hlsRef.current) {
      hlsRef.current.destroy()
      hlsRef.current = null
    }

    if (isHls && Hls.isSupported()) {
      const hls = new Hls()
      hlsRef.current = hls
      hls.loadSource(videoUrl)
      hls.attachMedia(video)
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data?.fatal) setError('The video stream could not be loaded.')
      })
    } else {
      video.src = videoUrl
    }
    video.playbackRate = playbackRate
    video.play().catch(() => {})
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy()
        hlsRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoUrl])

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = playbackRate
  }, [playbackRate])

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      videoRef.current?.requestFullscreen().catch(() => {})
    } else {
      document.exitFullscreen()
    }
  }

  const handleSubtitleChange = (e) => {
    const lang = e.target.value
    const tracks = videoRef.current?.textTracks
    if (!tracks) return
    for (let i = 0; i < tracks.length; i += 1) {
      tracks[i].mode = tracks[i].language === lang ? 'showing' : 'hidden'
    }
  }

  if (loading) {
    return <div className="py-24 px-6 text-center text-[var(--muted)]">Loading video…</div>
  }

  if (!videoUrl) {
    return (
      <div className="py-24 px-6 text-center">
        <p className="text-[var(--muted)] mb-6">{error || 'No playable source found for this title.'}</p>
        <button className="btn btn-primary" onClick={() => navigate(-1)}>Go Back</button>
      </div>
    )
  }

  return (
    <div className="py-24">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="relative bg-black rounded-lg overflow-hidden">
          <video ref={videoRef} className="video-player w-full aspect-video bg-black" controls playsInline crossOrigin="anonymous">
            {subtitles.map((sub) => (
              <track
                key={sub.id}
                kind="subtitles"
                src={sub.url}
                srcLang={sub.language}
                label={sub.label || sub.language}
              />
            ))}
          </video>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-4">
          {sources.length > 1 && (
            <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
              Quality
              <select
                className="select input w-auto"
                value={currentQuality}
                onChange={(e) => setCurrentQuality(e.target.value)}
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.quality}>{s.quality}</option>
                ))}
              </select>
            </label>
          )}

          <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
            Speed
            <select
              className="select input w-auto"
              value={playbackRate}
              onChange={(e) => setPlaybackRate(parseFloat(e.target.value))}
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                <option key={r} value={r}>{r}x</option>
              ))}
            </select>
          </label>

          {subtitles.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
              Subtitles
              <select className="select input w-auto" defaultValue="" onChange={handleSubtitleChange}>
                <option value="">Off</option>
                {subtitles.map((sub) => (
                  <option key={sub.id} value={sub.language}>{sub.label || sub.language}</option>
                ))}
              </select>
            </label>
          )}

          <button
            className="btn btn-primary text-sm"
            disabled={!selectedSource}
            onClick={() => {
              const url = selectedSource?.download_url || selectedSource?.video_url
              if (url) window.open(url, '_blank')
            }}
          >
            Download
          </button>
          <button className="btn btn-secondary text-sm" onClick={toggleFullscreen}>Fullscreen</button>
          <button className="btn btn-ghost text-sm" onClick={() => navigate(-1)}>Back</button>
        </div>

        {error && <p className="text-red-400 text-sm mt-3">{error}</p>}
      </div>
    </div>
  )
}

export default VideoPlayer
