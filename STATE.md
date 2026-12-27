# guitar-tab-motion · 工程状态（交接文件）

> 跨会话续接用。新会话第一件事：读它，然后从「下一步」继续。

## 一、项目一句话
把一份吉他指弹谱渲染成"会动的谱"：横向指板手型 + 和弦图 + 六线谱逐拍高亮 + 变速播放 + 竖屏视频导出。手机浏览器/PWA 优先。
不做：完整曲库、乐谱编辑器、账号体系。
工程根目录：`/workspace/guitar-tab-motion`（GitHub：`ruiokd/guitar-tab-motion`，Public；Pages：https://ruiokd.github.io/guitar-tab-motion/ ）

## 二、进度
- 步骤 1 ✅ 渲染器 M1：单文件 `web/index.html`，1080×1200 虚拟画布，指板手型/和弦图/六线谱高亮/变速/循环/点拍跳转/WebM 导出
- 步骤 2 ✅ 仓库骨架：README / LICENSE / .gitignore / manifest / sw.js / icon.svg / Pages 工作流 / score.schema.json，2 个 commit
- 步骤 3 ✅ 已上线：3 个 commit 推到 `ruiokd/guitar-tab-motion`，Pages（Actions 方式）构建成功，https://ruiokd.github.io/guitar-tab-motion/ 返回 200；临时 classic PAT 已删除（验证 401）
- 步骤 4 ⬜ M2：接 alphaTab，读 `.gp3/.gp4/.gp5/.gpx/.musicxml/.mxl/.atex`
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

## 六、下一步（M2）
读 alphaTab（npm `@coderline/alphatab`）解析 `.gp5/.gpx/.musicxml/.mxl` → 转成 score.json 喂给现有渲染器。
验收：拖入一个 .gp5 文件，指板/六线谱能逐拍跟着 alphaTab 播放进度走。

## 七、已知待办与坑
- 沙箱内无 GitHub 凭证（无 gh、无 ~/.ssh、无 token 文件），push 必须靠用户给通道。
- 浏览器（应用内 WebView）仍保留 `@ruiokd` 的登录 cookie，那是另一套凭证，shell 用不到。
- 应用内浏览器不能跑 `.app.html`（WebView 版本低于 152），也不支持截图落盘 → 视觉验证用 `/workspace/.pw/chrome-linux/chrome --headless=new --disable-dev-shm-usage --user-data-dir=/tmp/chrN --screenshot`。
- Chrome headless 桌面最小窗口约 500px，窄屏要看真实宽度得在 WebView 里量 `getBoundingClientRect()`。
- 本地 `file://` 打开时 service worker 注册被跳过（`location.protocol.startsWith('http')` 守卫）。
- 未验证：音频合成音色未在真机扬声器试听；WebM 导出未在手机上实测落盘；APK 未在真机装过（沙箱无 adb，只验了签名与 aapt badging）。
- GitHub WebView 登录已退出（2026-12-27），再进 github.com 需要账号密码 + 2FA。
- 本地 2 个 commit 待推（STATE 更新 / APK），下次有 token 时 `git push origin main`。

## 八、续接提示词
> 继续做 guitar-tab-motion。先读 `/workspace/guitar-tab-motion/STATE.md`。
> 现在做第 3 步收尾（push + Pages）或第 4 步 M2（alphaTab 接入）。别改 `web/index.html` 的三条铁律。

## 九、交付语气约定
简体中文，短段落，先给工件再解释；数字/结论要标"已验证 / 未验证"。
