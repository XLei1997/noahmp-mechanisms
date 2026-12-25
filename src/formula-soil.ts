import { eq, m } from "./formula-data.ts";

export const soilEquations = {
  "soil-snow-heat": eq("model", m`\begin{aligned}
    G_i&=k_i\frac{T_i-T_{i+1}}{d_i}\\
    C_i h_i\,\dot T_i&=G_{i-1}-G_i+S_i
  \end{aligned}`,
    "In an interior layer, heat entering from above and absorbed shortwave warm the layer. Heat conducted downward cools it. This is the tendency before the implicit solve.",
    "对雪土柱内部的一层，上方传入的热量和层内吸收的短波使其升温，向下传热使其降温。这里给出隐式求解前的温度倾向。",
    "T temperature (K), t time (s), k conductivity (W m⁻¹ K⁻¹), d center spacing and h thickness (m), C volumetric heat capacity (J m⁻³ K⁻¹), G downward heat flux and S absorbed shortwave (W m⁻²).",
    "T 为温度（K），时间以 s 计，k 为导热系数（W m⁻¹ K⁻¹），d 为层心间距，h 为层厚（m），C 为体积热容（J m⁻³ K⁻¹），G 为向下热通量，S 为吸收的短波（W m⁻²）。",
    "src/SoilSnowThermalDiffusionMod.F90#L84-L90"),

  "soil-snow-phase-change": eq("model", m`\Delta m^*=\frac{(T-T_f)\,\Delta t}{F\,L_f}`,
    "For an active layer, positive values give potential melt and negative values give potential freezing. Ice supply and water above the supercooled limit constrain the actual change.",
    "已触发相变的土层中，正值表示潜在融化量，负值表示潜在冻结量。实际融化受冰量限制，冻结只能消耗超过过冷水上限的液态水。",
    "Δm* potential phase change (kg m⁻²), T and T_f layer and freezing temperatures (K), Δt step (s), F temperature response per heat flux (K m² W⁻¹), L_f latent heat of fusion (J kg⁻¹).",
    "Δm* 为潜在相变量（kg m⁻²），T 和 T_f 为层温和冰点（K），Δt 为步长（s），F 为单位热通量引起的温度响应（K m² W⁻¹），L_f 为熔化潜热（J kg⁻¹）。",
    "src/SoilSnowWaterPhaseChangeMod.F90#L135-L165"),

  "soil-liquid-water": eq("model", m`q_i=D_i\frac{\theta_i-\theta_{i+1}}{d_i}+K_i`,
    "At an interior interface, a drier layer below reinforces gravity drainage. A wetter layer below can reverse the flux. Frozen-soil options 1 and 2 use total and liquid water respectively.",
    "土层间以下行为正。下层较干时，水分梯度加强重力排水。下层较湿时，水流可能转向上方。冻土渗透方案 1 和 2 分别使用总含水量和液态含水量。",
    "q downward flux and K hydraulic conductivity (m s⁻¹), D diffusivity (m² s⁻¹), θ water content (m³ m⁻³), d distance between layer centers (m).",
    "q 为向下水通量，K 为导水率（m s⁻¹），D 为水分扩散率（m² s⁻¹），θ 为体积含水量（m³ m⁻³），d 为相邻层中心距离（m）。",
    "src/SoilWaterDiffusionRichardsMod.F90#L85-L120"),

  "glacier-energy-water": eq("model", m`\begin{aligned}
    Q_s&=\frac{P_{\rm thin}}{\Delta t}+Q_{\rm snow}\\
       &\quad+\mathbf{1}_{N=0}\,R
  \end{aligned}`,
    "On glacier ice, thin-snow releases and snowpack outflow feed surface runoff. Rain enters directly only without explicit snow layers. This expression excludes the WRF-Hydro surface head term.",
    "冰川表面径流接收薄雪释放的水和雪层底部出流。只有无显式雪层时才直接加上降雨。此式未计入 WRF-Hydro 耦合时的地表水深项。",
    "Q_s surface runoff, Q_snow snow bottom outflow and R ground rain (mm s⁻¹), P_thin total thin-snow release (mm), Δt step (s), N snow layer count.",
    "Q_s 为地表径流，Q_snow 为雪底出流，R 为到达地面的雨强（mm s⁻¹），P_thin 为薄雪释放水量之和（mm），Δt 为步长（s），N 为显式雪层数。",
    "src/WaterMainGlacierMod.F90#L104-L115"),

  "lake-surface": eq("model", m`\begin{aligned}
    Q&=I\,\mathbf{1}_{W\ge W_{\max}}\\
    W'&=W+I-E-Q
  \end{aligned}`,
    "The simple lake branch checks storage at the start of the soil step. Once it meets the threshold, all incoming water for that step becomes surface runoff.",
    "简化湖泊分支先检查土壤时间步开始时的蓄水量。若已达到阈值，则该步全部入流转为地表径流。步内才超过阈值时，要等下次判断。",
    "W and W′ starting and ending storage, W_max threshold, I inflow, E evaporation and Q surface runoff, all in mm. Flux totals cover one soil step.",
    "W 和 W′ 为步初和步末蓄水量，W_max 为蓄水阈值，I、E 和 Q 分别为该步累计入流、蒸发和地表径流，均以 mm 表示。",
    "src/WaterMainMod.F90#L185-L194"),

  "wrf-urban-exchange": eq("model", m`H=f_uH_u+(1-f_u)H_l`,
    "In the WRF single-layer urban canopy branch, the driver blends the urban and land sensible heat fluxes by area. Multilayer BEP and BEP+BEM have separate coupling paths.",
    "WRF 单层城市冠层分支按面积加权合并城市与陆面感热通量。多层 BEP 和 BEP+BEM 各有单独的耦合路径。",
    "H grid mean, H_u urban and H_l background land sensible heat fluxes (W m⁻²), f_u urban area fraction (0–1).",
    "H、H_u 和 H_l 分别为网格平均、城市和背景陆面感热通量（W m⁻²），f_u 为城市面积占比（0–1）。",
    "drivers/wrf/NoahmpUrbanDriverMainMod.F90#L565-L573"),

  sfr: eq("model", m`\begin{aligned}
    x&=\max(0,\theta_l/\theta_s)\\
    r_g&=10^6\quad(\theta_l<0.01,\ h_s=0)
  \end{aligned}`,
    "Relative topsoil wetness controls soil resistance. For snow-free soil below the liquid water threshold, the model overrides each scheme with a very high resistance. Snow-free urban surfaces also receive this override.",
    "表土相对含水量影响蒸发阻力。无雪且液态含水量低于阈值时，四个方案的阻力都会被设为极大值。无雪城市地表也采用这一处理。",
    "x relative wetness, θ_l and θ_s liquid and saturated water contents (m³ m⁻³), h_s snow depth (m), r_g ground resistance (s m⁻¹).",
    "x 为表层液态水相对饱和度，θ_l 和 θ_s 为液态与饱和体积含水量（m³ m⁻³），h_s 为雪深（m），r_g 为地表蒸发阻力（s m⁻¹）。",
    "src/ResistanceGroundEvaporationMod.F90#L56-L95", {
      "1": eq("model", m`\begin{aligned}
        u&=1-\min(1,\theta_l/\theta_s)\\
        r_d&=\frac{h_1}{D_v}\frac{\exp(u^p)-1}{2.71828-1}
      \end{aligned}`,
        "As the topsoil dries, the effective dry layer thickens and vapor has farther to diffuse. Its diffusivity depends on soil properties.",
        "表土越干，有效干层越厚，水汽扩散路径越长。有效扩散率还取决于土壤属性。",
        "r_d dry-layer resistance (s m⁻¹), h₁ topsoil thickness (m), D_v effective vapor diffusivity (m² s⁻¹), u relative dryness, p shape exponent, θ_l and θ_s liquid and saturated contents (m³ m⁻³).",
        "r_d 为干层阻力（s m⁻¹），h₁ 为表土厚度（m），D_v 为有效水汽扩散率（m² s⁻¹），u 为相对干燥度，p 为形状指数，θ_l 和 θ_s 为液态和饱和含水量（m³ m⁻³）。",
        "src/ResistanceGroundEvaporationMod.F90#L63-L68"),
      "2": eq("model", m`r_g=f_s+(1-f_s)e^{8.25-4.225x}`,
        "Sellers combines a fixed snow resistance of 1 s m⁻¹ with an exponential soil resistance, weighted by area.",
        "Sellers 方案按面积加权合并固定为 1 s m⁻¹ 的雪面阻力与随土壤湿度指数变化的裸土阻力。",
        "r_g resistance (s m⁻¹), f_s snow fraction (0–1), x nonnegative topsoil liquid content divided by saturation.",
        "r_g 为阻力（s m⁻¹），f_s 为积雪面积占比（0–1），x 为表土液态含水量与饱和含水量之比，下限为 0。",
        "src/ResistanceGroundEvaporationMod.F90#L71-L72"),
      "3": eq("model", m`r_g=f_s+(1-f_s)e^{8.25-6x}`,
        "The larger coefficient makes bare-soil resistance drop faster as the soil wets. The fixed snow term is unchanged.",
        "湿度系数从 4.225 增至 6，裸土阻力随土壤变湿而下降得更快，雪面项保持不变。",
        "r_g resistance (s m⁻¹), f_s snow fraction (0–1), x nonnegative topsoil liquid content divided by saturation.",
        "r_g 为阻力（s m⁻¹），f_s 为积雪面积占比（0–1），x 为表土液态含水量与饱和含水量之比，下限为 0。",
        "src/ResistanceGroundEvaporationMod.F90#L74-L76"),
      "4": eq("model", m`\frac{1}{r_g}=\frac{f_s}{r_s}+\frac{1-f_s}{\max(r_d,0.001)}`,
        "Snow and bare soil provide parallel paths for vapor. The scheme weights their conductances and then takes the reciprocal.",
        "雪面和裸土为水汽提供并行通道。先按面积加权两者的导度，再取倒数得到地表阻力。",
        "r_g effective resistance, r_s prescribed snow resistance, r_d dry-layer resistance from option 1 (s m⁻¹), f_s snow fraction (0–1).",
        "r_g 为综合阻力，r_s 为给定雪面阻力，r_d 为方案 1 的干层阻力（s m⁻¹），f_s 为积雪面积占比（0–1）。",
        "src/ResistanceGroundEvaporationMod.F90#L80-L83"),
    }),

  "snow-soil-time": eq("model", m`a_{11}=-a_{12}+\begin{cases}
    0&j=1,3\\
    2k/(Ch^2)&j=2
  \end{cases}`,
    "Options 1 and 3 pass an upper heat flux. Option 2 adds a surface-temperature term to the top-layer diagonal. Shown before multiplying by the time step.",
    "方案 1 和 3 传入上边界热通量。方案 2 通过地表温度边界增加顶层对角项。这里给出乘以时间步长之前的系数。",
    "j option, a₁₁ and a₁₂ first-row diffusion coefficients (s⁻¹), k conductivity (W m⁻¹ K⁻¹), C volumetric heat capacity (J m⁻³ K⁻¹), h top-layer thickness (m).",
    "j 为方案编号，a₁₁ 和 a₁₂ 为扩散矩阵首行系数（s⁻¹），k 为导热系数（W m⁻¹ K⁻¹），C 为体积热容（J m⁻³ K⁻¹），h 为顶层厚度（m）。",
    "src/SoilSnowThermalDiffusionMod.F90#L108-L118"),

  "lower-thermal-boundary": eq("model", m`G_b=\begin{cases}
    0&j=1\\
    k_N(T_b-T_N)/d_b&j=2
  \end{cases}`,
    "Positive flux enters the column from below. Option 1 insulates the base. Option 2 warms the bottom layer when the specified deeper soil is warmer.",
    "从底部进入土柱的热量为正。方案 1 设为绝热。方案 2 中，若给定深层温度更高，热量就从下方传入底层。",
    "j option, G_b heat influx (W m⁻²), k_N bottom conductivity (W m⁻¹ K⁻¹), T_b prescribed and T_N bottom-layer temperatures (K), d_b center-to-boundary distance (m).",
    "j 为方案编号，G_b 为底部输入热通量（W m⁻²），k_N 为底层导热系数（W m⁻¹ K⁻¹），T_b 和 T_N 为深层给定温度和底层温度（K），d_b 为底层中心到深层边界的距离（m）。",
    "src/SoilSnowThermalDiffusionMod.F90#L91-L103"),

  "soil-water-stress": eq("model", m`\begin{aligned}
    w_i&=\max\left(10^{-6},\frac{h_i}{Z_r}[u_i]_0^1\right)\\
    \beta&=\sum_i w_i,\qquad p_i=w_i/\beta
  \end{aligned}`,
    "Each scheme gives a moisture response for each rooted layer. The model clips it to 0–1 and weights it by layer thickness. A lower sum means greater stress. The normalized shares distribute uptake.",
    "各方案先计算根区每层的水分响应，限制在 0 到 1 后按层厚加权。总和越低，水分胁迫越强。归一化后的权重用于分配各层吸水量。",
    "u_i raw response, [ ] clipping, w_i layer contribution, β availability and p_i uptake share are dimensionless. h_i layer thickness and Z_r root-zone depth (m).",
    "u_i 为原始响应，方括号表示限幅，w_i 为分层贡献，β 为根区水分可用系数，p_i 为吸水占比，均无量纲。h_i 和 Z_r 为层厚与根区深度（m）。",
    "src/SoilWaterTranspirationMod.F90#L53-L85", {
      "1": eq("model", m`u=\frac{\theta_l-\theta_w}{\theta_{\rm fc}-\theta_w}`,
        "Noah interpolates between zero availability at wilting and full availability at field capacity. The layer response is clipped to 0–1.",
        "Noah 方案在萎蔫点与田间持水量之间线性插值，萎蔫点对应 0，田间持水量对应 1。层响应限于 0 到 1。",
        "u raw response (dimensionless), θ_l liquid content, θ_w wilting point and θ_fc field capacity (m³ m⁻³).",
        "u 为限幅前的无量纲响应，θ_l、θ_w 和 θ_fc 分别为液态含水量、萎蔫点含水量和田间持水量（m³ m⁻³）。",
        "src/SoilWaterTranspirationMod.F90#L59-L62"),
      "2": eq("model", m`\begin{aligned}
        x&=\max(0.01,\theta_l)/\theta_s\\
        \psi&=\max(\psi_w,-s\,x^{-b})\\
        u&=\frac{1-\psi/\psi_w}{1+s/\psi_w}
      \end{aligned}`,
        "CLM converts water content to matric head and scales the response between wilting and saturation. The result is clipped to 0–1.",
        "CLM 方案先将含水量换成基质水头，再按萎蔫与饱和时的水头缩放，结果限制在 0 到 1。",
        "θ_l and θ_s liquid and saturated contents (m³ m⁻³), ψ and ψ_w matric and wilting heads (m, negative), s saturated suction (m, positive), b retention exponent, x wetness and u raw response.",
        "θ_l 和 θ_s 为液态与饱和含水量（m³ m⁻³），ψ 和 ψ_w 为基质水头与萎蔫水头（m，负值），s 为饱和吸力水头（m，正值），b 为持水曲线指数，x 为湿润度，u 为限幅前响应。",
        "src/SoilWaterTranspirationMod.F90#L63-L69"),
      "3": eq("model", m`\begin{aligned}
        x&=\max(0.01,\theta_l)/\theta_s\\
        \psi&=\max(\psi_w,-s\,x^{-b})\\
        u&=1-\exp[-5.8\ln(\psi_w/\psi)]
      \end{aligned}`,
        "SSiB uses the same matric head as CLM. Its nonlinear response rises rapidly as the soil wets from wilting, then approaches one.",
        "SSiB 与 CLM 使用同样的基质水头。土壤从萎蔫点开始变湿时，响应先快速增加，随后逐渐趋近于 1。",
        "θ_l and θ_s liquid and saturated contents (m³ m⁻³), ψ and ψ_w matric and wilting heads (m, negative), s saturated suction (m, positive), b retention exponent, x wetness and u raw response.",
        "θ_l 和 θ_s 为液态与饱和含水量（m³ m⁻³），ψ 和 ψ_w 为基质水头与萎蔫水头（m，负值），s 为饱和吸力水头（m，正值），b 为持水曲线指数，x 为湿润度，u 为限幅前响应。",
        "src/SoilWaterTranspirationMod.F90#L70-L76"),
    }),

  "supercooled-water": eq("switch", m`T<T_f,\quad m_l>\rho_w h\,\theta_u`,
    "Freezing requires both a subfreezing soil temperature and liquid water above the unfrozen limit. Option 1 estimates this limit directly and option 2 generally solves for it iteratively.",
    "低于冰点且液态水多于允许保留的未冻水量时，土层才进入冻结分支。方案 1 直接计算上限，方案 2 通常通过迭代求解。",
    "T soil temperature and T_f freezing point (K), m_l liquid mass (kg m⁻²), ρ_w water density (1000 kg m⁻³), h thickness (m), θ_u unfrozen water limit (m³ m⁻³).",
    "T 和 T_f 为土温和冰点（K），m_l 为单位面积液态水质量（kg m⁻²），ρ_w 为水密度（1000 kg m⁻³），h 为层厚（m），θ_u 为未冻水上限（m³ m⁻³）。",
    "src/SoilSnowWaterPhaseChangeMod.F90#L116-L142", {
      "1": eq("model", m`\theta_u=\theta_s\left[\frac{L_f(T_f-T)}{gTs}\right]^{-1/b}`,
        "Below freezing, Niu and Yang convert the temperature deficit to suction. Colder soil retains a smaller liquid water limit.",
        "冰点以下，Niu 和 Yang 方案将低于冰点的温差换算为吸力。土层越冷，允许保留的液态水上限越低。",
        "θ_u unfrozen limit and θ_s saturation (m³ m⁻³), L_f fusion heat (J kg⁻¹), T_f freezing point and T soil temperature (K), g gravity (m s⁻²), s saturated suction (m), b retention exponent.",
        "θ_u 和 θ_s 为未冻水上限和饱和含水量（m³ m⁻³），L_f 为熔化潜热（J kg⁻¹），T_f 和 T 为冰点与土温（K），g 为重力加速度（m s⁻²），s 为饱和吸力水头（m），b 为持水曲线指数。",
        "src/SoilWaterSupercoolNiu06Mod.F90#L41-L42"),
      "2": eq("model", m`\begin{aligned}
        \theta_u&=\theta-\theta_i\\
        s(1+8\theta_i)^2\left(\frac{\theta_s}{\theta_u}\right)^{b_*}
        &=\frac{L_f(T_f-T)}{gT}
      \end{aligned}`,
        "Koren solves this target relation for ice content with bounds. The routine handles near-freezing soil separately and uses a fallback if iteration fails.",
        "Koren 方案在给定范围内迭代求含冰量。靠近冰点时单独处理，迭代未收敛时改用备用公式。",
        "θ, θ_i, θ_u, θ_s total, ice, unfrozen and saturated contents (m³ m⁻³), b* retention exponent capped at 5.5, s saturated suction (m), L_f fusion heat (J kg⁻¹), T_f and T freezing and soil temperatures (K), g gravity (m s⁻²).",
        "θ、θ_i、θ_u、θ_s 为总、冻结、未冻和饱和含水量（m³ m⁻³），b* 为上限 5.5 的持水曲线指数，s 为饱和吸力水头（m），L_f 为熔化潜热（J kg⁻¹），T_f 和 T 为冰点与土温（K），g 为重力加速度（m s⁻²）。",
        "src/SoilWaterSupercoolKoren99Mod.F90#L64-L118"),
    }),

  "frozen-permeability": eq("model", m`\begin{aligned}
    x(\theta)&=\max(0.01,\theta/\theta_s)\\
    \frac{K}{K_s}&=\begin{cases}
      (1-f_i)x(\theta_t)^{2b+3}&j=1\\
      x(\theta_l)^{2b+3}&j=2
    \end{cases}
  \end{aligned}`,
    "Option 1 reduces conductivity by the impermeable fraction and uses total water. Option 2 uses liquid water. Its additional nonlinear ice weight applies to diffusivity.",
    "方案 1 按不可渗透面积占比折减导水率，并使用总含水量。方案 2 采用液态含水量，额外的非线性含冰权重作用于水分扩散率。",
    "K and K_s hydraulic and saturated conductivity (m s⁻¹), θ_t, θ_l, θ_s total, liquid and saturated contents (m³ m⁻³), f_i impermeable fraction, b retention exponent, j option.",
    "K 和 K_s 为导水率和饱和导水率（m s⁻¹），θ_t、θ_l、θ_s 为总、液态和饱和含水量（m³ m⁻³），f_i 为不可渗透面积占比，b 为持水曲线指数，j 为方案编号。",
    "src/SoilHydraulicPropertyMod.F90#L46-L112"),

  "soil-properties": eq("switch", m`K_{s,i}=\begin{cases}
    K_{\rm tab}(c_i)&j=1,2\\
    K_{\rm PTF}(S_i,C_i,0)&j=3\\
    K_{\rm input}(i)&j=4
  \end{cases}`,
    "For nonurban HRLDAS columns, one texture class or separate layer classes select table values. Option 3 with the Saxton–Rawls function passes zero organic matter in this driver. Option 4 reads layer fields.",
    "以 HRLDAS 非城市土柱的饱和导水率为例。方案 1 和 2 按主导质地或分层质地查表。方案 3 调用 Saxton–Rawls 函数时，此驱动将有机质输入设为 0。方案 4 直接读入分层参数。",
    "K_s saturated conductivity (m s⁻¹), i layer, c_i texture class, S_i sand and C_i clay fractions, PTF pedotransfer function, j option.",
    "K_s 为饱和导水率（m s⁻¹），i 为层号，c_i 为质地类别，S_i 和 C_i 为砂粒和黏粒比例，PTF 为土壤传递函数，j 为方案编号。",
    "drivers/hrldas/WaterVarInTransferMod.F90#L219-L307"),

  pedotransfer: eq("model", m`b=\frac{3.816712826}{\ln(\theta_{33})-\ln(\theta_{1500})}`,
    "With soil property option 3, the Saxton–Rawls routine uses estimated water contents at two suctions to derive a retention exponent. It assigns these same contents to field capacity and wilting.",
    "土壤属性方案 3 下，Saxton–Rawls 例程用两个吸力水平下估算的含水量计算持水曲线指数，并将这两个含水量分别赋给田间持水量和萎蔫点。",
    "b dimensionless retention exponent, θ₃₃ and θ₁₅₀₀ volumetric water contents (m³ m⁻³) at 33 and 1500 kPa suction.",
    "b 为无量纲持水曲线指数，θ₃₃ 和 θ₁₅₀₀ 为吸力 33 和 1500 kPa 时的体积含水量（m³ m⁻³）。",
    "drivers/hrldas/PedoTransferSR2006Mod.F90#L165-L176"),

  "irrigation-trigger": eq("switch", m`\begin{aligned}
    A(x)&=\sum_i h_i(x_i-\theta_{w,i})\\
    \frac{A(\theta_l)}{A(\theta_{\rm fc})}&\le d_{\rm lim}
  \end{aligned}`,
    "After cropland, irrigation fraction and rainfall checks, compare root-zone available water with its value at field capacity. Mode 2 adds a growing-season window and mode 3 adds a leaf area threshold. Mode 0 disables irrigation.",
    "通过耕地、灌溉面积占比与降雨检查后，比较根区实际可用水量与田间持水量下的可用水量。模式 2 另查生育期窗口，模式 3 另查叶面积指数阈值。模式 0 关闭灌溉。",
    "A available water and h_i layer thickness (m), θ_l, θ_w and θ_fc liquid, wilting and field capacity contents (m³ m⁻³), d_lim dimensionless threshold.",
    "A 为根区可用水深，h_i 为层厚（m），θ_l、θ_w 和 θ_fc 为液态含水量、萎蔫点和田间持水量（m³ m⁻³），d_lim 为无量纲触发阈值。",
    "src/IrrigationTriggerMod.F90#L68-L97"),

  "irrigation-method": eq("model", m`\begin{aligned}
    I_s&=f_s I,\qquad I_m=f_m I\\
    I_f&=\frac{f_f I}{1-\ell_f}
  \end{aligned}`,
    "For a new event, option 0 uses method shares. Options 1–3 allocate the full demand to sprinkler, micro or flood irrigation respectively. Flood application includes an allowance for losses.",
    "新灌溉事件中，方案 0 按各方式比例分配。方案 1 至 3 分别全部采用喷灌、微灌或漫灌。漫灌水量额外补偿损失。",
    "I demand and I_s, I_m, I_f sprinkler, micro and flood depths (m), f_s, f_m, f_f method shares, ℓ_f flood loss fraction.",
    "I 为目标灌水深，I_s、I_m、I_f 为喷灌、微灌和漫灌水深（m），f_s、f_m、f_f 为各方式占比，ℓ_f 为漫灌损失比例。",
    "src/IrrigationTriggerMod.F90#L94-L130"),

  glacier: eq("model", m`Q_{\rm sub}=\begin{cases}
    Q_{\rm ex}+R_{\rm ice}&j=1\\
    Q_{\rm ex}&j=2
  \end{cases}`,
    "In the explicit treatment, the subsurface runoff diagnostic includes a signed correction for glacier-column water replacement. The legacy branch restores the ice fraction to one and uses excess flow alone.",
    "显式冰相变方案将冰川柱水量回补的带符号修正项计入地下径流诊断。传统方案将含冰比例恢复到 1，地下径流只计超额出流。",
    "Q_sub subsurface runoff, Q_ex glacier excess flow and R_ice replacement correction (mm s⁻¹), j glacier option.",
    "Q_sub 为地下径流，Q_ex 为冰川超额出流，R_ice 为回补修正项（mm s⁻¹），j 为冰川方案编号。",
    "src/WaterMainGlacierMod.F90#L118-L139"),

  wetland: eq("model", m`\begin{aligned}
    W_*&=\max(0,W+Q_{\rm in}-E\,\Delta t)\\
    Q_{\rm out}&=\max(0,W_*-1000C)\\
    W'&=\min(W_*,1000C)
  \end{aligned}`,
    "When enabled, the wetland receives generated runoff, loses water to evaporation and releases only the amount above capacity. Options 1 and 2 differ in the spatial specification of parameters.",
    "湿地模块开启后，先接收产流，再扣除蒸发，超过蓄水容量的部分才作为径流排出。方案 1 和 2 的差别在于参数采用统一取值还是空间分布值。",
    "W, W* and W′ initial, pre-spill and final storage, Q_in and Q_out step totals (mm), E evaporation (mm s⁻¹), Δt step (s), C capacity (m).",
    "W、W*、W′ 为初始、溢流前和最终蓄水量，Q_in 和 Q_out 为步内累计入流和出流（mm），E 为蒸发率（mm s⁻¹），Δt 为步长（s），C 为容量（m）。",
    "src/WetlandWaterZhang22Mod.F90#L80-L96"),
};
