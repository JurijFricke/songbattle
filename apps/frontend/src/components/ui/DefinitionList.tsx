import type { ReactNode } from "react";

interface DefinitionListProps {
  className: string | undefined;
  entries: readonly (readonly [term: string, description: ReactNode])[];
}

const DefinitionList = ({ className, entries }: DefinitionListProps) => (
  <dl className={className}>
    {entries.map(([term, description]) => (
      <div key={term}>
        <dt>{term}</dt>
        <dd>{description}</dd>
      </div>
    ))}
  </dl>
);

export default DefinitionList;
