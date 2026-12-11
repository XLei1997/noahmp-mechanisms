import { useCallback, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { LockKeyhole, Plus, X } from "lucide-react";
import { useTranslation } from "./i18n";
import "./comparison.css";

type SchemeId = string | number;

function group<T extends SchemeId>(baseline: T, comparisons: readonly T[]) {
  return { baseline, comparisons: [...new Set(comparisons)].filter(id => id !== baseline) };
}

export function useComparison<T extends SchemeId>(initialBaseline: T, initialComparisons: readonly T[]) {
  const [configuration, setConfiguration] = useState(() => group(initialBaseline, initialComparisons));
  const { baseline, comparisons } = configuration;
  const selected = useMemo(() => [baseline, ...comparisons], [baseline, comparisons]);

  const setBaseline = (id: T) => setConfiguration(current => {
    if (id === current.baseline) return current;
    // Promoting a selected scheme keeps the original baseline in the group.
    return group(id, current.comparisons.map(option => option === id ? current.baseline : option));
  });
  const removeComparison = (id: T) => setConfiguration(current =>
    group(current.baseline, current.comparisons.filter(option => option !== id)));
  const toggleComparison = (id: T) => setConfiguration(current => {
    if (id === current.baseline) return current;
    const next = current.comparisons.includes(id)
      ? current.comparisons.filter(option => option !== id)
      : [...current.comparisons, id];
    return group(current.baseline, next);
  });
  const setGroup = useCallback((id: T, next: readonly T[]) => setConfiguration(group(id, next)), []);

  return { baseline, comparisons, selected, setBaseline, toggleComparison, removeComparison, setGroup };
}

const colors = ["#087c68", "#a75120", "#1f64ae", "#8e3c78", "#806214", "#4e5489", "#327483", "#855249"];
const patterns: readonly number[][] = [[], [8,4], [3,3], [11,4,2,4], [5,3], [11,5], [2,4], [7,3,2,3]];
export const comparisonColor = (index: number) => colors[index % colors.length];
export const comparisonDash = (index: number) => patterns[index % patterns.length];

export function SchemeBadge({ index }: { index: number }) {
  const { t } = useTranslation();
  return <span className="comparison-badge" style={{ "--scheme-color": comparisonColor(index) } as CSSProperties}>
    {index === 0 ? t("Baseline", "基准") : index}
  </span>;
}

export function ComparisonLegend({ items }: { items: readonly { index: number; label: string }[] }) {
  const { t } = useTranslation();
  return <div className="comparison-legend" aria-label={t("Chart series", "图表序列")}>
    {items.map(({ index, label }) => <span key={index}><SchemeBadge index={index}/>{label}</span>)}
  </div>;
}

type ComparisonControls<T extends SchemeId> = {
  baseline: T;
  comparisons: T[];
  selected: T[];
  setBaseline: (id: T) => void;
  toggleComparison: (id: T) => void;
  removeComparison: (id: T) => void;
};

export function ComparisonPicker<T extends SchemeId>({
  options, comparison,
}: {
  options: readonly { id: T; label: string }[];
  comparison: ComparisonControls<T>;
}) {
  const { t } = useTranslation();
  const { baseline, comparisons, selected, setBaseline, toggleComparison, removeComparison } = comparison;
  const available = options.filter(option => !selected.includes(option.id));
  const name = (id: T) => options.find(option => option.id === id)?.label ?? String(id);
  if (options.length < 2) return null;

  return <div className="comparison-picker" role="group" aria-label={t("Scheme comparison controls", "方案对比设置")}>
    <div className="comparison-fields">
      <label>
        <span><LockKeyhole size={14} aria-hidden="true"/> {t("Baseline scheme", "基准方案")}</span>
        <select value={String(baseline)} aria-label={t("Baseline scheme", "基准方案")} onChange={event=>{
          const choice = options.find(option => String(option.id) === event.target.value);
          if (choice) setBaseline(choice.id);
        }}>
          {options.map(option => <option key={option.id} value={String(option.id)}>{option.label}</option>)}
        </select>
      </label>
      <label>
        <span><Plus size={15} aria-hidden="true"/> {t("Add comparison scheme", "添加对照方案")}</span>
        <select value="" aria-label={t("Add comparison scheme", "添加对照方案")} disabled={!available.length} onChange={event=>{
          const choice = available.find(option => String(option.id) === event.target.value);
          if (choice) toggleComparison(choice.id);
        }}>
          <option value="" disabled>{available.length ? t("Choose a scheme", "选择方案") : t("All available schemes selected", "已选中全部可用方案")}</option>
          {available.map(option => <option key={option.id} value={String(option.id)}>{option.label}</option>)}
        </select>
      </label>
    </div>
    {comparisons.length > 0 && <div className="comparison-chips">
      {comparisons.map((id,index) => <button type="button" key={id} onClick={()=>removeComparison(id)} aria-label={t("Remove " + name(id), "移除 " + name(id))}>
        <SchemeBadge index={index+1}/><span>{name(id)}</span><X size={15} aria-hidden="true"/>
      </button>)}
    </div>}
  </div>;
}
