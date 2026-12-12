---
title: Keep the Stable Callback in the Dependency Array
impact: LOW
impactDescription: keeps effect deps honest and the circuit breaker live
tags: advanced, hooks, useStableCallback, dependencies, effects
---

## Keep the Stable Callback in the Dependency Array

Wrap a callback prop the effect calls with `useStableCallback` (`@/frontend/hooks/useStableCallback`) and list the wrapper in the dependency array beside the reactive values. The wrapper changes identity only when the callback prop does, so the effect re-runs exactly when it should, and a runaway identity change trips the helper's Sentry-reported circuit breaker instead of a silent re-render loop.

**Incorrect (wrapper left out of the deps to keep the effect quiet):**

```tsx
import { useEffect } from 'react';
import { useStableCallback } from '@/frontend/hooks/useStableCallback';

function ChatRoom({ roomId, onConnected }: { roomId: string; onConnected: () => void }) {
  const handleConnected = useStableCallback(onConnected);

  useEffect(() => {
    const connection = createConnection(roomId);
    connection.on('connected', handleConnected);
    connection.connect();

    return () => connection.disconnect();
  }, [roomId]);
}
```

Omitting the wrapper hides a real dependency from the React Hooks lint rule and from the reader.

**Correct (reactive values and the wrapper both in the deps):**

```tsx
import { useEffect } from 'react';
import { useStableCallback } from '@/frontend/hooks/useStableCallback';

function ChatRoom({ roomId, onConnected }: { roomId: string; onConnected: () => void }) {
  const handleConnected = useStableCallback(onConnected);

  useEffect(() => {
    const connection = createConnection(roomId);
    connection.on('connected', handleConnected);
    connection.connect();

    return () => connection.disconnect();
  }, [roomId, handleConnected]);
}
```

`useStableCallback` is the one implementation for callback stability; see [Stable Callback Refs for Effect Dependencies](./advanced-use-latest.md) for why it is not an always-stable ref.
