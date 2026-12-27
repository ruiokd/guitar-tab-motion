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

- 步骤 4g ✅ 谱面走 Pages 发布：`transcribe.yml` 增加「Publish scores into Pages dir」把 `scores/*.json` 复制到 `web/scores/` 并同 commit；`pages.yml` 加 `workflow_run: [Transcribe inbox] completed`（Actions 用 GITHUB_TOKEN 推的 commit 不触发 push 事件，必须靠 workflow_run 接力）+ `if conclusion == success`。下载地址 `https://ruiokd.github.io/guitar-tab-motion/scores/<名>.json`
- 步骤 4f ✅ 音频扒谱接上（APK 1.4 / code 4）：Manifest 补 `INTERNET` + `usesCleartextTraffic="true"`（局域网 http 服务）；设置弹层新增「扒谱服务地址」输入（存 `localStorage.gtm_server`，回车/保存均可），音频按钮不再一刀切禁用——没地址时提示去填，填了显示"发给服务：xxx"；`fileAudio` 失败提示带「地址/网络/CORS？」；服务端仍要自己起 `server/app.py`（`pip install -r server/requirements.txt` → `uvicorn app:app --host 0.0.0.0 --port 8000`），或走 `inbox/` + Actions
- 步骤 4e ✅ 真机黑边终极版 + 导入修复（APK 1.3 / code 3，70KB）：WebView 改用 FrameLayout 容器接 insets（父容器 padding → WebView 真实布局尺寸缩小，视口 = 可见区域，不再出现「WebView.setPadding 只裁剪不缩视口」导致的黑条）；沉浸式全屏（隐藏状态栏/导航栏，刘海安全区用反射拿 getDisplayCutout）；补 `WebChromeClient.onShowFileChooser` + `onActivityResult`（WebView 默认不处理 <input type=file>，所以「图片谱 / 谱面文件 / 音频扒谱」点了全无反应）；UA 加 `GuitarTabMotion/1.3`，页面认出 APK 后把「音频扒谱」标灰（无联网权限）
- 步骤 4d ✅ 真机「黑边 / 上下被切」修复（2026-12-27）：`fitViewport()` 改成「逻辑尺寸 = 视口 / k」（k=min(vw/1440, vh/810)），`#app` 绝对定位贴左上再 scale，超宽屏(20:9)多出来的宽度交给栅格，不再左右留黑；`#app` padding 加 `env(safe-area-inset-*)`；APK 壳 `MainActivity` 打开 `setUseWideViewPort(true)` 并按 `WindowInsets` 给 WebView 加内边距（Android 15 强制 edge-to-edge 时状态栏/导航栏/刘海不再压住顶栏走带）；APK 版本 1.2 (versionCode 2)，70KB
- 步骤 4c ✅ v4 玻璃暗色界面（2026-12-27）：`web/index.html` 整体重写为 DOM + SVG（不再是画布），1440×810 设计稿 + 横屏等比缩放；玻璃拟物卡 / 和弦图随把位 / 发光音符徽章 / 指板看板（品丝·珍珠品记·把位虚框）/ 波形 + 32 小节刻度 + A-B 循环底纹 / WebAudio 拨弦与节拍器 / 弹层（档位·调音器·导入）/ 深链 `?bar=&theme=&play=`。规范与验收见 `docs/设计稿-v4-玻璃暗色界面.md`；截图 `docs/v4-墨夜.png`、`v4-宣纸.png`、`v4-1080p.png`；亮色皮肤 = 水墨留白 · 温润玉石（宣纸底 + 远山 <svg class="mountains">、青白玉玻璃卡、朱砂印章、青玉/暖珀/黛青/朱砂 指法色、紫檀指板、青玉播放键与波形；整页亮度 230，暗色 58 不动）；旧画布版存 `legacy/v3-canvas-1920.html`；APK 重打 66KB

## 三、当前规模
`web/index.html` 约 1120 行（CSS 变量 + 布局 + 渲染 + 音频，全在一个文件里）；`web/js/{model,importers,ocr}.js` 仍是数据层依赖（缺失时有兜底常量，页面不会白屏）；无构建链、无 npm 依赖。

## 四、不能破坏的架构铁律
1. 渲染层零依赖：单文件、纯 Canvas 2D，不引外部字体/图片/音频，断网也能开。
2. 数据契约唯一：`shared/score.schema.json`，弦号统一 1=高音弦、6=低音弦；-1 表示闷音。改前端先对契约。
3. 时间只有一个来源：`state.beat`（全局拍，浮点）；所有高亮、指板、和弦面板都从它推出来，不许各自计时。
4. 顶点参数只住一处：`SHAPES` / `BARS` / `SCORE` 常量块，函数里不写死数值。
5. 任何新输入（GP 文件、扒谱结果）必须先在数据层转成 score.json，渲染层不认第二种格式。

## 五、关键实现约定（v4，DOM + SVG）
- 设计稿 1440×810；`fitViewport()` 横屏算 `--s = min(vw/1440, vh/810)` 并整体 `translate(-50%,-50%) scale()`；竖屏（`max-aspect-ratio:11/10`）退回流式堆叠（`body.fit` 摘掉）。
- 两处几何常量：`TAB{vbW,vbH,L,R,y0,dy}`（六线谱）、`FB{y0,xRight,gap,r}`（指板）；改版只动它们。
- 五指配色只在 `:root` 的 `--f1…--f4/--f0`，音符徽章 / 和弦图 / 图例 / 指板共用。
- 时间唯一来源 `state.beat`：`paint()` 由它推 小节号 / 播放线 / 波形剪裁 / 当前拍高亮 / 指板把位；`frame()` 只推进它并触发拨弦与节拍器。
- 小节分页：每页 4 小节（`page = floor(barIdx/4)`），循环区间 = 当前页 16 拍；`?bar=N` 深链定位。
- 和弦图把位 = `SHAPES[chord]` 的真实品位（`base = minF<=1 ? 0 : minF`），不画低把位开放指型。
- 单页最多 4 张卡 = 4×4 拍，拍 x 由 `beatX(k)` 线性推。
- `web/js/*` 缺失时页面用内嵌兜底常量照常跑（`M = window.Model || null`）。

## 六、下一步（v4 之后）
1. 谱面符号补齐：三连音 / 附点 / 延音线（当前每拍一个节点）。
2. A-B 循环区间可拖选（现固定当前页）。
3. DOM 版成片导出（v3 的 canvas 录制路径失效，需要新方案：CSS 动画 + MediaRecorder of captured stream 不行，考虑回到 canvas 只做录制层）。
4. L1–L4 各档截图回归 + 导入器（MusicXML/OCR/扒谱）在新排版下的回归。
5. ~~提交并推送~~ ✅ 已推 `b7aff56`（2026-12-27），Pages 部署 success，站点 https://ruiokd.github.io/guitar-tab-motion/ 已跑 v4（页面里能读到 `水墨留白`/`mountains` 标记）。

## 七、已知待办与坑
- 沙箱内无 GitHub 凭证（无 gh、无 ~/.ssh、无 token 文件）；可行通道：应用内浏览器登 github.com（用户手输 2FA）→ 建 classic PAT（push 含 .github/workflows 改动时要带 workflow scope）→ `git -c http.version=HTTP/1.1 push https://ruiokd:<PAT>@github.com/... main` → 回设置页删 token。git 首次握手偶发 gnutls 失败，重试即可。
- 浏览器（应用内 WebView）仍保留 `@ruiokd` 的登录 cookie，那是另一套凭证，shell 用不到。
- 应用内浏览器不能跑 `.app.html`（WebView 版本低于 152），也不支持截图落盘 → 视觉验证用 `/workspace/.pw/chrome-linux/chrome --headless=new --disable-dev-shm-usage --user-data-dir=/tmp/chrN --screenshot`。
- Chrome headless 桌面最小窗口约 500px，窄屏要看真实宽度得在 WebView 里量 `getBoundingClientRect()`。
- 本地 `file://` 打开时 service worker 注册被跳过（`location.protocol.startsWith('http')` 守卫）。
- 未验证：音频合成音色未在真机扬声器试听（v4 的 pluck/tick 只验了 headless 不报错）；成片导出在 v4 里还没有实现；APK 未在真机装过（沙箱无 adb，只验了签名与 aapt badging）。
- v4 是 DOM+SVG，不用再按 v3 的「纯 Canvas 2D」铁律执行；但零外链、单一契约、单一时间源三条不变。
- 截图注意：`--window-size=1344,847` 才拿到 1344×756 的视口（headless 会吃掉约 91px 的窗口边框）。
- GitHub WebView 登录已退出（2026-12-27），再进 github.com 需要账号密码 + 2FA。
- 2026-12-27：v4 已推 `b7aff56`；临时 classic PAT（repo+workflow）用完即删，token 列表只剩过期的 `exp-ledger`。沙箱内仍无长期凭证，下次 push 还得走浏览器登录 → 建临时 PAT → 推 → 删。
- 已推送到 `cc84aea`（P1 横屏 + APK），Pages 部署 success，站点 title 已变 `指弹谱 · guitar-tab-motion`；临时 PAT 已删（401），WebView 已退出登录（`/settings/tokens` → 跳 `/login`，需密码 + 2FA）。

## 八、续接提示词
> 继续做 guitar-tab-motion。先读 `/workspace/guitar-tab-motion/STATE.md` 和 `docs/PLAN-v2.md`。
> 产品形态：手机横屏；能力：导入图片/文件/音频谱 → score.json → L1–L4 多档编配 → 播放。
> 现在做 P1 横屏布局。别改三条铁律（零依赖渲染、单一 score.json 契约、state.beat 单一时间源）。

## 九、交付语气约定
简体中文，短段落，先给工件再解释；数字/结论要标"已验证 / 未验证"。
