# ZkaliCode 启动首屏

- 桌面与 Web 入口在打包和开发时内联同一份品牌图形和样式。应用脚本尚未执行时就能看到完整的六边形 Z 标志，沿笔画点亮一次。禁止远程资源、旧图标、跳动和强制等待。
- 桌面入口在绘制前读取既有主题设置。更新状态窗口从第一帧跳过遮罩。Web 继续优先使用远程工作区的主题快照。
- 桌面 HTML 管理遮罩。React 的 zcode-react-startup-ready 仍表示首次提交。静默恢复时保留当前动画，出现主界面、迁移状态或错误操作时立即放行。监听遗漏时仅在根节点已有内容时兜底。Web 由 React 直接替换 HTML。
- React 的 RootStartupLoading 使用同样的图形和尺寸，保留状态标签、原有诊断和操作。减少动态效果偏好下不播放动画或过渡。错误状态停止忙碌提示。
- 运行 node scripts/check-zkali-startup-browser.mjs 验证两端预渲染、跨阶段一致性、慢启动、主题、更新窗口、异常交接和无障碍。设置 ZKALI_TEST_SCREENSHOTS 可导出检查画面。
