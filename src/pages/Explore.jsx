import { tr, searchText } from '../locale'
import { MAINNET } from '../network'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import {
  Search,
  SlidersHorizontal,
  X,
  ArrowUpRight,
  ArrowRight,
  Sparkles,
  Grid2X2,
} from 'lucide-react'
import { useStore, money } from '../store'
import { categories, modalities } from '../data'
import { Button, Eyebrow, ExperienceCard, EmptyState, Field } from '../components'
import { primaryScope } from '../chain'
import { priceFor } from '../store'
import { PageFilm, KnowledgeRow } from '../story'
import { AssetCertificate } from './Home'
import { MarketNav } from '../marketplace/Shared'
import { DevnetNotice } from '../live/UI'

export default function Explore() {
  const { experiences } = useStore()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const replaceFilters = (next) =>
    navigate(
      { search: new URLSearchParams(next).toString(), hash: window.location.hash },
      { replace: true },
    )
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [visible, setVisible] = useState(6)
  useEffect(() => {
    const shortcut = (event) => {
      if (
        event.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        event.preventDefault()
        document.getElementById('experience-search')?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const query = params.get('q') || ''
  const category = params.get('category') || 'All experiences'
  const format = params.get('format') || 'All formats'
  const sort = params.get('sort') || 'featured'
  const maxPrice = params.get('max') || ''
  const savedOnly = params.get('saved') === 'true'
  const { state } = useStore()
  const change = (name, value, empty = '') => {
    const next = new URLSearchParams(window.location.search)
    if (!value || value === empty) next.delete(name)
    else next.set(name, value)
    setVisible(6)
    replaceFilters(next)
  }
  const filtered = useMemo(() => {
    const search = query.toLowerCase().trim()
    const rows = experiences.filter(
      (item) =>
        !item.paused &&
        (!search ||
          searchText([
            item.title,
            item.subtitle,
            item.description,
            item.contributor,
            item.category,
            item.role,
            ...item.modalities,
            ...item.tags,
          ]).includes(search)) &&
        (category === 'All experiences' || item.category === category) &&
        (format === 'All formats' || item.modalities.includes(format)) &&
        (!maxPrice || priceFor(item, primaryScope(item)) <= Number(maxPrice)) &&
        (!savedOnly || state.saved.includes(item.id)),
    )
    if (sort === 'price-low')
      rows.sort((a, b) => priceFor(a, primaryScope(a)) - priceFor(b, primaryScope(b)))
    if (sort === 'price-high')
      rows.sort((a, b) => priceFor(b, primaryScope(b)) - priceFor(a, primaryScope(a)))
    if (sort === 'episodes') rows.sort((a, b) => b.episodes - a.episodes)
    if (sort === 'featured') {
      const order = [
        'road-009',
        'task-010',
        'voice-011',
        'wearable-008',
        'professional-007',
        'robot-004',
        'human-005',
        'city-002',
        'kitchen-006',
        'api-003',
        'craft-001',
      ]
      const rank = (item) =>
        item.isOwn ? -1 : order.includes(item.id) ? order.indexOf(item.id) : order.length
      rows.sort((a, b) => rank(a) - rank(b))
    }
    return rows
  }, [experiences, query, category, format, maxPrice, savedOnly, state.saved, sort])
  const filterCount = Number(format !== 'All formats') + Number(!!maxPrice) + Number(savedOnly)
  return (
    <>
      <PageFilm
        eyebrow="THE HUMAN KNOWLEDGE EXCHANGE"
        title={
          <>
            {tr('A human source.')}
            <br />
            <span>{tr('Your next capability.')}</span>
          </>
        }
        description="Acquire knowledge, expertise, and lived experience directly from the people who created it. Pay in SOL. Receive the agreed rights and content access."
        film="v4-market"
        target="#knowledge-market"
        action="Browse the assets"
      >
        <AssetCertificate />
      </PageFilm>
      <div className="app-page explore-page exchange-v2" id="knowledge-market">
        <div className="page-container">
          <MarketNav active="experiences" />
          <DevnetNotice />
          <div className="market-results">
            <span>{tr('Buy an existing experience, with clear rights and a SOL price.')}</span>
            <Link to="/companies?create=1">
              {tr('Need custom data? Post a task')}
              <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="explore-toolbar">
            <div className="search-input">
              <Search size={20} />
              <input
                id="experience-search"
                aria-label={tr('Search experiences')}
                value={query}
                onChange={(e) => change('q', e.target.value)}
                placeholder={tr('Try “robotics”, “API”, or “everyday decisions”')}
              />
              {tr(
                query && (
                  <button
                    className="icon-btn"
                    onClick={() => change('q', '')}
                    aria-label={tr('Clear search')}
                  >
                    <X size={16} />
                  </button>
                ),
              )}
              <kbd>{tr('/')}</kbd>
            </div>
            <button
              className={`filter-toggle ${filtersOpen || filterCount ? 'active' : ''}`}
              onClick={() => setFiltersOpen(!filtersOpen)}
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal size={17} />
              {tr('Filters')}
              {tr(filterCount > 0 && <span>{tr(filterCount)}</span>)}
            </button>
          </div>
          {tr(
            filtersOpen && (
              <div className="filter-panel">
                <Field label="Data format">
                  <select
                    value={format}
                    onChange={(e) => change('format', e.target.value, 'All formats')}
                  >
                    <option value={'All formats'}>{tr('All formats')}</option>
                    {modalities.map((item) => (
                      <option key={item} value={item}>
                        {tr(item)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Maximum listed price (SOL)">
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    placeholder={tr('Any price')}
                    value={maxPrice}
                    onChange={(e) => change('max', e.target.value)}
                  />
                </Field>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={savedOnly}
                    onChange={(e) => change('saved', e.target.checked ? 'true' : '')}
                  />
                  <span>{tr('Only my saved experiences')}</span>
                </label>
                <button
                  className="text-btn"
                  onClick={() => replaceFilters(query ? { q: query } : {})}
                >
                  {tr('Reset filters')}
                  <X size={14} />
                </button>
              </div>
            ),
          )}
          <div className="category-tabs" aria-label={tr('Experience categories')}>
            {categories.map((item) => (
              <button
                className={category === item ? 'active' : ''}
                key={item}
                onClick={() => change('category', item, 'All experiences')}
              >
                {tr(item)}
              </button>
            ))}
          </div>
          <div className="results-toolbar">
            <div>
              <strong>
                {tr(filtered.length === 1 ? '{0} experience' : '{0} experiences', [
                  filtered.length,
                ])}
              </strong>
              <span>{query ? tr(' for “{0}”', [query]) : tr(' to learn from')}</span>
            </div>
            <label>
              {tr('Sort by')}
              <select
                aria-label={tr('Sort experiences')}
                value={sort}
                onChange={(e) => change('sort', e.target.value, 'featured')}
              >
                <option value="featured">{tr('Featured')}</option>
                <option value="newest">{tr('Newest first')}</option>
                <option value="price-low">{tr('Price: low to high')}</option>
                <option value="price-high">{tr('Price: high to low')}</option>
                <option value="episodes">{tr('Most episodes')}</option>
              </select>
            </label>
          </div>
          {tr(
            filtered.length ? (
              <>
                <div className="knowledge-list">
                  {filtered.slice(0, visible).map((item, index) => (
                    <KnowledgeRow key={item.id} item={item} index={index} />
                  ))}
                </div>
                {tr(
                  visible < filtered.length && (
                    <div className="load-more">
                      <Button
                        variant="dark-outline"
                        onClick={() => setVisible((value) => value + 6)}
                      >
                        {tr('Load more experiences')}
                        <ArrowRight size={16} />
                      </Button>
                    </div>
                  ),
                )}
              </>
            ) : !experiences.some((item) => !item.paused) ? (
              <EmptyState
                icon={Sparkles}
                title={tr('The first experiences are on their way.')}
                text="No one has listed an experience here yet. Sell yours in SOL, or post a paid task for the data you need."
              >
                <Button to="/contribute">
                  {tr('Sell an experience')}
                  <ArrowRight size={16} />
                </Button>
                <Button to="/companies" variant="dark-outline">
                  {tr('Post a paid task')}
                  <ArrowUpRight size={16} />
                </Button>
              </EmptyState>
            ) : (
              <EmptyState
                icon={Search}
                title={tr('A little room for discovery.')}
                text="No experiences match those filters. Try a broader search, or post a request for exactly what you need."
              >
                <Button onClick={() => replaceFilters({})}>
                  {tr('Clear filters')}
                  <X size={16} />
                </Button>
                <Button to="/requests" variant="dark-outline">
                  {tr('Post a request')}
                  <ArrowUpRight size={16} />
                </Button>
              </EmptyState>
            ),
          )}
          {!MAINNET && (
            <div className="sample-notice">
              <Sparkles size={16} />
              <span>
                {tr(
                  'Sample collections contain actual downloadable synthetic files. Community contributions are stored in the shared service; review the source and permitted use before buying.',
                )}
              </span>
            </div>
          )}
          <div className="explore-request-cta">
            <div>
              <Eyebrow>{tr('LOOKING FOR SOMETHING SPECIFIC?')}</Eyebrow>
              <h2>
                {tr('The right experience')}
                <br />
                {tr('might be someone’s everyday.')}
              </h2>
            </div>
            <Button to="/requests" variant="dark" arrow>
              {tr('Create a request')}
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}
