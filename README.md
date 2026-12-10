# Noah-MP 物理过程实验室

中文交互演示。把同一场降雨送入两套教学方案，通过可旋转剖面、时间轴和过程诊断查看水的去向。打开页面默认进入郑州「7·20」暴雨的最强雨时段。

- **径流与地下水（RUN）** 支持八种方案并排比较，展示地表产流、入渗、含水层补给、地下排泄和邻格交换。点击「看原理」可查看计算判据、当前时步通量、累计贡献及其剖面位置。
- **降水相态（PTP）、冠层辐射（RAD）、地表蒸发阻力（SFR）** 各有两套方案的共同输入、条件响应曲线和原理入口。
- **自定义降雨** 在「数据来源与导入」下载模板。CSV 使用两列 `time,precip_mm`，填写时段起点及该时段累计雨量（mm）。连续等间隔，时间未带时区时按北京时间读取。导入和计算在浏览器内完成。

## 在线演示

[打开 Noah-MP 物理过程实验室](https://xlei1997.github.io/noahmp-mechanisms/)

可在首页地址后追加 `?event=demo` 进入教学匀雨，或追加 `?event=zhengzhou-2021#run-principles` 直达郑州事件过程诊断。

GitHub Pages 从 `main` 分支的 `/docs` 发布。更新源码后执行 `npm run build`，将 `dist/` 的构建结果同步到 `docs/`，保留 `.nojekyll`。

## 本地预览

安装 Node.js 24 或更高版本，在项目根目录执行：

```sh
npm ci
npm run dev
```

生产构建可用 `npm run build` 生成，输出在 `dist/`。执行 `npm run preview` 检查生产构建。压缩包内的静态文件由 HTTP 服务直接托管。

## 数据和计算口径

郑州事件采用 2021 年 7 月 20 日 08:00 至 7 月 21 日 08:00 的郑州国家气象站实测雨量，共 24 条。总雨量为 624.1 mm，16:00–17:00 雨量为 201.9 mm，时间均为北京时间。本页转录 S2 的时间和雨量两列，原始雨量保持不变。 [Zhang、Wang 与 Kong（2026），附表 S2](https://www.mdpi.com/2073-4441/18/19/2428) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [国务院调查组报告](https://www.mem.gov.cn/xw/bndt/202201/t20220121_407135.shtml)

径流量和过程贡献来自四层教学土柱与含水层的水量收支计算。土壤湿润度和导水率可调，事件实际初始土壤条件为待确认。流域出口洪峰还取决于空间雨场、下垫面与汇流。方案原理及参数化关系可查阅页面的「技术手册」与「计算口径与来源」。 [Noah-MP v5.0 技术说明](https://www2.mmm.ucar.edu/wrf/users/physics/phys_refs/LAND_SURFACE/noah_mp_tech_note.pdf) · [He 等（2023）](https://gmd.copernicus.org/articles/16/5131/2023/) · [NCAR Noah-MP 源码](https://github.com/NCAR/noahmp)
