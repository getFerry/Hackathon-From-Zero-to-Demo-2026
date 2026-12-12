import { Tabs, TabsList, TabsTrigger } from "@app/ui/components/tabs/Tabs";
import { FILTER_LABEL, FILTERS, type Filter } from "./labels";

interface MappingFilterProps {
  value: Filter;
  counts: Record<Filter, number>;
  onChange: (filter: Filter) => void;
}

export function MappingFilter({ value, counts, onChange }: MappingFilterProps) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as Filter)}>
      <TabsList variant="pill" size="md" aria-label="Show columns">
        {FILTERS.map((f) => (
          <TabsTrigger key={f} value={f} trailing={counts[f]}>
            {FILTER_LABEL[f]}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
