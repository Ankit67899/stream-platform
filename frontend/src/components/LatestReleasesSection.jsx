import React from 'react'

const LatestReleasesSection = ({ title, items }) => {
  return (
    <div>
      <h2 class="text-xl font-semibold text-[var(--muted)] mb-6 animate-fade-in-up">
        {title}
      </h2>
      <div class="space-y-4">
        {items.map((item) => (
          <div
            key={item.id}
            class="flex gap-4 p-3 rounded-lg border border-[var(--border)] bg-[var(--card)]/60 hover:bg-[var(--card)] transition-all animate-fade-in-up"
          >
            <img
              src={item.thumb}
              alt={item.title}
              class="w-24 h-32 object-cover rounded flex-shrink-0"
            />
            <div class="flex flex-col justify-center min-w-0">
              <h3 class="video-title line-clamp-2 text-left">{item.title}</h3>
              <p class="video-meta text-sm mt-1">
                {item.subtitle} · {item.year}
              </p>
              <span class="mt-2 text-xs text-[var(--accent-blue)]">New Release</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default LatestReleasesSection
