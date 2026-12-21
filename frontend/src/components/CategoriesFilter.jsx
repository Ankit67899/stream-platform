import React from 'react'

const CategoriesFilter = ({ category, onCategoryChange, searchQuery, onSearch }) => {
  return (
    <div class="mb-8 flex flex-col sm:flex-row gap-4">
      <form onSubmit={(e) => onSearch(e)} class="flex-1 relative">
        <svg class="search-icon absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--muted)]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input
          type="text"
          class="search-input pl-8"
          placeholder="Search movies, series & anime..."
          value={searchQuery}
          onChange={(e) => onCategoryChange(e.target.value)} // Reusing onCategoryChange for search input value
        />
      </form>
      <button type="submit" class="btn btn-primary px-4">
        Search
      </button>
    </div>
  )
}

// Category buttons
const CategoryButton = ({ label, count, active, onClick }) => {
  return (
    <button
      onClick={onClick}
      class={`nav-link rounded-full px-4 py-2 text-sm ${
        active ? 'bg-[var(--accent-blue)] text-[var(--bg)]' : 'border border-[var(--border)] text-[var(--muted)]'}
      `}
      style={{ color: active ? 'inherit' : 'inherit' }}
    >
      {label} <span class="text-[var(--muted)] mx-1">({count})</span>
    </button>
  )
}

export default CategoriesFilter
