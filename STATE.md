# guitar-tab-motion · 工程状态（交接文件 · v4 收尾版 2026-12-27）

> 跨会话续接：先读本文件，再看 `docs/设计稿-v4-玻璃暗色界面.md`。项目已到可交付、可长期用状态，下面是「交付了什么 / 没验什么 / 下一步做什么」。

## 一、项目一句话

手机横屏的指弹谱工作台：**导入谱源（图片 / MusicXML / MIDI / ASCII / score.json / 音频扒谱）→ 统一 score.json → 按档位出 L1–L4 编配 → 六线谱 + 指板逐拍高亮播放**，双主题（墨夜 / 水墨玉石），零外链、可离线、可装 APK。
仓库：`ruiokd/guitar-tab-motion`（Public）｜站点：https://ruiokd.github.io/guitar-tab-motion/ ｜根目录 `/workspace/guitar-tab-motion`
当前 HEAD：`aed63da`（已推、Pages success）。

## 二、已交付（v4 终版）

| 层 | 交付物 | 状态 |
|---|---|---|
| 界面 | `web/index.html` 单文件（DOM + SVG，约 1120 行）：1440×810 设计稿 + 横屏撑满视口；四小节卡 / 和弦图随把位 / 发光指法徽章 / 指板看板 / 波形 + 32 小节刻度 / 走带 / 设置·调音器弹层 / 深链 | ✅ |
| 双主题 | 暗色「墨夜」玻璃拟物金铜；亮色「水墨留白 + 温润玉石」（宣纸底 + 远山 SVG、青白玉卡、朱砂印章、青玉/暖珀/黛青/朱砂 指法色、紫檀指板、青玉播放键与波形） | ✅ |
| 数据层 | `web/js/model.js`（score 模型 + L1–L4 arrange + SHAPES）、`importers.js`（MusicXML/MIDI/ASCII/JSON）、`ocr.js`（纯前端六线谱识别）、`shared/score.schema.json` | ✅ |
| 音频 | **内置扒谱 `web/js/transcribe.js`**（YIN 基频 + 中值平滑 + 分段 + IOI 拍点估计 + 量化 + assignFrets；node 自测 12/12 音、beat 0.5s=120BPM 全对）；WebAudio 内置拨弦（triangle + 八度泛音 + lowpass）、节拍器方波、调音器六弦试听；`server/app.py` + `transcribe.py`（basic-pitch，`--demucs` 可选） | 🟡 服务端代码写就，沙箱未跑 |
| 手机壳 | `android/`（WebView 壳，无 Gradle，aapt+javac+dx）：沉浸式全屏 + 容器吃 insets + 刘海安全区；`onShowFileChooser` 导入；`INTERNET` + cleartext 供局域网扒谱 | ✅ 1.4 / code 4，70 KB |
| CI | `pages.yml`（push + `workflow_run` 接力部署 web/）、`transcribe.yml`（inbox/** → scores/ + web/scores/ → commit） | ✅ 最近两次部署 success |
| 文档 | `README.md`、`docs/设计稿-v4-玻璃暗色界面.md`（含终版对照 + 视口策略 + 音频链路）、`docs/使用说明-一页.md`、`docs/v4-*.png` 截图 4 张、`docs/横屏稿评审-问题清单与保留项.md`、`legacy/v3-canvas-1920.html` | ✅ |

## 三、文件清单（交付向）

- `web/index.html` —— 全部界面与逻辑（双皮肤、走带、指板、弹层、深链 `?bar=&theme=&play=&pop=`）
- `web/js/model.js` / `importers.js` / `ocr.js` —— 数据层；缺失时页面有兜底常量不白屏
- `dist/guitar-tab-motion.apk`（70 KB，`com.littlecodesauce.guitartab`，1.4）与 `android/build_apk.sh`
- `server/app.py`（FastAPI `/transcribe`、`/health`）、`server/transcribe.py`（CLI：`python transcribe.py song.mp3 -o scores/song.json [--demucs]`）、`server/requirements.txt`
- `.github/workflows/pages.yml`、`transcribe.yml`
- `docs/设计稿-v4-玻璃暗色界面.md`、`docs/使用说明-一页.md`、`docs/v4-墨夜.png` / `v4-宣纸.png` / `v4-1080p.png` / `v4-终版-双主题.png`
- `.compact/LEDGER.md` —— 历轮压缩账本

## 四、架构铁律（不许破）

1. 渲染层零外链：单文件，不引外部字体/图片/音频，断网可开（v4 用 DOM+SVG，不再是纯 Canvas，但仍零依赖）。
2. 数据契约唯一：`shared/score.schema.json`；弦号 1=高音弦、6=低音弦；-1 表示闷音。
3. 时间只有一个来源：`state.beat`（浮点拍）；高亮、指板、波形、走带全从它推，不许各自计时。
4. 顶点参数只住一处：`TAB{...}` / `FB{...}` / `:root` 的 `--f1…--f4`；函数里不写死数值。
5. 任何新输入必须先在数据层转 score.json，渲染层不认第二种格式。

## 五、关键实现约定（v4）

- 视口：`fitViewport()` 取 `k = min(vw/1440, vh/810)`，`#app` **逻辑尺寸 = 视口/k**、`position:absolute; left:0; top:0; transform:scale(k)` —— 20:9 屏逻辑宽约 1754（卡片变宽），4:3 屏逻辑高约 1080（栅格拉高），**永不出现黑边**；`vw/vh` 优先 `visualViewport`，`resize / orientationchange` 重算；`#app` padding 带 `env(safe-area-inset-*)`。
- 竖屏（`max-aspect-ratio:11/10`）摘掉 `body.fit`，走流式堆叠 + 滚动。
- 翻页：每页 4 小节（`page = floor(barIdx/4)`），循环区间 = 当前页 16 拍。
- 和弦图把位 = `SHAPES[chord]` 真实品位（`base = minF<=1 ? 0 : minF`），与 tab 数字一致。
- APK 壳：`FrameLayout` 容器吃 insets → WebView 尺寸=可见区（`WebView.setPadding` 不行，只裁剪不缩视口）；沉浸式 `SYSTEM_UI_FLAG_IMMERSIVE_STICKY`；`getDisplayCutout()` 反射取刘海安全区；UA 追加 `GuitarTabMotion/1.4`，页面据此提示 APK 环境。
- 扑克规则：APK 无 `INTERNET` 时音频扒谱不可用；现已加权限，地址存 `localStorage.gtm_server`。

## 六、未验证清单（诚实版）

1. 真机扬声器音色（pluck/tick/tone 只验了 headless 不报错）。
2. `server/transcribe.py` / `app.py` 从未在本机跑过（沙箱无 deps/无 GPU）；GitHub Actions 的 `Transcribe inbox` 也还没被触发过一次。
3. APK 未在真机装过（沙箱无 adb，只验签名与 `aapt dump badging`）；真机 1.4 的黑边/导入也等用户实测反馈。
4. OCR（`ocr.js`）对整屏截图仍不可靠（合成图 4/4 正确 0.87–0.93）。
5. v4 没有成片导出（WebM）；v3 的 canvas 录制路径已留在 legacy。
6. L1–L4 各档与三种导入器在新排版下未逐项截图回归。

## 七、下一步（按优先级）

1. 真机第一件事：用 1.4 装一次，跑一遍「图片谱 / 谱面文件 / 音频（填服务地址）」+ 主题切换，把结果回填本文件。
2. `inbox/` 丢一段 20–30 秒音频触发 `Transcribe inbox`，确认 `scores/` 与 `web/scores/` 都出新文件、Pages 自动接力。
3. 谱面符号补齐：三连音 / 附点 / 延音线（现在每拍一个节点）。
4. A-B 循环区间拖选（现固定当前页）。
5. 成片导出（DOM 版不能用 canvas.captureStream，需另起录制层）。
6. 从 URL 导入谱面（`web/scores/x.json` 已可公网取，加个输入框/深链 `?score=` 即可）。

## 八、坑与通道

- 沙箱无 GitHub 凭证。可行通道：应用内浏览器登 github.com（手输 2FA）→ Settings→Developer settings→Tokens(classic) 建临时 PAT（**含 `.github/workflows` 改动的 push 要带 `workflow` scope**）→ `git -c http.version=HTTP/1.1 push https://ruiokd:<PAT>@github.com/ruiokd/guitar-tab-motion.git main` → 回 Tokens 页删掉（验证 401）。git 对 github 的 TLS 握手常抽，重试 2–4 次。若遇到 GitHub 弹「Confirm access（sudo mode）」需要用户输 6 位验证码。
- 浏览器控制偶发 `browser_action_timeout_outcome_unknown`：停下等用户点继续/刷新，别重复提交。
- 视觉验证：`/workspace/.pw/chrome-linux/chrome --headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage --hide-scrollbars --user-data-dir=/tmp/chrN --window-size=1344,847 --virtual-time-budget=3000 --screenshot=...`（窗口比视口高约 91px，别信截图底部白条）。UA 模拟 APK：`--user-agent="... GuitarTabMotion/1.4"`。
- `web/js/*` 缺失 → 页面用兜底常量（`M = window.Model || null`）。
- `dist/` 在 `.gitignore` 里；APK 通过 `/chat/outputs/` 交付。

## 九、续接提示

> 继续 guitar-tab-motion。先读 `/workspace/guitar-tab-motion/STATE.md` 与 `docs/设计稿-v4-玻璃暗色界面.md`、`docs/使用说明-一页.md`。
> 直接用户口述的当前痛点优先（真机反馈 > 计划）。改完 `web/index.html` 必跑 headless 截图自检；改壳必 `bash android/build_apk.sh` 重打并验 `aapt dump badging`。

## 十、历史（压缩）

v1 竖屏画布 M1 → P1 横屏 1920×1080 → P2/P3/P5 导入器与扒谱脚本 → v3「墨纸·雕版」艺术版（`legacy/v3-canvas-1920.html`）→ **v4 全量重写（DOM+SVG 玻璃工作台，双主题）** → 真机修黑边/insets/导入/音频/CI 谱面发布。细节看 `.compact/LEDGER.md` 与 git log。
