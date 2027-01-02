# JigsawCards 接入说明

2026-11-02，第四批按字母顺序选择已接 FB 的游戏。源目录：`C:/Works/git/yxl/FBIGCrack/FBIGCrack/JigsawCards/local-game`，只读引用。LordlingKeep 仅有 FB 来源离线版本记录，MakeoverCleaningASMR/MakeupKitBeautySalon/MatchColoring 无已接 FB 记录，因此跳过。

## 构建与改造

- 引擎与平台：Cocos2d-JS 3.17 / cleverapps 1.501.2。
- 保留全部源关卡资源及 test/norest 离线模式；移除 Firebase 脚本，全部键接 SDK 云档。原 IIFE 内状态提供只读观察入口；离开真实加载场景后才 gameReady，连接器激励/插屏公共接口转 YouTube。
- 公共构建 `tools/lib/build-fb-fourth.cjs`、平台桥 `platform/fourth-batch-yt.js`；源 SHA256 清单 `tools/manifests/fb-fourth-sources.json`。源版本变化即退出，从源重建不叠加；文本 LF 归一化、二进制原字节。回滚为移除本适配并从源重建，不手改 staging、不回写源。
- 官方 SDK 是首个同步 script；firstFrameReady 来自加载首帧，gameReady 来自实际就绪。统一冻结 RAF、定时器、输入、网络与音频，屏蔽网页 visibility 恢复通路。
- 在 Playables 的 localStorage/indexedDB 为 null 环境运行，先 loadData 成功再 saveData；不使用原平台账号、第三方广告或外部统计服务。

## 激励广告失败提示（2027-01-02）

- `tools/lib/build-fb-fourth.cjs` 在 JigsawCards 分支各匹配一次连接器的 `showRewardedVideoCallback` 和主脚本原有的 `AdError` 通知。无填充、接口不可用、同步抛错或 Promise 拒绝时，调用原有 `RewardedAdsManager.onRewardedError`，由游戏通知队列显示一次 `Ads are not available right now, please try again late`。提示异常也会执行原失败回调。回滚方式为还原这两处构建替换并重建。
- 只有严格返回 true 才发奖。正常关闭未获奖时返回 false，不显示请求失败提示。插屏逻辑不变。
- 运行下方 HTTPS 服务后执行 `node tools/verify-jigsawcards-social.cjs`。五个关卡回归通过，随后独立页面阻断 SDK 脚本，验证接口不可用时连续两次请求均可结束，每次只提示一次且不发奖。截图在 `tools/state/jigsaw-social/ad-failure-1.png` 和 `ad-failure-2.png`。无填充拒绝、空拒绝和同步异常另做隔离测试，未复现线上广告库存不足。
- 官方套件内授奖、正常关闭未获奖、拖拽、云档刷新均通过。本地暂停 9/9。并发无头预检启动 13.944 秒，单独复测 MUST 6/6、初始包 7.96 MiB、启动 3.91 秒，未触发 sendScore。ZIP 的 1,955 个文件均与构建目录一致。

## 禁用原平台社交功能（2026-12-31）

仅移除地图 Invite 后，第 26 关起仍会触发原平台每 7 天一次的 `checkConnection`。它会打开登录窗口，加载缺失的 `sign_in_window` 图集和 JSON，随后显示 Error / Reload。此问题与 YouTube 云档无关。

- `tools/lib/build-fb-fourth.cjs` 中的 `disableJigsawSocial` 只用于 JigsawCards。连接器使用自带的 `NoSocial`，保留 test/norest 平台标识和原存档键。分享渠道为空，评价地址为空，主动调用分享、好友请求和评价接口时按原协议返回未完成。
- 主脚本移除周期登录检查、好友工具栏入口、邀请页脚和奖励分享勾选框，禁用赠礼和 `RateWindow.CanRate`。保留正常结算、奖励、YouTube 广告、云档以及真实资源错误提示。原通用组件和语言资源可能仍有相关文本。
- 每个补丁核对源指纹和匹配次数，跨行替换以相邻声明为界。回滚本次变更可移除 `disableJigsawSocial` 调用并重新构建，原地图 Invite 补丁独立保留。
- 启动下方 HTTPS 服务后运行 `node tools/verify-jigsawcards-social.cjs`。测试只在独立浏览器中按章节和关卡设置起始进度，未逐关通关。第 7、12、21、26、27 关均进入地图，未加载登录或评分资源。第 26 关检查接口返回、打开设置并点击进入拼图。截图和日志在 `tools/state/jigsaw-social/`。独立直开时浏览器请求的 favicon.ico 返回 404，不涉及游戏资源。
- 补充实测使用鼠标拖拽完成前两关及第 26 关。第 26 关结算显示 32 金币和 1 颗星，继续后回到第 27 关地图并弹出正常的 Magic Puzzles 活动。见 `tools/state/jc-play26-end.png`、`tools/state/jc-play26-after410.png`。未逐项验证所有限时奖励。
- 官方预检 MUST 6/6，首包 5.03 MiB，gameReady 4.697 秒，未触发 sendScore。本地暂停 9/9。官方套件内原生拖拽、音频、云档刷新、激励拒奖及授奖通过。ZIP 含 1,955 个文件，已逐个与构建目录比对。

## 大地图邀请（2026-12-31，首次修复）

- YouTube 版禁用大地图左侧的 Invite。构建脚本只在 JigsawCards 分支中移除 `SideBar.loadAvailable` 的邀请注册和 `InviteIcon` 类（含分享点击、状态刷新）。注册与类定义各匹配一次，残留引用会中止构建。保留其他活动、通用错误提示和存档。回滚时移除该段补丁后重建。
- 原路径不存在时，脚本只读使用同级 `../gamePopStar/JigsawCards/local-game`。本次 1,954 个源文件全部通过原清单指纹校验，只复制清单内文件。
- 独立本地浏览器在初始化时设置第 15 关测试进度，未逐关通关。原邀请条件满足，平台仍列出 share 和 invite，实际大地图只显示活动图标。点击邀请原位置未弹出网络错误，右上角设置可打开。截图见 `tools/state/jc-clicked.png`、`tools/state/jc-menu.png`。
- 下方命令复测通过。官方 MUST 6/6，初始包 5.68 MiB，本地暂停 9/9，拼图拖拽、云档刷新及激励拒奖和授奖通过。无头 Chrome 并发测试启动 7.336 秒，超出 5 秒推荐值，未触发 sendScore。

## 初次接入验证

官方套件 MUST 全 PASS（SDK 顺序、首包、首帧顺序、真实 gameReady、云档），暂停九项全 PASS；原生输入、平台静音、激励拒奖 false / 授奖 true、SDK 云档跨刷新读取均已验证。证据目录 `tools/state/fourth-acceptance/JigsawCards/`，暂停日志 `tools/state/fourth-pause-JigsawCards.log`。

```powershell
node tools/build-jigsawcards-yt.cjs --zip
node tools/serve-https.cjs build/JigsawCards-yt 8020 --host 127.0.0.1
node tools/yt-suite.cjs run --url https://127.0.0.1:8020/ --name JigsawCards --headless
node tools/yt-suite.cjs pause-local --url https://127.0.0.1:8020/ --headless
node tools/verify-fb-fourth-yt.cjs JigsawCards
```

产物 `build/JigsawCards-yt/`，ZIP `build/JigsawCards-yt.zip`（根 index.html，不嵌套 ZIP）。广告图独立保存 `marketing/JigsawCards/ad-540x756.png`，540×756、无文字/数字/logo，内置 imagegen 根据实测截图重构；参考截图同目录、提示词见 `marketing/fourth-batch-prompts.json`。

未覆盖：正式账号跨设备云档、全部关卡/全部可选道具和真机长时间运行；不使用假分数满足 sendScore 推荐项。

最终数据：完整资源 107.05 MiB，1955 个文件，ZIP 99.77 MiB；Initial bundle size of 7.96 MiB（本次启动/刷新较大值），刷新 loadData 2896 字节、恢复 18 个原存档键。重复构建全部文件 SHA256 一致，无未解释异常或 404。汇总见 `docs/第四批FB游戏验收摘要.json`。

真实教程匹配：组合数 8 → 6，并写入 jigsolitaire_test_game_save。只读模型用于定位节点，实际操作是 CDP 鼠标拖拽，不调用内部移动/通关函数。

5 秒加载是推荐项，冷启动/软件 WebGL/并发/代理环境有时产生警告，报告保留实测时序，不提前发送 ready。SDK 只保存游戏已提交状态，不把在局内尚未结算的状态等同于已提交云档。
