import { Tabs, TabsList, TabsTrigger } from "@app/ui/components/tabs/Tabs";
import { formatCount } from "./format";
import { BUCKETS, BUCKET_LABELS } from "./labels";
import type { Bucket } from "./queries";

interface BucketTabsProps {
  active: Bucket;
  counts: Record<Bucket, number>;
  onSelect: (bucket: Bucket) => void;
}

export function BucketTabs({ active, counts, onSelect }: BucketTabsProps) {
  return (
    <Tabs value={active} onValueChange={(value) => onSelect(BUCKETS.find((b) => b === value) ?? active)}>
      <TabsList aria-label="Bakken">
        {BUCKETS.map((bucket) => (
          <TabsTrigger key={bucket} value={bucket} trailing={formatCount(counts[bucket])}>
            {BUCKET_LABELS[bucket]}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
