---
title: Dependency-Based Parallelization
impact: CRITICAL
impactDescription: 2-10× improvement
tags: async, parallelization, dependencies, better-all
---

## Dependency-Based Parallelization

For operations with partial dependencies, use `better-all` to maximize parallelism. It automatically starts each task at the earliest possible moment.

**Incorrect (profile waits for config unnecessarily):**

```typescript
const [user, config] = await Promise.all([fetchUser(), fetchConfig()]);
const profile = await fetchProfile(user.id);
```

**Correct (config and profile run in parallel):**

```typescript
import { all } from 'better-all';

const { user, config, profile } = await all({
  async user() {
    return fetchUser();
  },
  async config() {
    return fetchConfig();
  },
  async profile() {
    return fetchProfile((await this.$.user).id);
  },
});
```

**In this repo:** each package that calls `better-all` lists it in its own `package.json`; the donor is `sendTurn` in `packages/word-addin/src/WordAddinApp.tsx`.

- **Method shorthand** (`async user() {…}`) for every task: `better-all` binds `this.$` per call, and an arrow function has no `this` to bind.
- **Key order is start order**, up to each task's first `await`; past it the tasks interleave. Work a write must wait for is a dependency of that write (`await this.$.read`), not an earlier key.
- **Early exit is a `null` result** that every downstream task and the caller check. When the caller acts on why the run ended, return a tagged outcome instead.
- **Tasks that write run under `allSettled()`.** `all()` rejects on the first failure while the sibling tasks keep running, so the caller's `finally` releases the UI with a create or upload still in flight. `allSettled()` resolves once every task has settled, and a task that awaits a failed one fails too: the caller rethrows the `rejected` reason of the task at the end of the chain.

**Alternative without extra dependencies:**

We can also create all the promises first, and do `Promise.all()` at the end.

```typescript
const userPromise = fetchUser();
const profilePromise = userPromise.then((user) => fetchProfile(user.id));

const [user, config, profile] = await Promise.all([userPromise, fetchConfig(), profilePromise]);
```

Reference: [https://github.com/shuding/better-all](https://github.com/shuding/better-all)
