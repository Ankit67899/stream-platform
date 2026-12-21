import React from 'react'

const LatestGrid = ({ items, navigate }) => {
  return (
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {items.map((item) => (
        <div
          key={item.id}
          class="video-card h-full"
        >
          <div class="video-thumb h-48">
            <img
              src={item.thumb}
              alt={item.title}
              class="w-full h-full object-cover"
            />
            {item.type === 'Series' && (
              <span class="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
                Series
              </span>
            )}
          </div>
          <div class="video-info px-4 pb-4">
            <h3 class="video-title line-clamp-2">{item.title}</h3>
            <p class="video-meta text-sm mt-1">
              {item.subtitle}
            </p>
            <button
              class="btn btn-primary text-xs px-3 mt-2 w-full"
              onClick={() => navigate(`/details/${item.id}`)}
            >
              Watch Now
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default LatestGrid
