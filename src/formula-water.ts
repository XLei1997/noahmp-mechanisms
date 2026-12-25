import {eq, m} from "./formula-data.ts";

// Use depths throughout the surface comparison so the timestep and unit
// conversions do not change the interpretation from one scheme to the next.
const partition=m`R_0=W\,[f_i+(1-f_i)f_s]`;
const waterEn="W and R₀ are incoming liquid water and initial runoff depth (mm per step). fᵢ is the surface impermeable fraction and fₛ the saturated fraction (0–1). ";
const waterZh="W、R₀ 为本步到达土面的液态水深和初次产流水深（mm）。fᵢ 是表层不透水比例，fₛ 是饱和面积比例（0–1）。";
const wtEn=waterEn+"fₘ is maximum saturated fraction. z is water-table depth (m, positive downward). λ is a decay rate (m⁻¹).";
const wtZh=waterZh+"fₘ 是最大饱和比例，z 是向下为正的地下水埋深（m），λ 为衰减系数（m⁻¹）。";
const top=m`\begin{gathered}f_s=f_m e^{-\lambda z/2}\\${partition}\end{gathered}`;
const run=eq("model",m`\begin{aligned}R_0&=W-I\\R_s&=R_0+E_{\rm sat}\end{aligned}`,
  "Follow a drop reaching the soil. Each scheme partitions liquid input between infiltration and initial runoff. The soil solver then adds any saturation overflow. These are step totals before river routing.",
  "先看真正到达土面的液态水。各方案先算有多少水入渗，余下的形成初次产流。土壤计算后若有饱和溢水，再计入地表径流。这里还没有河道汇流。",
  "W is the liquid supply, including snowpack outflow. I is infiltration. R₀ is the runoff from the initial partition, Eₛₐₜ is soil overflow and Rₛ is total surface runoff. All are equivalent depths in mm over one soil step, summed over substeps.",
  "W 是到达土面的液态水，包含积雪层排水。I 是入渗量，R₀ 是初次产流量，Eₛₐₜ 是土壤饱和溢水，Rₛ 是地表径流总量。各项按土壤时间步汇总，统一换成等效水深（mm）。",
  "src/SoilWaterMainMod.F90#L146-L187",{
    1:eq("model",top,
      "A shallower prognostic water table expands the saturated area. The impermeable area sheds all incoming water. On the rest, only the saturated fraction contributes. The code uses the top-layer soil exponent divided by three for λ.",
      "地下水位由模型逐步更新。水位越浅，饱和面积越大。不透水区的来水全部产流，其余区域按饱和比例产流。源码中 λ 取表层土壤指数的三分之一。",
      wtEn,wtZh,"src/RunoffSurfaceTopModelGrdMod.F90#L41-L50"),
    2:eq("model",top,
      "This branch diagnoses an equilibrium water table and fixes λ at 2 m⁻¹. Holding everything else fixed, increasing depth by 1 m multiplies the saturated fraction by about 0.37.",
      "这个分支使用诊断得到的平衡地下水位，λ 固定为 2 m⁻¹。其他条件不变时，地下水埋深每增加 1 m，饱和面积比例降至原来的约 37%。",
      wtEn,wtZh,"src/RunoffSurfaceTopModelEquiMod.F90#L39-L47"),
    3:eq("model",m`\begin{aligned}D&=S(1-e^{-k\Delta t_d})\\I_*&=\frac{WD}{W+D}\\I&=\min(W,\max(f I_*,K\Delta t))\\R_0&=W-I\end{aligned}`,
      "For positive input, only part of the storage deficit is available during this step. Ice can suppress the preliminary infiltration estimate. The surface conductivity sets a lower bound, then supply sets the upper bound.",
      "有来水时，土壤的储水缺口只有一部分能在本步利用。先算初始入渗量，再考虑冻土影响。随后用表层导水能力限定下限，最后用来水量限定上限。",
      "W, S, D, I*, I and R₀ are liquid supply, total storage deficit, accessible deficit, preliminary and actual infiltration, and initial runoff (mm). k is the infiltration coefficient (d⁻¹), f the ice adjustment (0–1) and K the current surface hydraulic conductivity (mm s⁻¹). Δt and Δt_d are the same step in seconds and days.",
      "W 为来水，S 为总储水缺口，D 为可用缺口，I* 和 I 为初算和实际入渗量，R₀ 为初次产流量（均为 mm）。k 为入渗系数（d⁻¹），f 为冻土修正因子（0–1），K 为表层当前水力传导度（mm/s）。Δt 与 Δt_d 分别以秒和天表示同一时长。",
      "src/RunoffSurfaceFreeDrainMod.F90#L70-L121"),
    4:eq("model",m`\begin{gathered}f_s=\max(0.01,\bar s)^4\\${partition}\end{gathered}`,
      "BATS weights layer saturation by thickness until the profile reaches 2 m or ends. At 50% mean saturation the saturated fraction is 6.25%. At 90% it rises to about 66%.",
      "BATS 按层厚加权计算平均饱和度，累积到 2 m 或剖面底部为止。平均饱和度从 50% 升到 90% 时，饱和面积比例由 6.25% 增至约 66%。",
      waterEn+"s̄ is the thickness-weighted mean of total water content divided by saturated water content in each layer.",
      waterZh+"s̄ 为各层总含水量与饱和含水量之比的层厚加权平均值，无量纲。","src/RunoffSurfaceBatsMod.F90#L49-L61"),
    5:eq("model",m`\begin{gathered}f_s=f_m e^{-3\max(-2-z,\,0)}\\${partition}\end{gathered}`,
      "MMF uses a signed water-table position. Within 2 m of the surface the fraction stays at its maximum. Deeper water tables reduce the contributing area exponentially.",
      "MMF 使用带符号的地下水位置。水位在地面以下 2 m 以内时，饱和面积比例维持最大值。再往下，产流面积随深度呈指数减小。",
      waterEn+"fₘ is maximum saturated fraction. z is the signed level in m (negative underground). The threshold is −2 m and decay rate is 3 m⁻¹.",
      waterZh+"fₘ 为最大饱和比例，z 为水位（m，地下为负）。阈值为 −2 m，衰减系数为 3 m⁻¹。","src/RunoffSurfaceTopModelMmfMod.F90#L39-L47"),
    6:eq("model",m`\begin{aligned}i_m&=(1+b)S_m\\x&=\max\!\left(0,\,1-\frac{i_0+W}{i_m}\right)\\R_0&=W-(S_m-S)+S_m x^{1+b}\end{aligned}`,
      "VIC represents variable storage capacity within a grid cell. When the supply fills the entire capacity curve, x becomes zero and only water beyond the remaining storage runs off. For positive capacity the result is bounded between zero and supply.",
      "VIC 用一条曲线表示网格内不同位置的蓄水能力。来水填满整条曲线时，x 变为零，超过剩余容量的水形成径流。此式适用于容量为正时，最后把结果限制在零和来水量之间。",
      "W and R₀ are input and initial runoff (mm). S and Sₘ are current and maximum upper-soil storage indices (mm). iₘ is maximum point capacity. i₀ = iₘ[1 − (1 − S/Sₘ)^(1/(1+b))] is the starting ordinate (mm). b is a positive shape parameter. x is dimensionless.",
      "W、R₀ 为来水和初次产流量，S、Sₘ 为上部土层当前和最大储水指标，iₘ 为最大点容量，i₀ = iₘ[1 − (1 − S/Sₘ)^(1/(1+b))] 为曲线初始纵坐标（均为 mm）。b 为正的形状参数，x 无量纲。",
      "src/RunoffSurfaceVicMod.F90#L62-L94"),
    7:eq("model",m`R_0=R_i+R_p[1-(1-u)^{b_f}]`,
      "Xinanjiang separates tension water from free water. A piecewise tension-water curve sets a potential contribution on permeable ground. As the free-water store fills, a larger fraction becomes runoff.",
      "新安江方案区分张力水和自由水。先用张力水蓄水曲线分段算出透水区潜在产流量，再按自由水储量调整。自由水越接近蓄满，实际产流越接近潜在值。",
      "R₀, Rᵢ and Rₚ are initial runoff, impermeable runoff and potential permeable runoff (mm). u is the free-water storage fraction (0–1). b_f is the free-water distribution exponent.",
      "R₀、Rᵢ、Rₚ 分别是初次产流量、不透水区产流量和透水区潜在产流量（mm）。u 为自由水蓄满程度（0–1），b_f 为自由水分布指数，无量纲。",
      "src/RunoffSurfaceXinAnJiangMod.F90#L82-L104"),
    8:eq("model",m`\begin{aligned}R_0&=\min(W,\max(0,R_s^*+R_i^*))\\I&=W-R_0\end{aligned}`,
      "Dynamic VIC iterates between two limits. Saturation excess arises where storage fills. Infiltration excess arises where supply outpaces infiltration. Their sum cannot exceed the available water.",
      "动态 VIC 迭代处理两种限制。局部蓄满后出现蓄满产流，供水快于入渗时出现超渗产流。两者之和受本步来水量约束。",
      "W is supplied water, Rₛ* saturation excess, Rᵢ* infiltration excess, R₀ initial runoff and I infiltration (mm per step).",
      "W 为来水，Rₛ* 为蓄满产流，Rᵢ* 为超渗产流，R₀ 为初次产流，I 为入渗量，均为本步水深（mm）。",
      "src/RunoffSurfaceDynamicVicMod.F90#L277-L294")
  });

const slope=eq("model",m`q_b=s_d K_b`,
  "Options 3, 6, 7 and 8 share this lower boundary. At the same drainage slope a more conductive bottom layer passes water faster.",
  "选项 3、6、7、8 共用这个下边界。排水坡度参数相同时，底层导水能力越强，排水越快。",
  "q_b is bottom drainage and K_b bottom hydraulic conductivity (m/s). s_d is the dimensionless drainage slope parameter.",
  "q_b 为土柱底部排水通量，K_b 为底层水力传导度（均为 m/s），s_d 为无量纲排水坡度参数。","src/SoilWaterDiffusionRichardsMod.F90#L126-L129");
const aq=m`q_g=(1-f_{\max})C e^{-\Lambda-\lambda z}`;
const aqEN="q_g is groundwater discharge and C the baseflow coefficient (mm/s). fₘₐₓ is the maximum impermeable fraction and Λ the grid topographic index. z is water-table depth (m), λ the decay rate (m⁻¹).";
const aqZH="q_g 为地下水排泄，C 为基流系数（均为 mm/s）。fₘₐₓ 是剖面最大不透水比例，Λ 是网格地形指数，z 为地下水埋深（m），λ 为衰减系数（m⁻¹）。";
const sub=eq("switch",m`\begin{aligned}j\in\{1,2\}&:\ q_b=0\\j\in\{3,4,6,7,8\}&:\ q_b=\gamma K_b\\j=5&:\ q_b=D_b g_b+K_b\end{aligned}`,
  "Start with the lower boundary. Zero bottom drainage in options 1 and 2 still permits groundwater discharge, which the model calculates separately. Other options use free drainage or a water-table gradient.",
  "先看土柱底部的边界条件。选项 1 和 2 把这里的底部排水设为零，地下水排泄量另算。其余选项采用自由排水或考虑地下水位影响的水分梯度。",
  "j is the subsurface switch. q_b and K_b are bottom drainage and conductivity (m/s). γ is a dimensionless multiplier, D_b diffusivity (m²/s) and g_b the moisture gradient (m⁻¹).",
  "j 是地下径流开关。q_b 为底部排水通量，K_b 为底层水力传导度（均为 m/s），γ 为无量纲乘子，D_b 为扩散率（m²/s），g_b 为含水量梯度（m⁻¹）。",
  "src/SoilWaterDiffusionRichardsMod.F90#L123-L144",{
    1:eq("model",aq,"An evolving aquifer supplies baseflow. With other terms fixed, deeper water tables suppress discharge. C and λ depend on the soil state and properties.",
      "地下水状态随时间演变。其余量不变时，埋深越大，排泄越弱。C、λ 取决于土壤状态和属性。",aqEN,aqZH,"src/GroundWaterTopModelMod.F90#L122-L125"),
    2:eq("model",aq,"This branch diagnoses an equilibrium depth. It sets C to 4 mm/s and λ to 2 m⁻¹ before the topographic and depth reductions.",
      "先诊断平衡水位。此分支设 C = 4 mm/s、λ = 2 m⁻¹，再考虑地形与水位的衰减作用。",aqEN,aqZH,"src/RunoffSubSurfaceEquiWaterTableMod.F90#L38-L46"),
    3:slope,
    4:eq("model",m`q_b=(1-f_{\max})K_b`,"Frozen soil reduces the conducting fraction. At fixed K_b, a 20% impermeable fraction leaves 80% of the drainage flux.",
      "冻结降低有效导水比例。若 K_b 不变，最大不透水比例为 20% 时，排水通量是完全透水时的 80%。",
      "q_b and K_b are bottom drainage and conductivity (m/s). fₘₐₓ is the maximum impermeable fraction (0–1).",
      "q_b 为底部排水通量，K_b 为底层水力传导度（m/s），fₘₐₓ 为剖面最大不透水比例（0–1）。","src/SoilWaterDiffusionRichardsMod.F90#L130-L132"),
    5:eq("model",m`q_b=K_b+D_b\frac{\theta_b-\theta_*}{\Delta z_b}`,
      "MMF estimates water content below the soil column from the water table. A wetter lower boundary can offset gravitational drainage.",
      "MMF 根据水位估算土柱下方的含水量。若下边界较湿，水分梯度项可抵消部分重力排水。",
      "q_b and K_b are drainage and conductivity (m/s), D_b is diffusivity (m²/s), θ_b and θ* are bottom and boundary water content (m³/m³), Δz_b is bottom layer thickness (m).",
      "q_b 和 K_b 为排水通量和水力传导度（m/s），D_b 为扩散率（m²/s），θ_b 和 θ* 为底层及下边界体积含水量（m³/m³），Δz_b 为底层厚度（m）。","src/SoilWaterDiffusionRichardsMod.F90#L133-L144"),
    6:slope,7:slope,8:slope
  });

const infEN="i* is candidate infiltration. Kₛ and K are saturated and current conductivity (m/s). χ is the ratio of the capillary factor to the infiltration accumulator in this routine.";
const infZH="i* 是候选入渗率，Kₛ 和 K 分别为饱和和当前水力传导度（m/s）。χ 表示本例程中毛管系数项与入渗累积变量的比值。";
const dynamic=eq("model",m`i_{\max}=(1+B)i_*`,
  "Dynamic VIC first uses the selected infiltration law to obtain a local rate. It scales that rate to represent variation within the cell, then solves for runoff and infiltration together.",
  "动态 VIC 先按选定的入渗关系求局部入渗率，再考虑网格内的空间差异。这个上限还要与供水量和蓄水能力一起参与迭代。",
  "i* is the local rate and iₘₐₓ the scaled maximum (m/s). B is the dimensionless heterogeneity parameter.",
  "i* 是局部入渗率，iₘₐₓ 是放大后的入渗上限（均为 m/s），B 是无量纲空间异质性参数。",
  "src/RunoffSurfaceDynamicVicMod.F90#L99-L111",{
    1:eq("model",m`i_*=\frac{S}{2\sqrt{\Delta t}}+K_*`,
      "The first term describes capillary absorption over this step. The second is a conductivity term bounded between one third and two thirds of saturated conductivity. Available supply limits infiltration.",
      "第一项表示本时间步的毛管吸水作用，第二项把导水项限制在饱和水力传导度的三分之一到三分之二之间。实际入渗还受来水限制。",
      "S is sorptivity (m s⁻¹ᐟ²), Δt the step (s), K* the bounded conductivity and i* candidate infiltration (m/s).",
      "S 为吸渗率（m/√s），Δt 为步长（s），K* 和 i* 是限幅后的导水项与候选入渗率（m/s）。","src/SoilWaterInfilPhilipMod.F90#L82-L95"),
    2:eq("model",m`i_*=K_s+\chi(K_s-K)`,
      "For a positive accumulator the extra capillary term decreases as infiltration accumulates, all else equal. The routine also checks the water supply.",
      "入渗累积变量为正时，若其他条件不变，入渗累积越多，额外的毛管驱动作用越小。随后还要检查可供入渗的水量。",
      infEN,infZH,"src/SoilWaterInfilGreenAmptMod.F90#L76-L88"),
    3:eq("model",m`i_*=K_s+\frac{0.82(K_s-K)}{\exp(0.82/\chi)-1}`,
      "The exponential term reduces capillary enhancement as infiltration accumulates. This expression covers positive χ. For zero capillary factor the routine uses K before the supply check.",
      "指数项使毛管增益随入渗累积而衰减。此式适用于 χ 为正。毛管系数项等于零时先用 K，再检查来水量。",
      infEN,infZH,"src/SoilWaterInfilSmithParlangeMod.F90#L85-L102")
  });
const off=eq("switch",m`D_{\rm tile}=0`,"The off switch bypasses the tile routines. Soil drainage through the lower boundary can still occur.",
  "关闭暗管排水后，模型跳过暗管例程，土柱底部仍可能排水。","Dₜᵢₗₑ is water removed by tiles in this step (mm).","Dₜᵢₗₑ 为本步暗管排水量（mm）。","src/SoilWaterMainMod.F90#L191-L196");
const tile=eq("switch",m`\begin{aligned}j=1&:\ r=3,\quad f>0.30\\j=2&:\ r=3,\quad f>0.10\end{aligned}`,
  "Only the Schaake surface branch can call these tile schemes. The drained fraction must strictly exceed the scheme threshold. Passing the test permits drainage but does not guarantee it.",
  "两种暗管方案都要求使用 Schaake 地表产流分支。暗管覆盖比例还要严格超过各自阈值。达到调用条件后，有多少水可排仍取决于土壤状态。",
  "j is the tile switch, r the surface runoff switch and f the tile-drained fraction (0–1).",
  "j 为暗管开关，r 为地表径流开关，f 为暗管排水区面积比例（0–1）。","src/SoilWaterMainMod.F90#L191-L196",{
    0:off,
    1:eq("model",m`D_{\rm tile}=\min\!\left([W_e]_+,\,c\,\Delta t_d\right)`,
      "For the single-layer branch, remove only water above the adjusted field capacity, capped by the drainage capacity over the step.",
      "以单层排水分支为例，只有超过调整后田间持水量的水才能排走，且排水量不能超过本步暗管容量。",
      "Wₑ is excess water and Dₜᵢₗₑ drainage (mm), [ ]₊ takes the positive part, c is capacity (mm/day), Δt_d the step in days.",
      "Wₑ 为超额水量，Dₜᵢₗₑ 为排水量（均为 mm），[ ]₊ 表示取正部，c 为日排水能力（mm/d），Δt_d 为步长（天）。","src/TileDrainageSimpleMod.F90#L64-L80"),
    2:eq("model",m`D_*=\frac{8K_\Delta d h+4K_\Delta h^2}{L^2}`,
      "When groundwater rises above the drains, greater head increases flow. Doubling spacing quarters this preliminary depth at fixed head and equivalent depth. Drain capacity and available water further limit it.",
      "水位高于暗管时，水头越高，排水越强。若水头和等效深度不变，管间距翻倍会使初算排水深降至四分之一。之后还要考虑暗管数量、排水能力与可排水量。",
      "D* is preliminary drainage, KΔ the step-integrated lateral conductivity, d equivalent depth, h positive head above the drains and L spacing (all in m).",
      "D* 为初算排水深，KΔ 为步内累计侧向导水能力，d 为等效深度，h 为高出暗管的正水头，L 为管间距，均为 m。","src/TileDrainageHooghoudtMod.F90#L137-L154")
  });

export const waterEquations={
  run, "subsurface-runoff":sub, "dynamic-vic-infiltration":dynamic, "tile-drainage":tile,
  "evapotranspiration-budget":eq("principle",m`ET=E_c+T+E_g`,
    "Sum the three water losses in the column balance. Canopy and ground exchange are signed. Condensation reduces net loss, and a similar total ET can hide compensating changes between evaporation and transpiration.",
    "把水量收支中的三项水汽交换相加。冠层和地面都可能凝结，使净损失减小。即使总 ET 接近，蒸腾与蒸发也可能此消彼长。",
    "E_c is net canopy evaporation, T plant transpiration and E_g net ground exchange including snow. ET is the sum (mm of water over the same interval).",
    "E_c 为冠层净蒸发，T 为植被蒸腾，E_g 为含雪面在内的地面净水汽交换，ET 为三者总量。均为同一时段等效水深（mm）。","src/BalanceErrorCheckMod.F90#L126-L136"),
  "groundwater-recharge":eq("model",m`S^{n+1}=S^n+(q_r-q_g)\Delta t`,
    "In groundwater TOPMODEL, recharge increases combined soil and aquifer storage and discharge reduces it. The recharge rate is limited to ±10 mm per soil step before this update. Subsequent corrections can change storage.",
    "在含地下水的 TOPMODEL 中，补给增加土壤与含水层的合计储水量，排泄使它减少。此处先将每步补给量限制在 ±10 mm 内，后续还有储水修正。",
    "S is the soil–aquifer store (mm) before and after this update, q_r recharge and q_g discharge (mm/s), Δt soil step (s).",
    "Sⁿ、Sⁿ⁺¹ 为更新前后的合计储水量（mm），q_r 为补给通量、q_g 为排泄通量（mm/s），Δt 为土壤步长（s）。","src/GroundWaterTopModelMod.F90#L140-L149"),
  "column-budget":eq("model",m`\begin{aligned}Q&=R_s+R_b+D\\\epsilon_W&=\Delta S-(P+J-ET-Q)\\F&=L_n+H+LE+G+C\\\epsilon_E&=S_a+Q_p-F\end{aligned}`,
    "Compare the change in storage with water supplied minus water lost. Separately compare absorbed energy and precipitation heat with heat losses and canopy storage. Near-zero residuals indicate closure. Accuracy still requires independent observations.",
    "水量上，用储水变化减去净输入。能量上，用吸收的短波和降水携热减去各散热项与冠层储热。残差接近零说明收支闭合，模拟精度仍要通过观测检验。",
    "Q sums runoff and drainage. Water (mm) includes storage change ΔS, precipitation P, micro and flood irrigation J, ET, surface and subsurface runoff Rₛ and R_b, and tile drainage D. F groups energy losses and storage. Energy (W/m²) includes absorbed shortwave Sₐ, precipitation heat Qₚ, net outgoing longwave Lₙ, sensible H, latent LE including irrigation, ground G and canopy storage change C. ε denotes residuals.",
    "Q 汇总径流与排水。水量项（mm）包括储水变化 ΔS、降水 P、微灌和漫灌 J、蒸散发 ET、地表和地下径流 Rₛ 与 R_b、暗管排水 D。F 汇总各散热项与储热项。能量项（W/m²）包括吸收短波 Sₐ、降水携热 Qₚ、净向外长波 Lₙ、感热 H、含灌溉蒸发的潜热 LE、地热 G 和冠层储热变化 C。ε 表示残差。","src/BalanceErrorCheckMod.F90#L126-L251")
};
