/** App-wide limits and sizes. Values that mirror a backend rule name the rule. */

export const FEED_PAGE_SIZE = 12;
export const CATEGORY_PAGE_SIZE = 12;
export const SEARCH_PAGE_SIZE = 15;
/** Every location list asks for the max page so one request fills a picker level. */
export const LOCATION_PAGE_SIZE = 100;
/** An ad card is inserted into the feed after every N stories. */
export const FEED_AD_EVERY = 6;
/** Request timeout for every API call. */
export const REQUEST_TIMEOUT_MS = 15_000;
/** Refresh the access token when it expires within this window. */
export const TOKEN_REFRESH_MARGIN_MS = 60_000;
/** Local cache caps (see docs/DATABASE.md §6). */
export const ARTICLE_CACHE_MAX_ROWS = 2000;
export const ARTICLE_CACHE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
export const READ_HISTORY_MAX_ROWS = 500;
/** Re-download the offline location tree after this long (docs/DATABASE.md §4). */
export const LOCATION_TREE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
