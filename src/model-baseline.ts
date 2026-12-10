export const version = "v5.2.1";
export const revision = "17751dcd7a2442a3c57138f530f523daf08dc1c5";
export const upstream = "https://github.com/NCAR/noahmp";
export const releaseUrl = upstream + "/releases/tag/" + version;
export const upstreamFile = (path: string) => upstream + "/blob/" + revision + "/" + path;

export const snowReferences = {
  cover: { label: "Abolafia-Rosenzweig et al. (2025)", url: "https://doi.org/10.1029/2024MS004704" },
  compaction: { label: "Abolafia-Rosenzweig et al. (2024)", url: "https://doi.org/10.1029/2023MS003869" },
  snicar: { label: "Lin et al. (2025)", url: "https://doi.org/10.1175/JHM-D-24-0082.1" },
};
