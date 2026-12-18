# AlecaFrame-ZH Plus

适用于 Windows 的社区汉化增强包。它在 AlecaFrame-ZH 的原界面中改进简体中文用词、遗物规划搜索和长列表刷新。没有额外悬浮窗。非官方项目，与 Digital Extremes、Overwolf 或 AlecaFrame 无隶属关系。

**预览版 0.2.0**　新增遗物开启建议、奖励选择提示、中文字体和世界周期倒计时。0.1.0 已在 AlecaFrame 3.0.7 中核对原生菜单。0.2.0 的新增功能使用页面副本及模拟数据测试，尚未验证真实任务。Plus 不提供中文游戏画面识别，也不改变付费功能或结果数量限制。

## 开启建议

在「遗物规划」中完成分析，选好纪元和队伍人数。建议只比较 AlecaFrame 当前筛选返回的持有记录，最多列出前三种。结果被截断或库存过期时请留意提示。点击建议可以展开各部件的持有情况。

- **白金优先**　每种遗物只取实际持有的精炼等级中单次期望白金最高的一档。未知价格不参与排名，数值来自应用已有分析。
- **收集优先**　按可补齐的不同缺件数排序，同分再看白金。这是缺件种类数，并非掉率。没有确认的缺件时回到白金排序。
- **游戏中**　上游提供推荐列表或奖励卡后，沿用优先模式，保留原始位置。奖励按已知白金价格比较，同价并列。收集优先时先考虑有明确数量缺口的部件。不会替你选择，也不会自行读取游戏内存。

有些成品记录只说明「已拥有、已精通或在铸造厂」其中之一。只有当前铸造厂返回明确状态时，才会分开显示。未加载的类别、未知价格、缺少制作历史都可能导致信息不全。无法据此判断已出售物品的完整历史。Plus 仅持久保存优先模式，不另外保存玩家库存。

## 可以搜什么

| 在遗物规划里输入 | 传给原有查询的内容 |
| --- | --- |
| 前纪Ａ８遗物 | Meso A8 |
| 古纪 I1 | Lith I1 |
| 安魂 Ⅲ | Requiem III |
| Hildryn Prime系统蓝图 | Hildryn Prime Systems Blueprint |
| 枪机 | Receiver |

支持常见纪元、部件、完整物品名和中英混输。英文或无法确定的名称会原样交给应用。最终搜索结果取决于应用支持的字段。原来的排序、筛选和持有条件保持不变。

## 安装与还原

前提是你已有 [AlecaFrame-ZH 对应版本](https://github.com/DDA-007/AlecaFrame-ZH/tree/be2514822eb0b8d18a4f7b95a9967d9a28cd63a5)。此包单独使用不会汉化官方 AlecaFrame。

**使用前请了解上游风险。** [社区补丁作者](https://github.com/DDA-007/AlecaFrame-ZH/blob/be2514822eb0b8d18a4f7b95a9967d9a28cd63a5/README.md)说明，其启动器会让当次 Overwolf 会话中所有扩展的完整性错误仅被记录。Plus 不附带或运行该启动器，无法消除上游风险。如果需要保留默认完整性保护，请勿启动社区补丁。

1. 退出社区补丁，下载 [Releases](https://github.com/rchau8502/AlecaFrame-ZH-Plus/releases) 中带版本号的 ZIP，解压。
2. 把整个 `AlecaFrame-ZH-Plus` 文件夹放到社区补丁文件夹里，与 `Start-AlecaFrame-ZH.ps1` 并列。不要放进 Overwolf 的安装目录。
3. 打开增强包文件夹，双击 `Install.cmd`。可直接升级未改动的 0.1.0，须保留原版备份。下次启动社区补丁时生效。如果 Windows 阻止运行，请保留现有安全设置。使用 GitHub 自动生成的 Source code 压缩包无法直接安装。
4. 要恢复原来的社区版，退出社区补丁，双击 `Restore.cmd`。这只还原 Plus 的改动。

安装器只替换社区目录里的 `alecaframe-zh-cn.js`，并在旁边保留 `.plus.bak` 备份。若版本或文件校验不符将停止，不要强行覆盖。安装和还原无需管理员权限。Plus 不读取 Warframe 进程，不改动游戏或 Overwolf，也不上传搜索词。上游应用和社区补丁原有的数据处理仍由各自负责。

## 从源码验证

使用 Node.js 22.14+ 和 npm。运行 `npm ci --ignore-scripts`、`npm test`、`npm run build`。输出在 `dist/AlecaFrame-ZH-Plus`。构建会读取锁定版本并验证 SHA-256。设置环境变量 `ZH_SOURCE` 指向已有社区补丁目录可离线读取。可选的 `MAIN_HTML` 指向本机原版 main.html，测试不会运行其自带脚本。

在 Windows PowerShell 中设置好 `ZH_SOURCE` 后，运行 `.\tests\windows.ps1` 可在独立副本中复测安装与还原。

已关闭翻译模块中轮询仓库图片的调试日志。大批量刷新按节点的父链查找重复子树。译名缓存最多保存 8192 个条目，仅存在于当前页面。构建只使用上游 MIT 授权的翻译模块，不包含 AlecaFrame 本体、账号文件或游戏素材。

## 致谢

基于 [DDA-007/AlecaFrame-ZH](https://github.com/DDA-007/AlecaFrame-ZH) 的 MIT 授权代码。感谢想吃西瓜、DDA-007 及社区贡献者。详见 [LICENSE](LICENSE)。
