import React from 'react'

const CategoriesSection = () => {
  const categories = [
    { name: 'All', count: 1000 },
    { name: 'Action', count: 250 },
    { name: 'Drama', count: 200 },
    { name: 'Comedy', count: 150 },
    { name: 'Thriller', count: 100 },
    { name: 'Sci-Fi', count: 80 },
    { name: 'Documentary', count: 60 },
    { name: 'Anime', count: 120 },
  ]

  return (
    <div>
      <h2 class="text-xl font-semibold text-[var(--muted)] mb-6 animate-fade-in-up">
        Categories
      </h2>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {categories.map((cat) => (
          <a
            key={cat.name}
            to={`/movies?category=${cat.name}`}
            class="nav-link text-sm px-4 py-2 rounded-full border border-[var(--border)] hover:text-[var(--text)] transition-colors"
            style={{ color: 'inherit' }}
          >
            {cat.name} <span class="text-[var(--muted)]">({cat.count})</span>
          </a>
        ))}
      </div>
    </div>
  )
}

export default CategoriesSection
