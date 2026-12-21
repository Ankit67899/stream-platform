import React from 'react'

const SeriesGrid = ({ series, onSeriesSelect }) => {
  return (
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {series.map((s) => (
        <div
          key={s.id}
          class="video-card h-full flex flex-col"
          onClick={() => onSeriesSelect && onSeriesSelect(s.id)}
        >
          <div class="video-thumb h-48">
            <img
              src={s.thumb}
              alt={s.title}
              class="w-full h-full object-cover"
            />
            <span class="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
              {s.seasons.length} Seasons
            </span>
          </div>
          <div class="video-info flex-1 px-4 pb-4">
            <h3 class="video-title line-clamp-2">{s.title}</h3>
            <p class="video-meta text-sm mt-1">
              {s.subtitle}
            </p>
            <div class="mt-2">
              <span class="text-[var(--muted)] text-xs">⭐ {s.rating}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default SeriesGrid
