---
title: Use Activity Component for Show/Hide
impact: MEDIUM
impactDescription: preserves state/DOM
tags: rendering, activity, visibility, state-preservation
---

## Use Activity Component for Show/Hide

Use React's `<Activity>` to preserve state/DOM for an expensive panel that frequently toggles visibility and must keep its state while hidden: a collapsible side panel, an inactive tab body. Dialog and popover bodies keep the `{open && <DialogContent …/>}` mount guard, so their children mount only when visible.

**Usage:**

```tsx
import { Activity } from 'react';

function FiltersPanel({ isOpen }: Props) {
  return (
    <Activity mode={isOpen ? 'visible' : 'hidden'}>
      <ExpensiveFilterTree />
    </Activity>
  );
}
```

Avoids expensive re-renders and state loss.
