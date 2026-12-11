# obsidian-prism-dashboard

ZkaliCode 专属 Obsidian-Prism 风格 Token 与网安作战数据大屏模块，以零第三方图表依赖的内联 SVG 与动态浅水玻璃瓶呈现本地 SQLite 遥测数据。

不变量：

- 本地优先与零云端依赖：大屏仅消费本地 `AppUsageSnapshot`，不依赖 ZCode 商业化套餐或远端监控接口。
- 双主题光学可读性：在 Obsidian Graphite 暗色与 Daylight Crystal 亮色主题下均维持高对比度文字与无 NaN 零值安全渲染。
- Hook 接点：由 `packages/ui/src/settings/usage-stats/AppUsagePanel.tsx` 通过公开入口 `index.ts` 接入。
