# guitar-tab-motion · 工程状态（交接文件）

> 跨会话续接用。新会话第一件事：读它，然后从「下一步」继续。

## 一、项目一句话（2026-12-27 改口，见 docs/PLAN-v2.md）
手机横屏的指弹谱工作台：**导入任意谱源（图片/文件/音频）→ 统一 score.json → 按档位出多版编配（L1 骨架 → L4 完整指弹）→ 指板 + 六线谱逐拍高亮播放**。
不做：曲库平台、协作、印刷排版。M1 的竖屏渲染核保留为渲染引擎，产品形态改为**横屏**。
工程根目录：`/workspace/guitar-tab-motion`（GitHub：`ruiokd/guitar-tab-motion`，Public；Pages：https://ruiokd.github.io/guitar-tab-motion/ ）

## 二、进度
- 步骤 1 ✅ 渲染器 M1：单文件 `web/index.html`，1080×1200 虚拟画布，指板手型/和弦图/六线谱高亮/变速/循环/点拍跳转/WebM 导出
- 步骤 2 ✅ 仓库骨架：README / LICENSE / .gitignore / manifest / sw.js / icon.svg / Pages 工作流 / score.schema.json，2 个 commit
- 步骤 3 ✅ 已上线：3 个 commit 推到 `ruiokd/guitar-tab-motion`，Pages（Actions 方式）构建成功，https://ruiokd.github.io/guitar-tab-motion/ 返回 200；临时 classic PAT 已删除（验证 401）
- 步骤 4 ✅ P1 横屏（v3 艺术版）：`web/index.html` 重写为墨纸/宣纸双主题 + 雕版六线谱（符干/符尾/附点）+ 金缮游标 + 手写批注 + 指法注疏侧板 + 走带；规范见 `docs/DESIGN-v3.md`；截图 `docs/v3-ink.png` / `v3-paper.png`
- 步骤 4b ✅ P1 横屏：1920×1080 画布；顶栏（标题/小节/L1–L4 chips/导入/导出/主题）、指板、和弦面板 + 和弦条、四小节六线谱、底部控制条；旧竖屏存 legacy/portrait.html；APK 改 landscape 重打（45KB）
- 步骤 5 ✅ P2 文件导入：`web/js/importers.js`（MusicXML / MIDI / ASCII 六线谱 / score.json）+ 通用 score 模型 + assignFrets；`.gp*` 未接
- 步骤 6 🟡 P3 图片 OCR：`web/js/ocr.js` 纯前端（弦线投影 + 模板数字）——合成图 4/4 正确(0.87–0.93)，整屏截图不可靠；待做：剪裁预处理 / 校对界面
- 步骤 7 ✅ P4 编配档位：`Model.arrangeNotes` 已通用化（任意导入谱都能切 L1–L4）
- 步骤 8 🟡 P5 音频扒谱：`server/transcribe.py`（demucs 可选 + basic-pitch + 拍点量化 + assign_frets）、`server/app.py`（FastAPI /transcribe）、`.github/workflows/transcribe.yml`（inbox→scores 自动 commit）——代码写完，未在本机跑过（无依赖/无 GPU）
- 步骤 5 ⬜ M3：扒谱后端（Demucs htdemucs_6s → Basic Pitch → Viterbi 指法 → score.json）
- 步骤 6 🟡 APK ✅ 已出：`dist/guitar-tab-motion.apk`（41KB，无权限，离线 WebView 壳，竖屏锁定）；构建脚本 `android/build_apk.sh`（aapt+javac+dx+apksigner，无 Gradle）
- 步骤 7 ⬜ M4：1080×1920 60fps 成片导出

## 三、当前规模
`web/index.html` 约 560 行（渲染 + 音频 + 录制全在里面）；其余为配置/文档，无构建链、无 npm 依赖。

## 四、不能破坏的架构铁律
1. 渲染层零依赖：单文件、纯 Canvas 2D，不引外部字体/图片/音频，断网也能开。
2. 数据契约唯一：`shared/score.schema.json`，弦号统一 1=高音弦、6=低音弦；-1 表示闷音。改前端先对契约。
3. 时间只有一个来源：`state.beat`（全局拍，浮点）；所有高亮、指板、和弦面板都从它推出来，不许各自计时。
4. 顶点参数只住一处：`SHAPES` / `BARS` / `SCORE` 常量块，函数里不写死数值。
5. 任何新输入（GP 文件、扒谱结果）必须先在数据层转成 score.json，渲染层不认第二种格式。

## 五、关键实现约定
- 虚拟画布 `VW=1080, VH=1200`，`fitCanvas()` 用 dpr（上限 2）缩放。
- 几何常量 `FRET`（x 60→680，15 品，琴枕在右）与 `TAB`（x0 60，小节宽 470）。
- 拍点高亮：`isCur = (bi===curBar && b===curBeatInBar)`，暂停时也高亮当前拍。
- 和弦面板手指图例按手指去重，取最低音弦代表。
- 状态行从右往左排版（`items` 循环），避免右对齐文字互相压。
- 窄屏：`#app{width:100vw;overflow:hidden}`、HUD `flex-wrap: wrap`（360 宽实测 canvas 360×400 不溢出）。

## 六、下一步（P1 横屏）
把 `web/index.html` 的 1080×1200 竖屏改成横屏 16:9（1920×1080 虚拟画布）：顶栏（标题 / 小节 / L1–L4 档位 chips / 导入按钮）+ 指板（占上半）+ 六线谱（占下半，自动滚动居中当前小节）+ 底部控制条（播放 / 前后 / 进度 / 变速 / 循环 / BPM）。
验收：手机横屏（WebView 量 rect 无溢出）+ chrome headless 截图核版式；旧竖屏版留在 `legacy/portrait.html`。

## 七、已知待办与坑
- 沙箱内无 GitHub 凭证（无 gh、无 ~/.ssh、无 token 文件），push 必须靠用户给通道。
- 浏览器（应用内 WebView）仍保留 `@ruiokd` 的登录 cookie，那是另一套凭证，shell 用不到。
- 应用内浏览器不能跑 `.app.html`（WebView 版本低于 152），也不支持截图落盘 → 视觉验证用 `/workspace/.pw/chrome-linux/chrome --headless=new --disable-dev-shm-usage --user-data-dir=/tmp/chrN --screenshot`。
- Chrome headless 桌面最小窗口约 500px，窄屏要看真实宽度得在 WebView 里量 `getBoundingClientRect()`。
- 本地 `file://` 打开时 service worker 注册被跳过（`location.protocol.startsWith('http')` 守卫）。
- 未验证：音频合成音色未在真机扬声器试听；WebM 导出未在手机上实测落盘；APK 未在真机装过（沙箱无 adb，只验了签名与 aapt badging）。
- GitHub WebView 登录已退出（2026-12-27），再进 github.com 需要账号密码 + 2FA。
- 本地还有 1 个 commit（STATE 更新）待推。
- 已推送到 `cc84aea`（P1 横屏 + APK），Pages 部署 success，站点 title 已变 `指弹谱 · guitar-tab-motion`；临时 PAT 已删（401），WebView 已退出登录（`/settings/tokens` → 跳 `/login`，需密码 + 2FA）。

## 八、续接提示词
> 继续做 guitar-tab-motion。先读 `/workspace/guitar-tab-motion/STATE.md` 和 `docs/PLAN-v2.md`。
> 产品形态：手机横屏；能力：导入图片/文件/音频谱 → score.json → L1–L4 多档编配 → 播放。
> 现在做 P1 横屏布局。别改三条铁律（零依赖渲染、单一 score.json 契约、state.beat 单一时间源）。

## 九、交付语气约定
简体中文，短段落，先给工件再解释；数字/结论要标"已验证 / 未验证"。
