---
title: Cache Storage API Calls
impact: LOW-MEDIUM
impactDescription: reduces expensive I/O
tags: javascript, localStorage, storage, caching, performance
---

## Cache Storage API Calls

`localStorage` and `sessionStorage` are synchronous and expensive. Cache reads of values the app owns, like UI preferences, in memory. Auth state, flags, and config are read per call (see [Cache Repeated Function Calls](./js-cache-function-results.md)).

**Incorrect (reads storage on every call):**

```typescript
function getTheme() {
  return localStorage.getItem('theme') ?? 'light';
}
// Called 10 times = 10 storage reads
```

**Correct (Map cache):**

```typescript
const storageCache = new Map<string, string | null>();

function getLocalStorage(key: string) {
  if (!storageCache.has(key)) {
    storageCache.set(key, localStorage.getItem(key));
  }
  return storageCache.get(key);
}

function setLocalStorage(key: string, value: string) {
  localStorage.setItem(key, value);
  storageCache.set(key, value); // keep cache in sync
}
```

Use a Map (not a hook) so it works everywhere: utilities, event handlers, not just React components.

**Parsed preference caching:**

```typescript
let tablePrefsCache: TablePrefs | null = null;

function getTablePrefs(): TablePrefs {
  tablePrefsCache ??= parseTablePrefs(localStorage.getItem('table-prefs'));
  return tablePrefsCache;
}
```

**Important (invalidate on external changes):**

If storage can change externally (another tab), invalidate cache:

```typescript
window.addEventListener('storage', (e) => {
  if (e.key) storageCache.delete(e.key);
  if (e.key === 'table-prefs') tablePrefsCache = null;
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    storageCache.clear();
    tablePrefsCache = null;
  }
});
```
