import { eq, m } from './formula-data.ts'

export const energyEquations = {
  'atmospheric-forcing': eq(
    'model',
    m`\begin{aligned}e&=\frac{q p}{0.622+0.378q}\\
    \rho_a&=\frac{p-0.378e}{R_d T_a}\end{aligned}`,
    'The model converts specific humidity to vapor pressure before calculating moist air density. At fixed temperature and pressure, more water vapor lowers the density.',
    '模型先把比湿换算成水汽压，再计算湿空气密度。气温和气压相同时，水汽越多，空气密度越低。',
    'q specific humidity (kg/kg), p air pressure and e vapor pressure (Pa), Tₐ air temperature (K), R_d dry air gas constant (J kg⁻¹ K⁻¹), ρₐ air density (kg m⁻³).',
    'q 为比湿（kg/kg），p 和 e 为气压和水汽压（Pa），Tₐ 为气温（K），R_d 为干空气气体常数（J kg⁻¹ K⁻¹），ρₐ 为空气密度（kg m⁻³）。',
    'src/AtmosForcingMod.F90#L76-L78',
  ),

  'precipitation-heat': eq(
    'model',
    m`\begin{aligned}Q_{a\to c}&=f_v(c_r P_r+c_s P_s)\\
    &\quad\times(T_a-T_c)\end{aligned}`,
    'This is the heat carried from air to canopy before subtracting the heat carried away by drip. Colder precipitation cools the canopy. The model treats throughfall separately.',
    '这里算的是降水从空气带给冠层的热量，随后还要扣除滴落带走的热量。降水比冠层冷时会使冠层降温。穿透降水另算。',
    'Q heat flux (W m⁻²), fᵥ vegetation fraction, Pᵣ and Pₛ rain and snow (mm s⁻¹ water equivalent), cᵣ and cₛ volumetric heat capacities divided by 1000 (J m⁻² mm⁻¹ K⁻¹), Tₐ and T_c air and canopy temperatures (K).',
    'Q 为热通量（W m⁻²），fᵥ 为植被覆盖率，Pᵣ 和 Pₛ 为雨、雪水当量速率（mm s⁻¹），cᵣ 和 cₛ 为水、冰的体积热容除以 1000（J m⁻² mm⁻¹ K⁻¹），Tₐ 和 T_c 为气温和冠层温度（K）。',
    'src/PrecipitationHeatAdvectMod.F90#L58-L73',
  ),

  'canopy-interception': eq(
    'model',
    m`\begin{aligned}W_*&=f_v c(L+S)\\
    u&=1-e^{-P_r\Delta t/W_*}\\
    I_{\rm cap}&=\frac{(W_*-W)u}{\Delta t}\\
    I_r&=\max(0,\min(f_v P_r f_p,I_{\rm cap}))\end{aligned}`,
    'For positive liquid capacity, rainfall interception is limited by both rain supply and remaining storage. A full canopy retains no additional rain. Snow has a separate store.',
    '持水容量为正时，截留雨量同时受降雨供给和剩余容量限制。冠层存满水就不会继续截留雨水。积雪另有储存空间。',
    'W and W* stored water and capacity (mm), c holding capacity per unit area index (mm), L and S effective leaf and stem area indices, fᵥ and fₚ vegetation and precipitation area fractions, Pᵣ rain, I_cap the storage limit and Iᵣ interception (mm s⁻¹). u is a dimensionless filling factor. Δt is the time step (s).',
    'W 和 W* 为现有水量和容量（mm），c 为单位面积指数的持水量（mm），L 和 S 为有效叶、茎面积指数，fᵥ 和 fₚ 为植被和降水覆盖率，Pᵣ 为降雨率，I_cap 为储水限制项，Iᵣ 为截留率（mm s⁻¹）。u 为无量纲填充系数，Δt 为步长（s）。',
    'src/CanopyWaterInterceptMod.F90#L82-L92',
  ),

  'canopy-water-phase': eq(
    'model',
    m`\begin{aligned}
    \Delta M&=W_i\min\!\left(1,\frac{c_i(T_c-T_f)}{L_f}\right)\\
    W_i'&=W_i-\Delta M,\quad W_l'=W_l+\Delta M
    \end{aligned}`,
    'When the canopy is warmer than freezing and holds more than 10⁻⁶ mm of ice, melt transfers water from ice to liquid. Below freezing the model uses the available liquid and the heat capacity of water for the reverse transfer.',
    '冠层温度超过冰点且存冰超过 10⁻⁶ mm 时，融化使冰减少、液水等量增加。低于冰点时，模型按可用液水量和水的比热计算冻结量。',
    'Wᵢ ice, Wₗ liquid and ΔM melt per step (mm water equivalent), T_c canopy and T_f freezing temperatures (K), cᵢ ice volumetric heat capacity divided by ice density (J kg⁻¹ K⁻¹), L_f latent heat of fusion (J kg⁻¹).',
    'Wᵢ、Wₗ 和 ΔM 为存冰、液水和每步融化量（mm 水当量），T_c 和 T_f 为冠层温度和冰点（K），cᵢ 为冰的体积热容除以冰密度（J kg⁻¹ K⁻¹），L_f 为融化潜热（J kg⁻¹）。',
    'src/CanopyHydrologyMod.F90#L114-L129',
  ),

  'canopy-snow-burial': eq(
    'model',
    m`\begin{aligned}
    b&=\frac{\min(\max(D-h_b,0),h_t-h_b)}{\max(10^{-6},h_t-h_b)}\\
    L_e&=(1-b)L,\quad S_e=(1-b)S
    \end{aligned}`,
    'For canopies taller than 1 m, snow begins to bury foliage when it reaches the canopy base. Shorter plants have a separate exponential burial rule. Small noncrop area indices are screened afterward.',
    '冠层高于 1 m 时，积雪超过冠层底部才开始掩埋枝叶。矮植被另用指数关系计算埋雪比例，非作物还会剔除过小的有效面积指数。',
    'D snow depth, h_b canopy base and h_t canopy top (m), b buried fraction, L and S leaf and stem area indices, subscript e for exposed area (m² m⁻²).',
    'D、h_b 和 h_t 为雪深、冠层底高和顶高（m），b 为埋雪比例，L 和 S 为叶、茎面积指数，下标 e 表示露出雪面的有效值（m² m⁻²）。',
    'src/PhenologyMainMod.F90#L111-L123',
  ),

  'ground-optical-properties': eq(
    'model',
    m`\begin{aligned}
    a&=\max(0.11-0.40\theta_1,0)\\
    \alpha_b&=\min(\alpha_{\rm sat}+a,\alpha_{\rm dry})\\
    \alpha_g&=(1-f_s)\alpha_b+f_s\alpha_s
    \end{aligned}`,
    'Over soil, increasing moisture darkens the exposed ground until its saturated albedo is reached. The model then mixes exposed soil and snow separately for each band and illumination type.',
    '对土壤地表，表层变湿会降低裸土反照率，直至达到饱和土壤的取值。模型再按积雪覆盖率混合土壤和雪的反照率，各波段的直射光和散射光分别计算。',
    'θ₁ topsoil moisture (m³ m⁻³), a moisture adjustment, fₛ snow fraction. Albedos α are dimensionless for saturated and dry soil, exposed soil b, snow s and mixed ground g.',
    'θ₁ 为表层土壤含水量（m³ m⁻³），a 为湿度修正量，fₛ 为积雪覆盖率。α 为无量纲反照率，sat、dry、b、s、g 分别表示饱和土、干土、裸土、雪和混合地表。',
    'src/GroundAlbedoMod.F90#L49-L65',
  ),

  'surface-shortwave-budget': eq(
    'model',
    m`\begin{aligned}
    A_g&=D_g(1-\alpha_d)+F_g(1-\alpha_f)\\
    A_{\rm sfc}&=\sum_{\rm bands}(A_c+A_g)
    \end{aligned}`,
    'Count direct and diffuse light where it reaches the ground. Some of the incoming beam has already scattered in the canopy. Adding canopy absorption gives the surface total.',
    '地面接收到的散射光中也包括经冠层散射的直射光。先分开算地面吸收的直射和散射短波，再加上冠层吸收量，得到整个地表的短波吸收。',
    'D_g and F_g direct and diffuse fluxes at ground, A_c and A_g canopy and ground absorption per band, A_sfc total absorption (W m⁻²). α_d and α_f are direct and diffuse ground albedos.',
    'D_g、F_g 为到达地面的直射和散射通量，A_c、A_g 为每个波段的冠层和地面吸收量，A_sfc 为总吸收量（W m⁻²）。α_d 和 α_f 为地面的直射和散射反照率。',
    'src/SurfaceRadiationMod.F90#L110-L125',
  ),

  'surface-energy-balance': eq(
    'model',
    m`\begin{aligned}
    \varepsilon&=S_{\rm abs}+Q_p-L_{\rm net}\\
    &\quad-H-LE-G-\dot S_c
    \end{aligned}`,
    'The energy check compares absorbed sunlight and heat carried by precipitation with outgoing fluxes and canopy storage change. A closed budget has a residual near zero.',
    '模型检查吸收的短波和降水带来的热量，能否与各项输出及冠层储热变化相抵。收支闭合时，残差应接近零。',
    'All terms in W m⁻². ε residual, S_abs absorbed shortwave, Qₚ precipitation heat, L_net net upward longwave, H sensible heat, LE latent heat from canopy, ground, transpiration and sprinklers, G heat into soil or snow, Ṡ_c canopy storage rate.',
    '单位均为 W m⁻²。ε 为残差，S_abs 为吸收的短波，Qₚ 为降水携热，L_net 为向上净长波，H 为感热，LE 含冠层、地面、蒸腾和喷灌的潜热项，G 为进入土壤或积雪的热量，Ṡ_c 为冠层储热变化率。',
    'src/BalanceErrorCheckMod.F90#L249-L251',
  ),

  'surface-roughness': eq(
    'model',
    m`\begin{aligned}
    z_{0g}&=(1-f_s)z_{0b}+f_s z_{0s}\\
    d_v&=\max(0.65h_t,D)
    \end{aligned}`,
    'Snow and soil determine ground roughness together. Where vegetation is active, the model uses vegetation roughness above the canopy and keeps displacement at least as high as the snow surface. Urban surfaces override these rules.',
    '土壤和积雪共同决定地面粗糙度。有植被时，冠层上方采用植被粗糙度，零平面位移高度至少达到雪面高度。城市地表另有设置。',
    'fₛ snow fraction. z₀g ground, z₀b soil and z₀s snow momentum roughness lengths, dᵥ displacement height, h_t canopy top and D snow depth (m).',
    'fₛ 为积雪覆盖率。z₀g、z₀b 和 z₀s 为地面、土壤和雪的动量粗糙度长度，dᵥ 为零平面位移高度，h_t 为冠层顶高，D 为雪深（m）。',
    'src/GroundRoughnessPropertyMod.F90#L49-L76',
  ),

  'leaf-photosynthesis': eq(
    'model',
    m`A=I_{\rm grow}\min(W_j,W_c,W_e)`,
    'For illuminated leaves in the Ball–Berry branch, the slowest rate limits assimilation. Water stress reduces carboxylation capacity, which can change the limiting process. Sunlit and shaded leaves are evaluated separately.',
    '在 Ball–Berry 分支中，叶片有光照时，最慢的环节决定同化速率。水分胁迫会降低最大羧化能力，进而可能改变限制环节。阳叶和阴叶分别计算。',
    'A leaf assimilation, Wⱼ light limitation, W_c carboxylation limitation and Wₑ the third pathway-specific limit (µmol CO₂ m⁻² s⁻¹). I_grow is 1 during growth and 0 otherwise.',
    'A 为叶片同化速率，Wⱼ、W_c 和 Wₑ 分别为光限制、羧化限制和随光合途径变化的第三项限制速率（µmol CO₂ m⁻² s⁻¹）。生长期开关 I_grow 取 1 或 0。',
    'src/ResistanceCanopyStomataBallBerryMod.F90#L107-L134',
  ),

  'natural-vegetation-carbon': eq(
    'model',
    m`\mathrm{NEE}=\frac{44}{12}(R_p+R_s-\mathrm{GPP})`,
    'When photosynthesis fixes more carbon than plants and soil release, net ecosystem exchange is negative. The mass ratio converts carbon to carbon dioxide.',
    '当光合作用固定的碳多于植物和土壤呼吸释放的碳时，净生态系统交换量为负。系数 44/12 将碳质量换算为二氧化碳质量。',
    'GPP gross primary production, Rₚ plant respiration and Rₛ reported soil organic respiration (g C m⁻² s⁻¹). NEE net CO₂ flux toward the atmosphere (g CO₂ m⁻² s⁻¹).',
    'GPP 为总初级生产力，Rₚ 和 Rₛ 为植物呼吸及模型输出的土壤有机质呼吸（g C m⁻² s⁻¹）。NEE 为向大气释放的净通量（g CO₂ m⁻² s⁻¹）。',
    'src/CarbonFluxNatureVegMod.F90#L226-L236',
  ),

  'crop-development-carbon': eq(
    'model',
    m`\begin{aligned}
    \Delta T&=\max(0,\min(T_2,T_m)-T_b)\\
    G'&=I\left(G+\Delta T\frac{\Delta t}{86400}\right)
    \end{aligned}`,
    'Thermal time accumulates from planting until the day before harvest. It resets outside that window. Growth stage then controls how the crop divides new carbohydrates among organs.',
    '从播种日到收获前一天，作物累积有效积温，超出这段时间则重置。积温帮助确定生育阶段，进而影响新合成的碳水化合物在各器官间的分配。',
    'T₂ air temperature at 2 m, T_b base and Tₘ upper threshold (°C), Δt step (s), G and G′ growing degree days before and after the step (°C d). I is 1 within the crop window and 0 outside.',
    'T₂ 为 2 m 气温，T_b 和 Tₘ 为基温和上限温度（°C），Δt 为步长（s），G 和 G′ 为更新前后的积温（°C·日）。种植期间 I 为 1，其余时间为 0。',
    'src/CropGrowDegreeDayMod.F90#L51-L75',
  ),

  ptp: eq(
    'model',
    m`P_s=f_sP,\qquad P_r=(1-f_s)P`,
    'Each partition scheme supplies a frozen fraction. It divides the same precipitation input into snow and rain before the canopy intercepts either component.',
    '每种降水相态方案先给出固态比例，再将同一场降水拆分为雨和雪，随后才进入冠层截留计算。',
    'P total precipitation, Pₛ snow and Pᵣ rain (mm s⁻¹ water equivalent). The frozen fraction fₛ ranges from 0 to 1.',
    'P、Pₛ、Pᵣ 为总降水、降雪和降雨速率（mm 水当量每秒）。固态比例 fₛ 介于 0 和 1 之间。',
    'src/AtmosForcingMod.F90#L192-L193',
    {
      '1': eq(
        'model',
        m`f_s=\begin{cases}
          1&x\le0.5\\
          1-0.2x&0.5<x\le2\\
          0.6&2<x\le2.5\\
          0&x>2.5
        \end{cases}`,
        'Jordan uses four temperature intervals. At 2.5 K above freezing, 60% of the precipitation is still frozen. Warmer air gives all rain.',
        'Jordan 方案分四段。气温恰好高于冰点 2.5 K 时，仍有 60% 的降水为固态。再升温就全部判为雨。',
        'x = Tₐ − 273.16 K is the air temperature offset from model freezing in kelvins. fₛ is the frozen fraction.',
        'x 为气温 Tₐ 相对模式冰点 273.16 K 的温差（K），fₛ 为固态比例。',
        'src/AtmosForcingMod.F90#L121-L133',
      ),
      '2': eq(
        'switch',
        m`f_s=\begin{cases}1&T_a<T_f+2.2\\0&T_a\ge T_f+2.2\end{cases}`,
        'BATS classifies precipitation below the threshold as snow. The threshold itself gives rain.',
        'BATS 将低于阈值的降水全部判为雪。气温达到阈值时就判为雨。',
        'Tₐ air temperature and T_f model freezing point (273.16 K). The offset is 2.2 K. fₛ is the frozen fraction.',
        'Tₐ 为气温（K），T_f 为模式冰点 273.16 K，阈值比冰点高 2.2 K。fₛ 为固态比例。',
        'src/AtmosForcingMod.F90#L136-L142',
      ),
      '3': eq(
        'switch',
        m`f_s=\begin{cases}1&T_a<T_f\\0&T_a\ge T_f\end{cases}`,
        'Snow falls only below the model freezing point. This option has no mixed phase interval.',
        '只有低于模式冰点才判为雪。达到冰点就判为雨，没有雨雪混合区间。',
        'Tₐ air temperature (K), T_f freezing point (273.16 K), fₛ frozen fraction.',
        'Tₐ 为气温（K），T_f 为模式冰点 273.16 K，fₛ 为固态比例。',
        'src/AtmosForcingMod.F90#L145-L151',
      ),
      '4': eq(
        'model',
        m`\begin{aligned}
          P_i&=P_{\rm snow}+P_{\rm graupel}+P_{\rm hail}\\
          f_s&=\begin{cases}
            \min(1,P_i/P_n)&P_i>0,\ P_n>0\\
            0&\min(P_i,P_n)\le0
          \end{cases}
        \end{aligned}`,
        'The host model supplies the frozen components. The denominator is nonconvective precipitation. The resulting fraction is then applied to total precipitation.',
        '固态分量由驱动模式提供。计算比例时分母用非对流降水，再将所得比例用于总降水。',
        'Pᵢ sum of snow, graupel and hail, Pₙ nonconvective precipitation (mm s⁻¹ water equivalent). fₛ is the frozen fraction.',
        'Pᵢ 为雪、霰和冰雹之和，Pₙ 为非对流降水（mm 水当量每秒）。fₛ 为固态比例。',
        'src/AtmosForcingMod.F90#L156-L167',
      ),
      '5': eq(
        'model',
        m`\begin{aligned}
          a&=6.99\times10^{-5}\exp[2(T_w+3.97)]\\
          f_s&=\begin{cases}
          (1+a)^{-1}&T_a<T_f+8\\
          0&T_a\ge T_f+8
          \end{cases}
        \end{aligned}`,
        'Below the warm cutoff the model iterates a wet-bulb estimate using vapor pressure. At the same air temperature, a lower wet-bulb temperature increases the snow fraction.',
        '低于暖端阈值时，模型利用水汽压迭代估算湿球温度。同样的气温下，湿球温度越低，降雪比例越高。',
        'T_w wet-bulb estimate on the model Celsius scale, Tₐ air temperature and T_f freezing point (273.16 K). a is a dimensionless intermediate, fₛ the frozen fraction.',
        'T_w 为模式估算的湿球温度（°C），Tₐ 为气温（K），T_f 为模式冰点 273.16 K。a 是无量纲中间量，fₛ 为固态比例。',
        'src/AtmosForcingMod.F90#L170-L189',
      ),
    },
  ),

  stomata: eq(
    'model',
    m`g_t=(1-w)\sum_{j}\frac{L_j}{r_b+r_{s,j}}`,
    'Sunlit and shaded leaves contribute in parallel. Closing stomata increases resistance and reduces the exchange available for transpiration. Wet leaves reduce the dry area available.',
    '阳叶和阴叶各自为蒸腾提供通道。气孔关闭会增大阻力，降低蒸腾导度。冠层被雨水打湿后，可用于蒸腾的干叶面积也变小。',
    'gₜ exchange conductance (m s⁻¹), w canopy wet fraction, Lⱼ effective area index of sunlit or shaded leaves, r_b leaf boundary resistance and rₛ stomatal resistance (s m⁻¹).',
    'gₜ 为蒸腾交换导度（m s⁻¹），w 为冠层湿润比例，Lⱼ 为阳叶或阴叶的有效面积指数，r_b 和 rₛ 为叶片边界层和气孔阻力（s m⁻¹）。',
    'src/SurfaceEnergyFluxVegetatedMod.F90#L291-L292',
    {
      '1': eq(
        'model',
        m`\begin{aligned}
          u&=mA\,p/C_s\\
          a&=g_0+u h,\quad b=(g_0+u)r_b-1\\
          a r_s^2&+b r_s-r_b=0
        \end{aligned}`,
        'Ball–Berry couples leaf assimilation and humidity. In light, the model takes the larger resistance root and updates internal CO₂. Without light, conductance stays at its minimum.',
        'Ball–Berry 把叶片同化和湿度联系起来。有光时，模型取阻力方程的较大根，并更新叶内 CO₂。无光时采用最小导度。',
        'A assimilation and g₀ minimum conductance (µmol m⁻² s⁻¹), m slope, p air and Cₛ leaf surface CO₂ pressures (Pa), h bounded canopy vapor pressure divided by leaf saturation pressure. r_b and rₛ are boundary and stomatal resistances in m² s µmol⁻¹ before conversion to s m⁻¹.',
        'A 为同化速率，g₀ 为最小导度（µmol m⁻² s⁻¹），m 为斜率，p 和 Cₛ 为气压和叶面 CO₂ 分压（Pa），h 为限幅后的冠层水汽压与叶面饱和水汽压之比。边界层阻力 r_b 和气孔阻力 rₛ 在这里用 m² s µmol⁻¹，随后换算为 s m⁻¹。',
        'src/ResistanceCanopyStomataBallBerryMod.F90#L100-L153',
      ),
      '2': eq(
        'model',
        m`r_s=\frac{r_{\min}}{F_R F_T F_D\,\beta}`,
        'Jarvis multiplies the responses to light, temperature, air dryness and soil water. A smaller soil water factor raises resistance even under strong light.',
        'Jarvis 将光照、温度、空气干燥程度和土壤水分的响应因子相乘。即使光照很强，土壤水分因子减小也会使气孔阻力升高。',
        'rₛ stomatal and r_min minimum resistance (s m⁻¹). F_R, F_T, F_D and β are dimensionless light, temperature, humidity deficit and root-zone water factors.',
        'rₛ 和 r_min 为气孔阻力和最小阻力（s m⁻¹）。F_R、F_T、F_D 和 β 分别为光照、温度、湿度亏缺和根区水分因子，均无量纲。',
        'src/ResistanceCanopyStomataJarvisMod.F90#L75-L94',
      ),
    },
  ),

  rad: eq(
    'model',
    m`\tau_{dd}=g_d+(1-g_d)e^{-k_d V}`,
    'Direct sunlight can pass through a gap or be attenuated by leaves and stems. This term counts light that remains direct at ground level. Scattered light is handled separately.',
    '直射阳光可以穿过空隙，也可以在枝叶间衰减。这里仅计算抵达地面时仍为直射光的部分，散射光另算。',
    'τ_dd direct-to-direct transmittance, g_d direct gap fraction, k_d beam extinction coefficient, V effective leaf plus stem area index. All are dimensionless.',
    'τ_dd 为直射光直接透过率，g_d 为直射空隙率，k_d 为直射消光系数，V 为有效叶、茎面积指数之和，均无量纲。',
    'src/CanopyRadiationTwoStreamMod.F90#L182-L217',
    {
      '1': eq(
        'model',
        m`\begin{aligned}
          g_i&=(1-g_b)e^{-V_c/(2\mu)}\\
          g_d&=\min(1-f_v,g_b+g_i)\\
          g_f&=0.05
        \end{aligned}`,
        'For an active canopy, crown geometry and sun angle set the gap between crowns. The model adds within-crown gaps, caps the direct gap at the uncovered fraction and fixes the diffuse gap at 5%.',
        '有有效冠层时，树冠形状和太阳角度决定冠间空隙。模型再加入冠内空隙，直射空隙率上限为未覆盖比例，散射空隙率固定为 5%。',
        'g_b between-crown and gᵢ within-crown contributions, g_d direct and g_f diffuse gaps, V_c crown depth times foliage area density, μ cosine of solar zenith angle, fᵥ vegetation fraction. All are dimensionless.',
        'g_b 和 gᵢ 为冠间和冠内空隙贡献，g_d 和 g_f 为直射和散射空隙率，V_c 为冠深乘以枝叶面积密度，μ 为太阳天顶角余弦，fᵥ 为植被覆盖率，均无量纲。',
        'src/CanopyRadiationTwoStreamMod.F90#L101-L116',
      ),
      '2': eq(
        'switch',
        m`g_d=g_f=\begin{cases}0&V>0\\1&V=0\end{cases}`,
        'With any active canopy, all incoming light enters the two-stream calculation. A zero gap still allows transmission through the foliage.',
        '只要存在有效冠层，全部入射光都进入双流辐射计算。即使空隙率为零，光仍可透过枝叶。',
        'g_d direct and g_f diffuse gap fractions, V effective leaf plus stem area index. All are dimensionless.',
        'g_d 和 g_f 为直射和散射空隙率，V 为有效叶、茎面积指数之和，均无量纲。',
        'src/CanopyRadiationTwoStreamMod.F90#L101-L121',
      ),
      '3': eq(
        'switch',
        m`g_d=g_f=\begin{cases}1-f_v&V>0\\1&V=0\end{cases}`,
        'Direct and diffuse light bypass the canopy over the same uncovered area. If vegetation covers 70%, both gap fractions equal 30%.',
        '直射和散射光都可从同一片未覆盖区域直接到达地面。植被覆盖率为 70% 时，两种空隙率均为 30%。',
        'g_d direct and g_f diffuse gap fractions, fᵥ vegetation fraction, V effective leaf plus stem area index. All are dimensionless.',
        'g_d 和 g_f 为直射和散射空隙率，fᵥ 为植被覆盖率，V 为有效叶、茎面积指数之和，均无量纲。',
        'src/CanopyRadiationTwoStreamMod.F90#L101-L125',
      ),
    },
  ),

  'surface-drag': eq(
    'model',
    m`r_h=\max\!\left(1,\frac{1}{C_h U}\right),\quad r_q=r_h`,
    'Above a canopy, stronger winds or a larger heat exchange coefficient reduce the aerodynamic resistance to heat and water vapor. Both options use a lower resistance bound.',
    '冠层上方，风速越大或热交换系数越大，热量和水汽传输的空气动力学阻力越小。两种方案都给阻力设置了下限。',
    'rₕ heat resistance and r_q moisture resistance (s m⁻¹), Cₕ dimensionless heat exchange coefficient, U reference wind speed (m s⁻¹). The lower bound is 1 s m⁻¹.',
    'rₕ 和 r_q 为热量和水汽传输阻力（s m⁻¹），Cₕ 为无量纲热交换系数，U 为参考高度风速（m s⁻¹）。阻力下限为 1 s m⁻¹。',
    'src/ResistanceAboveCanopyMostMod.F90#L159-L170',
    {
      '1': eq(
        'model',
        m`\begin{aligned}
          D_j&=\ln\!\left(\frac{z-d}{z_{0j}}\right)-\psi_j\\
          C_h&=\frac{\kappa^2}{D_m D_h}
        \end{aligned}`,
        'Monin–Obukhov similarity corrects the wind and heat profiles for stability. The model updates and limits these corrections during iteration and guards against near-zero denominators.',
        '莫宁–奥布霍夫相似理论用大气稳定度修正风速和热量廓线。迭代时模型会更新并限制修正量，同时防止分母过小。',
        'z reference height, d displacement and z₀ⱼ roughness length (m). j is momentum m or heat h. ψⱼ stability correction, κ von Kármán constant, Dⱼ corrected profile term and Cₕ heat exchange coefficient are dimensionless.',
        'z 为参考高度，d 为零平面位移，z₀ⱼ 为粗糙度长度（m），j 表示动量 m 或热量 h。ψⱼ 为稳定度修正，κ 为冯·卡门常数，Dⱼ 为修正后的廓线项，Cₕ 为热交换系数，均无量纲。',
        'src/ResistanceAboveCanopyMostMod.F90#L81-L160',
      ),
      '2': eq(
        'model',
        m`\begin{aligned}
          x&=258.2\,C_{\rm zil}\kappa\sqrt{u_*z_{0m}}\\
          z_{0h}&=\max(10^{-6},z_{0m} e^{-x})
        \end{aligned}`,
        'The Chen formulation updates thermal roughness using friction velocity. For a positive Czil and fixed momentum roughness, stronger friction shortens the thermal roughness length until it reaches the floor.',
        'Chen 方案利用摩擦速度更新热力粗糙度。Czil 为正且动量粗糙度固定时，摩擦速度增大会缩短热力粗糙度长度，直至触及下限。',
        'z₀ₘ momentum and z₀ₕ heat roughness lengths (m), u* friction velocity (m s⁻¹), Czil empirical coefficient, κ = 0.40. The viscosity factor 258.2 has units s½ m⁻¹, so x is dimensionless.',
        'z₀ₘ 和 z₀ₕ 为动量和热力粗糙度长度（m），u* 为摩擦速度（m s⁻¹），Czil 为经验系数，κ 为 0.40。黏性系数项 258.2 的单位为 s½ m⁻¹，因此 x 无量纲。',
        'src/ResistanceAboveCanopyChen97Mod.F90#L96-L117',
      ),
    },
  ),

  'dynamic-vegetation': eq(
    'switch',
    m`f_v=\begin{cases}
      f_g&k\in\{1,6,7\}\\
      1-e^{-0.52(L+S)}&k\in\{2,3,8\}\\
      f_{\max}&k\in\{4,5,9\}
    \end{cases}`,
    'This is the initial cover choice. Modes 2, 5 and 6 update leaf area through the natural carbon cycle. Active crops use annual maximum cover. The model then applies a 5% floor and zeroes urban, barren or fully buried vegetation.',
    '上式先确定植被覆盖率。模式 2、5、6 通过自然植被碳循环更新叶面积。启用作物时采用年最大覆盖率。随后模型先设 5% 下限，再将城市、裸地或无有效冠层的覆盖率置零。',
    'k vegetation mode, fᵥ vegetation fraction, f_g supplied green fraction, f_max annual maximum. L and S are leaf and stem area indices before burial (m² m⁻²).',
    'k 为植被模式编号，fᵥ 为植被覆盖率，f_g 为输入的绿色植被覆盖率，f_max 为年最大覆盖率。L 和 S 为埋雪修正前的叶、茎面积指数（m² m⁻²）。',
    'src/PhenologyMainMod.F90#L135-L163',
  ),

  crop: eq(
    'switch',
    m`I_{\rm crop}=\mathbf{1}_{\{k=1\}}\,\mathbf{1}_{\{c>0\}}`,
    'The crop carbon routine runs only with option 1 and a positive crop type. For those cells, crop growth replaces the natural vegetation carbon update. Option 0 turns this routine off.',
    '选择方案 1 且作物类型编号为正时，才调用作物碳循环。这些网格改由作物生长过程更新碳库。方案 0 关闭该功能。',
    'k crop option, c crop type code, I_crop activation flag. Each indicator equals 1 when its condition holds and 0 otherwise.',
    'k 为作物开关，c 为作物类型编号，I_crop 为作物模块启用标记。两个判据满足时各取 1，否则取 0。',
    'src/PhenologyMainMod.F90#L156-L163',
  ),
}
