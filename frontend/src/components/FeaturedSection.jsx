import React from 'react'

const FeaturedSection = ({ title, cards }) => {
  return (
    <div>
      <h2 class="text-xl font-semibold text-[var(--muted)] mb-6 animate-fade-in-up">
        {title}
      </h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((card) => (
          <div
            key={card.id}
            class="video-card animate-fade-in-up"
            style={{ animationDelay: `${card.id * 0.1}s` }}
          >
            <div class="video-thumb">
              <img
                src={card.thumb}
                alt={card.title}
                class="w-full h-full object-cover"
              />
              <span class="absolute top-3 left-3 text-xs bg-[var(--card)] text-[var(--accent-blue)] px-2 py-1 rounded">
                {card.quality}
              </span>
            </div>
            <div class="video-info">
              <h3 class="video-title">{card.title}</h3>
              <p class="video-meta">
                {card.subtitle} · {card.year}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default FeaturedSection
