# Noah-MP Process Lab

[Open the interactive demo](https://xlei1997.github.io/noahmp-mechanisms/)

Select **Watch the tour** on the homepage for a [52-second introduction](public/intro/noahmp-tour-zh.mp4) with synthesized Mandarin narration (Microsoft Kangkang). The [Chinese](public/intro/narrated-zh.vtt) and [English](public/intro/narrated-en.vtt) subtitles follow the site language and can be switched in the player. The video loads only on demand. Its visuals use the lab's own terrain renderer, formula panels, study map and published evaluation summary (Lei et al., 2025). The [original silent edition](public/intro/noahmp-tour.mp4) is also available with [Chinese](public/intro/tour-zh.vtt) and [English](public/intro/tour-en.vtt) subtitles.

The paired animations use the teaching model with 30 mm/h for three hours and 58% initial relative soil wetness. The next example uses the Zhengzhou 2021 rain series, RUN6, loam and 30% initial wetness. [Reopen the source comparison](https://xlei1997.github.io/noahmp-mechanisms/?lang=en#run-source?view=heat&runs=RUN3,RUN4,RUN6&soil=6&metric=total&stat=cancel&layer=cancelled) and choose the Zhengzhou cell in RUN6 to inspect the three-minute contributions at step 164.

Browse eight categories of land-surface physics in the NCAR Noah-MP [v5.2.1 release](https://github.com/NCAR/noahmp/releases/tag/v5.2.1), commit `17751dcd7a2442a3c57138f530f523daf08dc1c5`.

Search by process, scheme, switch name, or source module. Each entry traces model inputs, physical relationships and outputs, with links to the pinned implementation. The catalog covers all 32 integer physics options and five SNICAR logical switches in [the configuration type](https://github.com/NCAR/noahmp/blob/17751dcd7a2442a3c57138f530f523daf08dc1c5/src/ConfigVarType.F90), plus the principal fixed processes and special surface branches. Option comparisons describe the model's behavior and identify dependencies on host configuration or external inputs. Use the **7 interactive labs** filter to explore the teaching animations and controlled Fortran samples.

## Reading the equations

Open the [process guide](https://xlei1997.github.io/noahmp-mechanisms/?lang=en&process=run#process-catalog). Each of the 64 entries includes an equation or decision rule, its physical interpretation, symbol definitions, applicable units and a link to lines in the pinned NCAR source. The guide uses compact notation and can regroup algebra or convert rates to depths. Read the linked branch for all guards, iterative solves, table definitions and host-specific dependencies. The equation panels describe the physical model. The separate teaching labs retain their existing level of approximation.

Fifteen entries include option-specific panels for 55 switch values. Use the formula buttons to inspect the current selection. Change the baseline and comparisons in the existing picker below. The guide also includes a single-step Schaake exercise with ice adjustment set to one, an inactive hydraulic conductivity floor and zero subsequent saturation overflow. The two sliders change only this exercise.

KaTeX renders static formulas locally as HTML with accessible MathML. See the generated third-party notices for the license. Run `node --test scripts/test-formulas.mjs` after changing the equations. Set `NOAHMP_ROOT` to a local checkout of the pinned revision to check referenced paths and line intervals as well.

## Follow one step of the animation

Open [Live math](https://xlei1997.github.io/noahmp-mechanisms/?lang=en&event=demo#run-calculation) or [公式联动](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh&event=demo#run-calculation). Choose RUN1–RUN8, then pause, scrub or advance one step. The equation under each soil column opens the calculation for that scheme. The experiment link preserves the selected calculation stage as well as the time, schemes and forcing.

- Partition uses the state **before** the step. The animation shows the soil **after** the step. All schemes receive the same liquid input. Their states can diverge after the first step.
- Infiltration is limited by available top-layer storage and downward transfer. Overflow is added to the scheme’s initial surface runoff.
- The step input equals infiltration plus surface runoff. Total runoff adds discharge from below the surface, which can include previously stored water. The animation shows rates (mm/h) and the calculation shows depths (mm). The difference table separates initial partition and overflow contributions for one step, elapsed time or the full simulation.

These equations document the four-layer teaching solver in [runoff.ts](src/runoff.ts). Use the guide for the pinned model relationships and the Fortran samples for offline routine outputs. The phase, canopy-gap and surface-resistance experiments also have live calculations. Unavailable external phase information and unrecorded intermediate variables are identified explicitly.

Run `node --test scripts/test-run-*.mjs` to check the solver traces and substitutions.

## Compare the teaching model with the compiled soil-water module

[Open the cross-event heatmaps](https://xlei1997.github.io/noahmp-mechanisms/?lang=en#run-source?view=heat&runs=RUN3,RUN4,RUN6&soil=6&metric=surface&stat=peak) · [跨事件热图](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#run-source?view=heat&runs=RUN3,RUN4,RUN6&soil=6&metric=surface&stat=peak)

[Explore runoff contributions and cancellation](https://xlei1997.github.io/noahmp-mechanisms/?lang=en#run-source?view=heat&runs=RUN3,RUN4,RUN6&soil=6&metric=total&stat=cancel&layer=cancelled) · [过程贡献与抵消量](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#run-source?view=heat&runs=RUN3,RUN4,RUN6&soil=6&metric=total&stat=cancel&layer=cancelled)

The process maps use signed water-balance terms from the same paired interval. For total runoff, the net gap equals the sum of the differences in initial runoff, overflow after soil redistribution, and subsurface discharge. Surface runoff uses the first two terms. Net infiltration reverses both signs because the water input is shared. Subsurface runoff only has one direct term. The overflow term excludes internal transfers between soil layers. Effects of soil water on later partition and discharge can enter those terms too. These accounting identities do not establish independent causal effects or skill against observations.

Select **Dominant process** to compare the largest absolute term in each cell. Select a specific process to display its signed contribution. The selected process opens on both animated columns and in the equation panel. The CSV includes the three contributions, their sum of magnitudes, the offset, the cancellation percentage, and the dominant term or tied terms. Inactive terms and unverified values stay blank.

For terms with positive sum P and negative magnitude sum N, the offset is min(P, N) mm. Cancellation is 100 × 2 × min(P, N) / (P + N) percent. A negligible denominator (below 1e−10 mm) or a single applicable term leaves the percentage undefined. Cumulative results first aggregate each signed term over the common window. Individual process peaks from different steps are never added together.

Hold the soil texture and set of runoff schemes fixed. Select rainfall events (rows) and initial water content as a percentage of saturation (columns). All panels share a scale centered on zero. Each cell shows a signed difference in mm, calculated as source minus teaching for the same inputs. Blue means a lower value in the source run and orange means a higher value.

- **Largest 3-minute gap** selects the first interval with the largest absolute difference in step amounts.
- **Largest cumulative gap** takes the difference between running totals at each step and selects the first maximum in absolute value.
- **End of event** compares totals at the end of the full simulation, including any rain-free tail. Rainfall totals and window lengths vary across events.
- **Largest 3-minute offset** uses the first step with the greatest amount of mutual cancellation, including cases where the net difference is small. A zero maximum selects the first interval.

Open a cell or the largest-gap summary to view its exact interval on the hydrographs, synchronized soil columns and equations. In cumulative mode the equations still show a single 180-second step. The heatmap link preserves the grid settings. The CSV records the signed differences and timing, with explicit status and empty result fields for unverified cells. Hatched cells never enter the color scale or the maximum. Model differences alone cannot establish which scheme is more accurate.

[Compare three schemes at the onset of BATS overflow](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#run-source?run=RUN4&storm=heavy&soil=6&wet=85&step=10&phase=soil&span=0&runs=RUN3,RUN4,RUN6&metric=surface&mode=step) or [open the paired experiment](https://xlei1997.github.io/noahmp-mechanisms/?lang=en&event=demo#run-source). The rainfall, soil and initial wetness selectors apply to every checked scheme. A solid line is the Fortran result and a dashed line is the teaching calculation. The second plot shows their signed difference (source − teaching) for each scheme, in mm per 3-minute interval or cumulative mm through the selected step.

Click a line in either plot to pause, select the scheme and inspect the corresponding step in the animation and equations. Choose a scheme in the legend to disambiguate overlaps. The arrow keys step through time on a focused plot. The rightmost time in each row jumps to the first maximum absolute gap for that scheme and metric. The equations always use the selected 180-second interval, including when the curves are cumulative. The mechanism tab initially follows the selected flux and its step contributions. A large cumulative difference may have built up earlier.

The share link preserves the selected group, focused scheme, common inputs, step, metric, aggregation and mechanism. Existing single-run links remain supported. The bilingual CSV includes per-step and cumulative values for all verified selections. Unavailable configurations stay visible and are omitted from the curves and CSV.

The right column replays a double-precision [Fortran driver](scripts/column.f90) calling the unmodified [SoilWaterMain in NCAR/noahmp v5.2.1](https://github.com/NCAR/noahmp/blob/17751dcd7a2442a3c57138f530f523daf08dc1c5/src/SoilWaterMainMod.F90#L140-L263). The browser runs the existing [teaching model](src/runoff.ts) for the same rainfall sequence, layer thicknesses (0.1, 0.3, 0.6 and 1 m), initial fractional saturation, porosity and saturated conductivity. The parameters come from [NoahmpTable.TBL](https://github.com/NCAR/noahmp/blob/17751dcd7a2442a3c57138f530f523daf08dc1c5/parameters/NoahmpTable.TBL), STAS 3, 6 and 12. Both start with a uniform unfrozen profile. Set slope factor 1, no evapotranspiration, no tile drainage and no urban or wetland processes. The column experiment omits atmospheric coupling, snow, canopy and channel routing. Disagreement between these controlled calculations cannot establish accuracy.

- The grid contains 570 complete paired runs (117,180 time steps) from five initial wetness levels and six forcings. Synthetic forcings include five hours of drainage after rain. The Zhengzhou replay ends with the 24-hour station record cited below. The prescribed soil is illustrative. There is no interpolation across inputs.
- Surface and subsurface switches use equal IDs. RUN1 starts with matching water-table depth and different storage–depth relations. It excludes 36 cases with the initial water table inside a uniformly unsaturated soil profile. RUN2 diagnoses its own depth. RUN5 needs lateral boundary information outside this experiment. RUN8 excludes 24 complete trajectories through a conservative branch screen for the possible uninitialized input described below. Unavailable cases never substitute another run or zero.
- Each main step is 180 s. Three 60 s substeps solve soil water. The main routine returns final surface and subsurface depths in mm. A separate probe repeats the substep calls for diagnostics and checks the surface sum against the actual output. Net infiltration is the liquid input less final surface runoff, which includes saturation overflow. Multiplying the last substep infiltration rate by 180 s would give a different quantity.
- In the non-groundwater schemes a diagnostic re-evaluates the teaching partition using the source's starting profile. The difference between the two teaching evaluations measures the effect of changing that profile under the teaching rule. The remainder combines formulation, parameters and substepping. This reference-dependent split leaves both trajectories unchanged.
- The paired files in [src/column-runs](src/column-runs) use 13 little-endian float64 values per step. The [index](src/column-runs/index.json) gives field order, byte offsets, SHA-256, soil parameters and forcing rates. The last two fields are amounts over the first 60 s. Depth and aquifer storage slots are read only for the applicable options. A file loads on demand for the selected scheme and texture.

To regenerate with Python 3.9+ and GNU Fortran, use the pinned source tree described below. The generator checks the 37 source modules and table before compiling and validates every trajectory before writing files. On Windows use an ASCII-only build path.

```sh
python scripts/build-column.py ../noahmp-v5.2.1 --work ../paired-column-build
node --test scripts/test-column.mjs scripts/test-column-links.mjs scripts/test-column-series.mjs scripts/test-column-matrix.mjs scripts/test-column-heat-tools.mjs scripts/test-column-budget.mjs scripts/test-column-layers.mjs
npm run build
```

## Find your way around

Start from the [home page](https://xlei1997.github.io/noahmp-mechanisms/?lang=en) to watch a storm, compare schemes, or look up a region. The [feature directory](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#features) separates available tools, ongoing work on regional coverage and capabilities outside this site. Expand an available category for all its links. The counts follow the catalog and validated study index.

Press `/` outside a form field to search in either language. Search by a question, scheme code, region, event, or DOI. Try `RUN3 vs RUN6` to open a paired replay. The process guide distinguishes interactive experiments from entries with explanatory material only. The runoff lab keeps the animation, results and flow paths in the main row. **More tools** opens the five remaining tools. **Key terms** explains the baseline, parameters and schemes.

Explicit language links take precedence over saved preferences. A new visitor with a Chinese browser locale starts in Chinese. All other new visitors start in English. Run `node --test scripts/test-site-search.mjs` with Node 24 to check the index and destinations.

## Start with one question

The [Chinese start page](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh) and [English start page](https://xlei1997.github.io/noahmp-mechanisms/?lang=en) offer four short experiments. Each starts with a specified set of schemes. The process guide and experimental controls share one selection per process during navigation.

- [Where does the rain go?](https://xlei1997.github.io/noahmp-mechanisms/?event=demo&lesson=runoff#process-lab) Follow RUN1 and RUN6 through one storm, check the budget, and inspect published results by climate.
- [Surface routines](https://xlei1997.github.io/noahmp-mechanisms/?event=demo&lesson=code#run-routines) Inspect precomputed single-step results under controlled inputs.
- [Schemes × parameter sets](https://xlei1997.github.io/noahmp-mechanisms/?lang=en&event=demo&lesson=params#run-factors) Run three schemes at four conductivities. Play through the groups or select any bar. The [single-parameter view](https://xlei1997.github.io/noahmp-mechanisms/?event=demo#run-parameters) also lets you inspect scheme-specific parameters.
- [RUN and water stress](https://xlei1997.github.io/noahmp-mechanisms/?event=demo&lesson=bridge#run-bridge) Compare stress functions using the teaching column’s relative wetness, the selected STAS soil and a Jarvis conductance calculation. A four-way comparison shows how the sensitivity to RUN changes with the stress function. Relative transpiration is a one-way diagnostic under a fixed atmosphere. The lab omits feedback to the soil column and does not predict total ET.

## Crossed runoff experiment

[中文交叉试验](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh&event=demo&lesson=params#run-factors) starts with a 90 mm storm. Each of up to eight RUN schemes is tested with each of up to eight distinct soil settings. All combinations use the same rainfall, initial relative wetness and boundary choice. P0 uses the replay conductivity and a saturated water content of 0.42 m³/m³. Changing saturation capacity changes initial soil water in the 2 m profile. The lookup preset changes only SATDK and MAXSMC for [STAS classes 3, 6 and 12](https://github.com/NCAR/noahmp/blob/17751dcd7a2442a3c57138f530f523daf08dc1c5/parameters/NoahmpTable.TBL#L786-L821). SATDK is converted to mm/h and rounded to two decimals. Other presets are illustrative.

The grouped bars show full-window results from the teaching column. For one bar `Yij`, the scheme effect is `Yi0 − Y00`, the parameter effect is `Y0j − Y00` and the interaction is `(Yij − Yi0) − (Y0j − Y00)`. Adding all three reconstructs the change from the reference. The top strip separately partitions the sum of squared deviations from the grand mean into row, column and residual terms with equal cell weights. A parameter set is treated as one factor even when two values change. Shares are undefined for constant or one-dimensional grids. They describe this design only and cannot establish predictive accuracy or parameter uncertainty in a basin.

Download the current plot as SVG and the complete matrix with contrasts as UTF-8 CSV. A share link stores all parameter pairs, metric and selected cell with the replay inputs. Links for imported events include the event title and rainfall series. Run `node --test scripts/test-effects.mjs scripts/test-porosity.mjs` with Node 24 for the numeric checks.

## Published evaluations

[Open the interactive world map](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-map) or [start with Nuxia](https://xlei1997.github.io/noahmp-mechanisms/?lang=en#study-map-lei-2025). This independent site was created by [Xiangyong Lei](https://github.com/XLei1997) with Codex. The bilingual [study index](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-index) combines the [original collection](src/study-data.ts), [regional evaluations](src/atlas-additions.ts) and the [weekly data file](public/evaluations.json). Each entry records its DOI, experimental setting, finding, limits, process IDs, related schemes and a separate classroom exercise. Tags are cross-version links between formulations. Entries with unverified scheme numbers link only to processes. Loading a set of tags changes the scheme selections in the respective independent labs. It does not import forcing, routing, validation data, or the full model setup.

- [Daily discharge by climate](https://xlei1997.github.io/noahmp-mechanisms/?event=demo&lesson=runoff#papers) uses the published KGE, RMSE and MAE from [Hamitouche et al. (2025), Tables 1–3](https://hess.copernicus.org/articles/29/1221/2025/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The display calculates within-column ranks and signed differences from the rounded table entries. RUN5 was outside the study.
- [Sensitivity by flux](https://xlei1997.github.io/noahmp-mechanisms/#study-sensitivity) plots Sobol total-effect indices reported by [Zheng et al. (2019), Table 2](https://doi.org/10.1029/2017WR022236). These indices describe variation within the authors’ ensemble. They cannot establish the accuracy of the teaching model.

### Regional and process evidence

The [regional comparison](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-climate) and [process sensitivity](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-sensitivity) views use the same filters. The interactive tables from the individual papers remain available under Original interactive figure. The CSV includes the applied filters, original findings, source links and references used for suggestions.

The support metadata in `src/support-atlas.json`, `support-first.json` and `support-last.json` are keyed by the study ID or the stable audit number. Fields in order are country codes, province or state, basin, study scale, climate labels, evaluated targets, related processes and study design. Multiple labels are comma separated. An empty geographic or process label means unconfirmed. The internal STC tag stands for stomatal conductance here and does not refer to the Noah-MP snow–soil temperature option. Check the original process description before tagging. Do not derive climate from a pin or assign national coverage to a local study.

### Inferred climate coverage

[Explore the overlays](https://xlei1997.github.io/noahmp-mechanisms/?lang=en#study-climate?target=all&origin=geo) or [open the map at Nuxia](https://xlei1997.github.io/noahmp-mechanisms/?lang=en#study-map-lei-2025?kg=1). The 432 eligible records have 65 paper-based climate labels and 157 geographic overlays, with 23 in common. Another footprint is available on the Yellow River study page outside the comparison set. Counts refer to records. Several studies can use the same reference geometry.

The original climate tags and the spatial index in `src/kg-data.json` are independent. Regional outlines only describe geographic context. For example a study of sites in the western US may have sampled a small part of the western states. Basin areas are reconstructed or generalized references. Modeled grid envelopes can contain unobserved locations. A point samples just its own pixel. `scripts/kg-scopes.json` records location sources and distinguishes published coordinates from reference positions. Leave uncertain locations unclassified. Add sources to this manifest only after checking the study location. A weekly candidate does not automatically receive a climate label.

The 1991–2020 reference climatology uses [Beck et al. (2023)](https://doi.org/10.1038/s41597-023-02549-6), [Köppen–Geiger v2](https://doi.org/10.6084/m9.figshare.21789074.v2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We aggregated the 30 arcsecond grid over reference polygons and sampled sites. The map shows a nearest-neighbour 0.1° overview recolored by major class. Full-resolution cell centres inside the polygons contribute spherical cell areas using a mean Earth radius of 6371.0088 km. Each subtype share uses classified area as denominator. The total includes unclassified cells. Intersections of any size remain visible and small patches can be sensitive to boundary approximations. Nested basins are never summed. Site groups retain every location with no area estimate. Never attribute a paper’s performance to each intersected type.

To rebuild the climate estimates, use Python with numpy, rasterio, Pillow, shapely and pyshp 2.3.x. Extract `1991_2020/koppen_geiger_0p00833333.tif` from [the source archive](https://figshare.com/ndownloader/files/61012822) (MD5 7fc2f5a15d4f5fe0ce59c9a9b502aa09). Put `ne_10m_admin_0_countries.zip` and `ne_10m_admin_1_states_provinces.zip` from [Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) in a local folder called natural. Run from the repository root with a scratch folder outside the repository.

```sh
python scripts/kg-basins.py --cache ../scratch --out ../scratch/basins.geojson
python scripts/build-climate.py ../scratch/1991_2020/koppen_geiger_0p00833333.tif --natural ../scratch/natural --basins ../scratch/basins.geojson
node --test scripts/test-support.mjs
```

The calculations reuse the simplified references in public/map for the Han, Yarlung Tsangpo, USGS basins and several regional outlines. See the map credits below for source details. The remaining drainage references use [HydroBASINS v1c level 9](https://www.hydrosheds.org/products/hydrobasins), [Lehner & Grill (2013)](https://doi.org/10.1002/hyp.9740). [HydroSHEDS v1](https://data.hydrosheds.org/file/technical-documentation/HydroSHEDS_TechDoc_v1_4.pdf#page=29) © World Wildlife Fund, Inc. (2006–2022), used under license. WWF has not evaluated these estimates and provides no warranty. Keep downloaded and derived HydroBASINS polygons outside the published tree. Only the climate summaries are distributed.

Add tags to new evaluations only after checking their scope and outcomes. Add any new place translations to `support-places.json`. A synthesis in `support-guides.ts` is shown only if the filtered set contains all cited studies. Multiple publications can share a run ensemble. Counts measure coverage only. Run `node --test scripts/test-support.mjs` after changes.

### Literature radar

[Explore the 346-record usage review](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-audit). The fixed DOI cohort in [audit.json](src/audit.json) is separate from the curated regional recommendations. The data include study-specific summaries, publication metadata and links to the original sources. The review distinguishes simulation reports, reuse of outputs, other uses, and unresolved cases. It includes data, software and a dissertation. Counts describe records, not independent replications. In particular, #166 and #235 represent one Heihe study in two languages, and #300 and #308 share a European ensemble.

Each record number is permanent. Keep it stable when updating evidence or refreshing the discovery index. Each option pairs a role (c for compared, f for used, l for listed only) with the paper’s name or code, or null if the option remains unknown. Empty fields carry no numeric meaning. Option numbers may differ across publications. A method or results passage can support an individual setting without identifying an entire configuration. Coordinates are approximate navigation anchors. Full means that relevant passages were checked, not that every page was reviewed. Abstract and title indicate narrower evidence. Use the study link and source locator in the CSV to inspect details.

[Browse evaluations and citation leads](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-radar). The 2026-12-24 release adds 73 DOI-checked evaluations to the previous 32. Each new record reports its design, study area, findings, transfer limits, next test, evidence source and whether the abstract or full text was checked. Study locations identify geographic context unless a study extent is documented. Each row represents a publication. Scores for routed systems, coupled models, model variants and different validation periods should be interpreted within their original design.

[OpenAlex](https://openalex.org/) supplies the separate bibliographic snapshot. The [builder](scripts/build-radar.py) queries articles with DOIs that cite [Niu et al. (2011)](https://doi.org/10.1029/2010JD015139) or [Yang et al. (2011)](https://doi.org/10.1029/2010JD015140) and adds records from a title and abstract search for Noah-MP or NoahMP. It excludes items flagged as retracted. To refresh, run `python scripts/build-radar.py <new-empty-cache-directory>` with Python 3.9+ and requests. Reuse the same directory only when resuming that snapshot. Check the new counts and run `node --test scripts/test-radar.mjs` before publication.

The snapshot retains DOI, publication year, first author, title and a bitmask (1 cites Niu, 2 cites Yang, 4 name in title, 8 name in abstract). No abstract text is published. At load time the reviewed collection takes precedence by case-insensitive DOI, then explicit mentions, then citations. Metadata coverage varies, especially abstract availability. Only reviewed evaluations participate in the regional map and study suggestions. The snapshot date and the weekly review date are independent. Filtered CSV exports keep study scope and the evidence category.

### Study outlines and reference maps

On the atlas, scroll over the map to zoom around the cursor, drag to pan or press Home with the map focused to restore the world view. Scrolling outside the map moves the page. Search for a region and variable, select a suggestion, or press Enter for the first result. The browser fragment preserves the selected study, question and optional target. A link containing a question shares its text with anyone who receives the link. An unverified combination remains unconfirmed even when a paper covers the same region.

- China’s national outline uses the supplied National Fundamental Geographic Information System 1:4,000,000 national boundary lines (国界线, BOU1_4M). [Preprocessing](scripts/china_boundary.py) inverts the Beijing 1954 Lambert projection, constructs closed land polygons and keeps the ten separate offshore strokes open. No local datum adjustment was supplied. Generalized paths are for geographic orientation only. Raw files and attributes are excluded. This source is separate from Natural Earth and no open license for it is asserted.
- To regenerate the Earth layers, install pyshp, pyproj and Shapely 2, then run `python scripts/map-earth.py "/path/to/国界线.shp" [cache-directory]` with the matching .shx, .dbf and .prj alongside the input. Omit the optional cache directory to use the default.

[Explore the map](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-map) or [compare the four Yarlung Tsangpo gauges](https://xlei1997.github.io/noahmp-mechanisms/?lang=zh#study-map-yang-yarlung-2024). Select a pin, search for a place, or choose a paper to fit its area. Several papers can share a pin. The paper selector updates the evidence and geometry together. Use the target button to refit and the globe to reset. The scale bar approximates east–west distance at the map center in the equirectangular projection.

The map distinguishes catchment references, simulation domains, coordinate limits and geographic context. A reference boundary cannot establish which cells or gauges were evaluated. Pins are approximate anchors. Leader lines connect displaced pins to their anchors. Station studies do not get artificial area buffers. Studies with no representative location remain accessible in the list. A new weekly record without an entry in [map-areas.ts](src/map-areas.ts) carries an unconfirmed boundary. Add a reviewed geometry by paper ID when available. Run `node --test scripts/test-map.mjs` after changing map data.

- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public domain data supply the 1:110m overview land, 1:50m regional land, and 1:10m river and lake centerlines, lakes, other international boundaries, province and state lines, names and regional context. The lines are generalized at display scale. They are for geographic orientation only. The western US contextual outline follows the [contiguous states of the Census West](https://www.census.gov/programs-surveys/economic-census/guidance-geographies/levels.html). The Pacific coast reference uses Washington, Oregon and California. Both provide context for studies whose precise basin or grid masks remain unconfirmed.
- [HydroATLAS v1.0](https://doi.org/10.6084/m9.figshare.9890531), [Linke et al. (2019)](https://doi.org/10.1038/s41597-019-0300-6), with topology from [Lehner and Grill (2013)](https://doi.org/10.1002/hyp.9740), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The map merges upstream BasinATLAS level 8 units for the [four Yarlung Tsangpo gauges](https://hess.copernicus.org/articles/29/1033/2025/) and the [Han headwater confluence](https://gmd.copernicus.org/articles/7/2517/2014/). It clips and simplifies RiverATLAS reaches with upstream areas of at least 1,500 and 400 km² respectively. Each outlet unit is included in full. These reconstructed drainage areas can differ from the cited study masks.
- Map services and data available from U.S. Geological Survey, National Geospatial Program. Simplified [USGS WBD](https://www.usgs.gov/national-hydrography/watershed-boundary-dataset) areas cover Missouri (HUC 10), Sacramento (1802) and San Joaquin (1804). Missouri is the parent region for the 50 sampled basins. The 12 MOPEX reference basins use [NLDI upstream delineations](https://api.water.usgs.gov/docs/nldi/basin/) including each outlet unit. The Amite area differs by about 6.5% from the MOPEX listing.
- The [Liu and Zhu (2022) terrain classification](https://doi.org/10.5281/zenodo.6432940), version 2022.1, provides a simplified Tibetan Plateau landform reference. [Bieri et al. (2024)](https://doi.org/10.5281/zenodo.13061970) supply the four corner cell centers of a 4 km WRF grid in Brazil. Straight lines between them approximate the footprint. [Devanand (2025)](https://doi.org/10.5281/zenodo.13836371) supplies the 4 km southeastern Australia domain, rounded to six decimal places. All three use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [Alps simulation domain](https://tc.copernicus.org/articles/20/609/2026/) and [northern Xinjiang extent](https://www.mdpi.com/2072-4292/16/3/594) follow published coordinate limits.

[Earth](scripts/map-earth.py), [Asia](scripts/map-asia.py), [US](scripts/map-us-basins.py) and [plateau](scripts/map-plateau.py) extraction scripts document the source versions and preparation steps. The map loads precomputed local SVG paths from [public/map](public/map/) on demand. No third-party tile key, external GIS connection or Python runtime is needed by visitors.

Questions are matched locally to place aliases, variables and scheme codes. A suggestion is a starting point for a test within the setting described in the paper. No location data or questions are sent to a language model. Different datasets, periods, calibration, scales, and regional coverage limit what can be inferred from cross-paper comparisons. See [Yang et al. (2024)](https://doi.org/10.1360/TB-2023-0091) and [Lei et al. (2025)](https://doi.org/10.1016/j.jhydrol.2025.132686) for two evaluations in the Yarlung Tsangpo basin.

### Weekly data updates

A scheduled Codex task on the maintainer’s device searches for published evaluations and checks their sources. This requires the device and its connected services to be available. The [updates view](https://xlei1997.github.io/noahmp-mechanisms/#study-updates) shows the last successful check and the date each addition entered the feed.

1. Review the latest main branch, then check the publication, DOI, study region, reference data, variable and time period against the original paper. Keep preprints and unverified findings out. Search for duplicates across both bundled collections and the feed.
2. Append an object with `added`, `study`, and `area` to [public/evaluations.json](public/evaluations.json). Follow the existing bilingual examples. Include verified process IDs, region aliases, supported [target names](src/validate-evaluations.ts), an approximate marker (both coordinates null when unlocated), evidence limits and a separate teaching prompt. Omit `candidate` unless the cited comparison directly supports the suggestion for the specified targets. Unknown scheme IDs use an empty list. Only update `checked` after a successful search.
3. Run `node scripts/check-evaluations.mjs` with Node 24. The same validation runs before the browser accepts an update. Reject broken inputs and preserve the previous publication if validation fails.
4. For a data-only release, update both `public/evaluations.json` and `docs/evaluations.json` with identical content in a single commit on the latest main branch. The published site fetches this file on load. Verify the public JSON, map, linked study and experiment after Pages deploys. A full Vite build copies the file from public to dist. When loading a feed fails, the page explicitly identifies the bundled fallback.

## Explore the lab

Choose a **Baseline scheme** and add any available comparison schemes. Remove individual comparisons while keeping the baseline visible. The baseline uses a solid line and alternatives use numbered badges and dashed curves. The runoff lab offers **Show differences from baseline** and reports cumulative differences in the water-balance table.

In the [runoff scene](https://xlei1997.github.io/noahmp-mechanisms/?lang=en&event=zhengzhou-2021#run-stage), **Play** advances the rainfall record. **Animate this step** holds the selected time and repeats the motion at the current rates. Use **Flow arrows** to show or hide the direction markers. The four bars report relative soil wetness from top to bottom. Drag a scene to rotate all selected columns together. The animation honors the browser's reduced-motion preference.

All landscapes, vegetation, clouds, and snow textures are procedurally drawn. Rain streaks and stream width illustrate the current input and surface runoff. The groundwater overlay is shown only for schemes that supply water-table depth. The terrain, flow velocities, and spatial arrangement of snow and wet patches are illustrative. This lab does not reconstruct local topography, river discharge, or flood inundation.

In the runoff lab, **Copy experiment link** captures the baseline, ordered comparison schemes, rainfall input, soil and boundary settings, selected time and chart view. The receiving browser restores the experiment paused at that time and recalculates the curves. Shared links for an imported event contain its name and rainfall observations. They can be long for dense time series.

Download the displayed runoff chart with **Chart PNG**, the values plotted over the full run with **Time-series CSV**, and the cumulative table through the selected time with **Water balance CSV**. Exported values represent the teaching soil column.

Open **Compare events** in the runoff lab to run the current baseline and comparisons across selected storm records, drought-period records, uniform rainfall or an imported record. Each run uses the same initial soil and boundary conditions for every event. Switch among total runoff, peak runoff rate and elapsed time to peak in the grouped bars and the signed difference heatmap. Each heatmap cell subtracts that event's baseline and describes a model response under the shared conditions. Export either chart as a PNG or select **Cross-event CSV** for the results and common inputs for each event and scheme.

Total runoff is surface plus subsurface runoff accumulated over the displayed simulation window. Peak runoff is the maximum combined step rate, and time to peak is elapsed hours from the start to the end of the first positive peak step. Storm and drought records cover different lengths of time. The drought examples use short hourly rainfall records from documented drought periods. The soil column starts from the user-specified wetness and can drain initial storage in dry intervals. The full occurrence and evolution of a drought require additional forcing and soil observations.

After running a batch and choosing a chart metric, use **Copy cross-event link**. Opening the link restores the selected records, baseline, comparison order, soil and boundary settings, and metric, then runs the batch and opens the results. If the batch includes an imported CSV, the link also contains its event name and rainfall series. After changing a rainfall input, soil setting, or scheme, rerun the batch before sharing.

Use **Download comparison report** in the chart toolbar to get a ZIP archive of the current comparison. Extract it and open `report.html` to read the event sources, model settings and metric definitions, view the selected metric's charts, and follow the reproduction link. The archive also includes the PNG images, the full cross-event CSV, and the link in a text file. When the batch has only a baseline scheme, the report includes the grouped chart and explains which input the difference heatmap requires.

Use **Download PDF report** to save a single print-ready PDF with the current charts, the full results table, settings, source references, and a clickable reproduction link. The browser generates the PDF from the captured comparison settings and charts.

Open **Possible sources of scheme differences** to compare surface partitioning, soil storage overflow, and subsurface runoff against the baseline for each event. Rainfall at each scheme's own runoff peak helps distinguish responses during rainfall from peaks during dry intervals. The PDF and HTML reports include the same diagnostics and explain which mechanisms could contribute to the differences.

Use the header language selector to switch between **English** and **简体中文**. Charts, CSV headers, and HTML and PDF reports follow the selected language. Both rainfall CSV header languages can be imported. Copied links also include the selected language, along with the same event and scheme identifiers.

- **Runoff and groundwater (RUN)** compares eight options using teaching soil columns. Rotate the scene, play rainfall and flow, or select a time step. Open **Flow paths** to trace the simulated fluxes.
- **Rain and snow (PTP)** compares the Jordan, BATS, freezing-point and wet-bulb parameterizations using the official `ProcessAtmosForcing` routine. The prescribed-phase option accepts an external solid fraction and reports **Unconfirmed** until an input is supplied.
- **Canopy radiation (RAD) and evaporation resistance (SFR)** use teaching calculations to illustrate shortwave passage through canopy gaps and the surface resistance to vapor transfer.
- **Ground snow cover** compares the Niu and Yang and scale-aware AR25 schemes across snow depths, densities and grid spacings. [Open comparison](https://xlei1997.github.io/noahmp-mechanisms/?process=cover)
- **Snowpack compaction** compares Anderson and AR24 as two layers of dry snow settle at constant snow water equivalent. [Open comparison](https://xlei1997.github.io/noahmp-mechanisms/?process=compaction)
- **Snow albedo** compares BATS and CLASS for direct and diffuse light in the visible and near-infrared bands. An optional snowfall refreshes the snow at hour 24. [Open comparison](https://xlei1997.github.io/noahmp-mechanisms/?process=albedo)
- **Storm replays** opens the runoff lab. **Rainfall input** offers observed storms and rainfall windows during regional droughts. The selected runoff schemes share the same input and assumed soil conditions. The replay clock uses the station's local time.
- **Rainfall sources and CSV** provides the selected observation record, its credits and license, and a CSV download or import. The CSV uses `time` for the interval start and `precip_mm` for its rainfall amount. Downloads use explicit UTC timestamps. Imports interpret times with no offset as UTC+08:00. Import and calculation run locally in the browser.

Add `?event=demo` to open the uniform rainfall example or `?event=zhengzhou-2021#run-principles` to open the runoff diagnostics for Zhengzhou.

## Observed storm replays

The examples use point measurements from one station per event. Totals and peak intensities describe the displayed observation window. The time series drive a teaching soil column with assumed initial wetness and conductivity. A catchment flood reconstruction additionally requires spatial rainfall, soil information, streamflow observations and channel routing.

- **Hurricane Harvey, United States, 2017.** NOAA U.S. Climate Reference Network, Port Aransas 32 NNE in coastal Texas. The replay uses 48 consecutive Hourly02 precipitation records across first landfall. [Station data](https://www.ncei.noaa.gov/pub/data/uscrn/products/hourly02/2017/CRNH0203-2017-TX_Port_Aransas_32_NNE.txt)
- **Western Germany storm, 2021.** DWD Climate Data Center, Cologne-Stammheim station 02968. The selected 24-hour window totals 156.6 mm. The lab aligns the intervals against the station's ten-minute record and preserves the hourly amounts. [DWD historical station archive](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/precipitation/historical/stundenwerte_RR_02968_20081201_20240902_hist.zip)
- **Typhoon Hagibis, Japan, 2019.** Japan Meteorological Agency Hakone AMeDAS station. The replay uses 24 fixed-hour observations on 12 October, totaling 922.5 mm. [JMA hourly observations](https://www.data.jma.go.jp/stats/etrn/view/hourly_a1.php?block_no=0390&day=12&month=10&prec_no=46&view=p1&year=2019)

### Zhengzhou, China, 2021

The replay uses 24 observed hourly amounts at the Zhengzhou National Meteorological Station, from 08:00 on 20 July to 08:00 on 21 July 2021 (UTC+08:00). The total is 624.1 mm and the 16:00–17:00 interval has the highest intensity, 201.9 mm/h. The demo selects the 24 hourly observations from the supplementary sheet and formats interval-start timestamps. The reported rainfall amounts are retained.

- Zhang, C., Wang, Z., and Kong, N. (2026). *Urban Flood Resilience in Climate Transition Zones: Diagnosing a Precipitation Regime Shift Towards Re-Benchmarking Design Standards—Evidence from Zhengzhou, China*. *Water*, 18(19), 2428. Supplementary Table S2, sheet `S2_hourly_720event`. The source article is licensed under Creative Commons Attribution 4.0 International. [DOI](https://doi.org/10.3390/w18192428) · [Supplement](https://pub.mdpi-res.com/water/water-18-02428/article_deploy/water-18-02428-s001.zip) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- State Council Disaster Investigation Team (2022). *Investigation report on the 20 July 2021 extreme rainfall disaster in Zhengzhou, Henan*, section I. The report corroborates the 24-hour and hourly rainfall benchmarks. [Official report in Chinese](https://www.mem.gov.cn/gk/sgcc/tbzdsgdcbg/202201/P020220121639049697767.pdf)

The station's actual initial wetness and hydraulic conductivity remain unconfirmed in the demo.

## Model references and software notices

- **Upstream software and methods.** The Noah-MP modeling system was developed at the National Center for Atmospheric Research (NCAR) with collaborations from university partners. NCAR is sponsored by the United States National Science Foundation. [NCAR Noah-MP v5.2.1](https://github.com/NCAR/noahmp/releases/tag/v5.2.1) · [UCAR software terms](https://github.com/NCAR/noahmp/blob/17751dcd7a2442a3c57138f530f523daf08dc1c5/LICENSE.txt)
- He, C., et al. (2023). *The Community Noah-MP Land Surface Modeling System Technical Description Version 5.0*. NCAR Technical Note NCAR/TN-575+STR. [DOI](https://doi.org/10.5065/ew8g-yr954) · [Technical note PDF](https://www2.mmm.ucar.edu/wrf/users/physics/phys_refs/LAND_SURFACE/noah_mp_tech_note.pdf)
- He, C., et al. (2023). *Modernizing the open-source community Noah with multi-parameterization options (Noah-MP) land surface model (version 5.0) with enhanced modularity, interoperability, and applicability*. *Geoscientific Model Development*, 16, 5131–5151. [DOI](https://doi.org/10.5194/gmd-16-5131-2023)
- Niu, G.-Y., and Yang, Z.-L. (2007). *An observation-based formulation of snow cover fraction and its evaluation over large North American river basins*. [DOI](https://doi.org/10.1029/2007JD008674)
- Abolafia-Rosenzweig, R., et al. (2025). *Improved Cross-Scale Snow Cover Simulations by Developing a Scale-Aware Ground Snow Cover Fraction Parameterization in the Noah-MP Land Surface Model*. [DOI](https://doi.org/10.1029/2024MS004704)
- Abolafia-Rosenzweig, R., et al. (2024). *Evaluating and Enhancing Snow Compaction Process in the Noah-MP Land Surface Model*. [DOI](https://doi.org/10.1029/2023MS003869)
- Lin, T.-S., et al. (2025). *Improved Snow Albedo Evolution in Noah-MP Land Surface Model Coupled with a Physical Snowpack Radiative Transfer Scheme*. This paper describes SNICAR, a separate Noah-MP albedo option that uses additional spectral and aerosol inputs. [DOI](https://doi.org/10.1175/JHM-D-24-0082.1)
- The diagrams, browser interface and Fortran experiment driver were created for this demo. The site distributes the controlled numeric samples. Use the upstream release for the model source code.
- The site includes React, React DOM, Scheduler and Lucide icons. Build output includes the corresponding license notices and the Vite MIT notice. [Bundled dependency notices](https://xlei1997.github.io/noahmp-mechanisms/third-party-licenses.md) · [Vite notice](public/vite-license.txt)

## Reproduce the model samples

The sample driver calls unmodified v5.2.1 Fortran routines under prescribed inputs. These are process sensitivity experiments with the other land-surface processes held outside the calculation. Phase curves use 0.1 °C samples and 5-percentage-point humidity and 5 kPa pressure increments for the wet-bulb option. Snow cover uses 1 cm depth increments. The dry-snow compaction and snow-albedo comparisons publish hourly results.

With Python 3.8+ and GNU Fortran available, run from this repository:

```sh
git -c core.autocrlf=false clone --branch v5.2.1 --depth 1 https://github.com/NCAR/noahmp.git ../noahmp-v5.2.1
python scripts/build-model-samples.py ../noahmp-v5.2.1 --work ../noahmp-sample-build
```

The generator checks the Git blob hashes of the model inputs and writes `src/snow-samples.json` and `src/phase-samples.json`. On Windows with a Fortran compiler that requires ASCII file paths, run the two files in `scripts/` and the build in an ASCII directory and set `--output-dir` to this project's `src` directory. The generated data are included for browser use. The website build requires Node.js alone.

### Surface partition samples

Run the independent surface experiment from the repository root with the same checked-out NCAR revision.

```sh
python scripts/sample-runoff.py ../noahmp-v5.2.1 --work ../noahmp-surface-build
```

The generator checks 22 upstream files, reads STAS classes 3, 6 and 12 and compiles [a prescribed-state driver](scripts/sample-runoff.f90). It calls each of the eight surface routines at 270 combinations of texture, water input, wetness and depth. Each call handles a single 1,800 s surface partition. Later soil redistribution, overflow and channel routing are excluded. The 2,130 retained samples pass the input–runoff–infiltration closure check within 0.0001 mm/h.

Thirty Dynamic VIC samples enter a branch where the initial value of [DepthYTmp at line 157](https://github.com/NCAR/noahmp/blob/17751dcd7a2442a3c57138f530f523daf08dc1c5/src/RunoffSurfaceDynamicVicMod.F90#L157) is uncertain. The generator flags these as unconfirmed in [run-samples.json](src/run-samples.json). The display and CSV withhold their numbers and dependent differences. This precaution applies only to this prescribed-state sample grid.

## Build and publish

With Node.js 24 or newer, run:

```sh
npm ci
npm run dev
```

`npm run build` generates the static site and license notices under `dist/`. Use `npm run preview` to inspect the production build. GitHub Pages publishes the `docs/` directory on `main`. To update the site, replace its static output with the contents of `dist/`, including `.nojekyll` and both license files.
