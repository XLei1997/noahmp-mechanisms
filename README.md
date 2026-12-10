# Noah-MP Process Lab

[Open the interactive demo](https://xlei1997.github.io/noahmp-mechanisms/)

Compare two parameterization options under identical inputs. The lab uses a simplified soil column to illustrate runoff processes and separate comparisons to explore rain–snow partitioning, canopy radiation and resistance to soil evaporation.

## Explore the lab

- **Runoff and groundwater (RUN)** compares eight options. Rotate the soil columns, select a time step, or open **View principles** to see the fluxes behind the runoff response.
- **Rain and snow (PTP), canopy radiation (RAD), and evaporation resistance (SFR)** each have shared controls, response curves and explanatory diagrams.
- **Rainfall sources and CSV** lets you replay the 20 July 2021 Zhengzhou storm or import your own series. The CSV uses `time` for the start of a continuous, evenly spaced interval and `precip_mm` for its rainfall amount. Timestamps without an explicit offset use China Standard Time (UTC+08:00). Import and calculation run locally in the browser.

Add `?event=demo` to open the uniform rainfall example or `?event=zhengzhou-2021#run-principles` to open the runoff diagnostics for Zhengzhou.

## What the storm replay represents

The replay uses 24 observed hourly amounts at the Zhengzhou National Meteorological Station, from 08:00 on 20 July to 08:00 on 21 July 2021 (UTC+08:00). The total is 624.1 mm and the 16:00–17:00 interval has the highest intensity, 201.9 mm/h. The demo selects the 24 hourly observations from the supplementary sheet and formats interval-start timestamps. The reported rainfall amounts are retained.

- Zhang, C., Wang, Z., and Kong, N. (2026). *Urban Flood Resilience in Climate Transition Zones: Diagnosing a Precipitation Regime Shift Towards Re-Benchmarking Design Standards—Evidence from Zhengzhou, China*. *Water*, 18(19), 2428. Supplementary Table S2, sheet `S2_hourly_720event`. The source article is licensed under Creative Commons Attribution 4.0 International. [DOI](https://doi.org/10.3390/w18192428) · [Supplement](https://pub.mdpi-res.com/water/water-18-02428/article_deploy/water-18-02428-s001.zip) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- State Council Disaster Investigation Team (2022). *Investigation report on the 20 July 2021 extreme rainfall disaster in Zhengzhou, Henan*, section I. The report corroborates the 24-hour and hourly rainfall benchmarks. [Official report in Chinese](https://www.mem.gov.cn/gk/sgcc/tbzdsgdcbg/202201/P020220121639049697767.pdf)

The runoff results and pathway contributions come from a four-layer teaching soil column with an idealized aquifer. The initial soil wetness and hydraulic conductivity are assumed. The actual site conditions remain unconfirmed in the demo. A catchment flood reconstruction additionally requires spatial rainfall, soil information, streamflow observations and channel routing.

## Model references and software notices

- He, C., et al. (2023). *The Community Noah-MP Land Surface Modeling System Technical Description Version 5.0*. NCAR Technical Note NCAR/TN-575+STR. [DOI](https://doi.org/10.5065/ew8g-yr954) · [Technical note PDF](https://www2.mmm.ucar.edu/wrf/users/physics/phys_refs/LAND_SURFACE/noah_mp_tech_note.pdf)
- He, C., et al. (2023). *Modernizing the open-source community Noah with multi-parameterization options (Noah-MP) land surface model (version 5.0) with enhanced modularity, interoperability, and applicability*. *Geoscientific Model Development*, 16, 5131–5151. [DOI](https://doi.org/10.5194/gmd-16-5131-2023)
- The diagrams and browser calculations were created for this teaching demo. The National Center for Atmospheric Research developed Noah-MP with university partners. The community code and its terms are available from the upstream repository. [NCAR Noah-MP](https://github.com/NCAR/noahmp) · [UCAR software terms](https://github.com/NCAR/noahmp/blob/master/LICENSE.txt)
- The site includes React, React DOM, Scheduler and Lucide icons. Build output includes the corresponding license notices and the Vite MIT notice. [Bundled dependency notices](https://xlei1997.github.io/noahmp-mechanisms/third-party-licenses.md) · [Vite notice](public/vite-license.txt)

## Build and publish

With Node.js 24 or newer, run:

```sh
npm ci
npm run dev
```

`npm run build` generates the static site and license notices under `dist/`. Use `npm run preview` to inspect the production build. GitHub Pages publishes the `docs/` directory on `main`. To update the site, replace its static output with the contents of `dist/`, including `.nojekyll` and both license files.
