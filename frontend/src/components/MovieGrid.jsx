import React from 'react'

const MovieGrid = ({ movies, onMovieSelect }) => {
  return (
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {movies.map((movie) => (
        <div
          key={movie.id}
          class="video-card hover:shadow-xl transition-shadow cursor-pointer"
          onClick={() => onMovieSelect && onMovieSelect(movie.id)}
        >
          <div class="video-thumb">
            <img
              src={movie.thumb}
              alt={movie.title}
              class="w-full h-48 object-cover"
            />
            <span class="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
              {movie.quality || '1080p'}
            </span>
          </div>
          <div class="video-info px-4 pb-4">
            <h3 class="video-title line-clamp-2">{movie.title}</h3>
            <p class="video-meta text-sm mt-2">
              {movie.subtitle}
            </p>
            <div class="mt-2 flex items-center justify-between">
              <span class="text-[var(--muted)] text-xs">
                ⭐ {movie.rating}
              </span>
              <button
                class="btn btn-primary text-xs px-2"
                onClick={() => alert('Watch: ' + movie.title)}
              >
                Watch
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default MovieGrid
