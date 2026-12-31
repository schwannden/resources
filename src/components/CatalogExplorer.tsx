import { useMemo, useRef, useState } from 'react';
import type { SearchItem } from '../lib/card-view';
import type { Locale } from '../lib/site';

export interface ExplorerLabels {
  searchLabel: string;
  searchPlaceholder: string;
  resultsLabel: string;
  clear: string;
  noResultsTitle: string;
  noResultsBody: string;
  actionLabel: string;
  tagsLabel: string;
}

interface CatalogExplorerProps {
  items: SearchItem[];
  locale: Locale;
  labels: ExplorerLabels;
}

function countLabel(locale: Locale, count: number): string {
  if (locale === 'zh-TW') return `共 ${count} 個資源`;
  return `${count} ${count === 1 ? 'resource' : 'resources'}`;
}

function matches(item: SearchItem, needle: string): boolean {
  if (!needle) return true;
  const haystack = [
    item.title,
    item.description,
    item.typeLabel,
    item.category?.key,
    item.category?.label,
    ...item.tags.flatMap((tag) => [tag.key, tag.label]),
    item.id,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase();
  return haystack.includes(needle);
}

function SearchCard({ item, labels }: { item: SearchItem; labels: ExplorerLabels }) {
  const glyph = Array.from(item.title.trim())[0] ?? '·';
  return (
    <article className="resource-card" data-resource-id={item.id}>
      <a className="resource-card__media" href={item.href} tabIndex={-1} aria-hidden="true">
        {item.cover ? (
          <img
            src={item.cover.src}
            width={item.cover.width}
            height={item.cover.height}
            alt={item.cover.alt}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="cover-plate" aria-hidden="true">
            <span className="cover-plate__glyph">{glyph}</span>
            <span className="cover-plate__caption">{item.typeLabel}</span>
          </div>
        )}
      </a>
      <div className="resource-card__body">
        <p className="site-eyebrow">
          {item.typeLabel}
          {item.category && <> · {item.category.label}</>}
        </p>
        <h2 className="resource-card__title">
          <a href={item.href}>{item.title}</a>
        </h2>
        <p className="resource-card__description">{item.description}</p>
        {item.tags.length > 0 && (
          <ul className="tag-list" aria-label={labels.tagsLabel}>
            {item.tags.map((tag) => (
              <li key={tag.key}>
                {tag.href ? (
                  <a className="tag" href={tag.href}>
                    {tag.label}
                  </a>
                ) : (
                  <span className="tag">{tag.label}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <a className="resource-card__action" href={item.href} tabIndex={-1} aria-hidden="true">
          {labels.actionLabel} <span aria-hidden="true">→</span>
        </a>
      </div>
    </article>
  );
}

export default function CatalogExplorer({ items, locale, labels }: CatalogExplorerProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLocaleLowerCase();
  const visible = useMemo(() => items.filter((item) => matches(item, needle)), [items, needle]);

  const clear = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  return (
    <div className="catalog-explorer" data-search-island>
      <form className="search-panel" role="search" onSubmit={(event) => event.preventDefault()}>
        <label className="search-panel__label" htmlFor="catalog-search-input">
          {labels.searchLabel}
        </label>
        <div className="search-panel__row">
          <input
            ref={inputRef}
            id="catalog-search-input"
            className="search-panel__input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.searchPlaceholder}
            autoComplete="off"
          />
          {query.length > 0 && (
            <button type="button" className="search-panel__clear" onClick={clear}>
              {labels.clear}
            </button>
          )}
        </div>
      </form>
      <div className="search-summary">
        <p className="search-summary__count" aria-live="polite">
          {countLabel(locale, visible.length)}
        </p>
      </div>
      <ul className="resource-grid" id="search-results" aria-label={labels.resultsLabel}>
        {visible.map((item) => (
          <li key={item.id}>
            <SearchCard item={item} labels={labels} />
          </li>
        ))}
      </ul>
      {visible.length === 0 && (
        <div className="search-empty">
          <h2>{labels.noResultsTitle}</h2>
          <p>{labels.noResultsBody}</p>
          <button type="button" className="search-panel__clear" onClick={clear}>
            {labels.clear}
          </button>
        </div>
      )}
    </div>
  );
}
