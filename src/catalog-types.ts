export type CategoryId = "atmosphere" | "canopy" | "energy" | "snow" | "soil" | "hydrology" | "vegetation" | "special";
export type DemoId = "run" | "ptp" | "rad" | "sfr" | "cover" | "compaction" | "albedo";

export type ProcessEntry = {
  id: string;
  category: CategoryId;
  title: string;
  summary: string;
  mechanism: string;
  inputs: string;
  outputs: string;
  sources: { label: string; path: string }[];
  flag?: string;
  options?: { value: string; name: string; detail?: string; status?: string }[];
  demo?: DemoId;
  scope?: string;
};
