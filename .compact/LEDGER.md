# 压缩台账（LEDGER）

## r000001 · 第1轮：M1 渲染器 + 仓库骨架 + GitHub 空仓库（turn）
M1 渲染器落地：web/index.html 单文件 1080x1200 竖屏，指板手型/和弦面板/六线谱逐拍高亮/变速/循环/点拍跳转/WebM 导出；零依赖。
仓库骨架：README、LICENSE、.gitignore、PWA manifest+sw+icon、.github/workflows/pages.yml、shared/score.schema.json；2 个 commit。
已建 GitHub 空仓库 ruiokd/guitar-tab-motion（Public，无 README），push 卡在 GitHub sudo 验证（需 2FA/密码）。
沙箱无 GitHub 凭证；应用内 WebView 保留 ruiokd 登录 cookie（另一套凭证）。
视觉验证用本地 chrome headless（/workspace/.pw/chrome-linux/chrome）；窄屏布局在 WebView 实测 360 宽无溢出。

## r000002 · 第2轮：push + Pages 上线 + 删临时 token（turn）
用户过 GitHub sudo 验证后，网页上生成 classic PAT（repo+workflow），API 开 Pages(build_type=workflow)，push 成功。
Pages 部署跑绿，站点 200：https://ruiokd.github.io/guitar-tab-motion/ ；sw.js / manifest 也是 200。
token 用完立刻在 Settings→Tokens 删除，API 复验 401。
复盘要点：撤走的是沙箱凭证；应用内 WebView 的 cookie 会话仍在（ruiokd），github.com/login 会直接跳 dashboard。
遗留：本地 1 个 commit（STATE 更新）未推；下次有 token 再 push。

## r000003 · 第3轮：离线 APK + 退出 GitHub 登录（turn）
APK 出炉：android/ 无 Gradle 工程（aapt+javac+dx+apksigner），assets/index.html 复用 web/index.html。
产物 dist/guitar-tab-motion.apk 41KB，minSdk21/target33，无任何权限，v1+v2+v3 签名，sha256 62af6b0d...
GitHub WebView 已退出登录（github.com 显示营销页），再进需 2FA。
待办：2 个本地 commit 未推。

## r000004 · 第4轮：改口定方案 v2（横屏 + 多格式导入 + 分级编配）（turn）
用户改口：产品=横屏、能导入任意谱源（图片优先，文件/音频同样需要）、同一首生成多档编配（L1 骨架→L4 完整指弹）。
写 docs/PLAN-v2.md：三入口导入管线（本地纯CV六线谱OCR / homr / alphaTab / Demucs+BasicPitch）、结果回传三条路（GH Actions inbox→scores、局域网 FastAPI、手机本地）。
已开技能：large-project-workflow + live-compact + ask-gate + skill-creator；改进记 harness_rsi。
下一步 P1：横屏重构 1920x1080 虚拟画布，竖屏旧版留 legacy/。

## r000005 · 第5轮：P1 横屏布局 + L1–L4 档位（turn）
P1 横屏落地：web/index.html 重写为 1920x1080，顶栏(L1-L4 档位/导入/导出/主题) + 指板 + 和弦面板/和弦条 + 四小节六线谱 + 底栏(播放/前后/进度/变速/循环/换档)。
arrange(level) 四档：L1 两节点旋律、L2 每拍旋律+首拍低音、L3 分解(去内声部)、L4 全；点档位切换即变谱。
浅色(暖白/蓝/橙)为默认，?theme=dark 或左上 ☾ 切深色；旧竖屏存 legacy/portrait.html。
APK 改 landscape 重打：45KB，sha256 bc9e751b…；/chat/outputs 已更新。
踩坑：drawTopBar 里引用了 forEach 外部变量 L → ReferenceError 整屏空白；已删。

## r000006 · 第6轮：推送 P1 上线 + 退出登录恢复 2FA（turn）
用户重新登录后：建 classic PAT(gtm push temp 2) → push cc84aea（P1 横屏+APK）→ Actions 部署 success，站点 title 变 指弹谱 · guitar-tab-motion。
删除 token（复验 401）→ /logout 退出 → /settings/tokens 跳 /login（需密码+2FA），状态回到要求。
遗留：本地 1 个 commit（STATE 更新）待推。

## r000007 · 第7轮：P2 文件导入 + P3 OCR + P5 音频管线（turn）
P2/P4/P5 代码落地：importers.js(MusicXML/MIDI/ASCII/score.json)、model.js(通用 score+arrange)、ocr.js(纯前端六线谱 OCR)。
测试 test/unit.html：ASCII/MusicXML/MIDI 解析通过；OCR 合成图 4 数字全对(0.87-0.93)，整屏截图不可靠。
server/transcribe.py + app.py(FastAPI /transcribe) + requirements.txt + .github/workflows/transcribe.yml(inbox→scores commit)。
APK 重打 58K（assets 含 js/），sha256 2a84e1fe…；web/index.html 数据驱动重写，支持任意 score 载入。
未验证：basic-pitch/demucs 未实跑；.gp* 未接；OCR 校对界面未做。

## r000008 · 第8轮：v3 艺术版视觉重做（turn）
v3 艺术版落地：墨纸(默认)/宣纸双主题；六线谱主画布60%+雕版弦线(压印副线)+符干/符尾/附点+右手pima+左手手指+技巧字母+手写批注(let ring/rubato/v/把位)。
指法注疏侧板：乌木纹+黄铜品丝+把位虚框+上一指型残影+金线滑移；金缮游标(金线+墨滴)；走带黄铜轨+唱针。
抬头：宋体曲名+朱砂印「指弹」+小节/4-4/♩=+L1-L4 刻痕声部开关+藏印菜单(印)。
规范 docs/DESIGN-v3.md（比例/色板/字体/tab细节/禁区）；截图 docs/v3-ink.png, v3-paper.png；APK 重打 58K sha b99d4fcf…。

## r000009 · 第9轮：保留左手手指徽记（①②③④）+ 图例（turn）
用户要求保留「哪个手指按哪一品」元素：六线谱每个品位数字左上角画 jade 圆圈徽记 1-4（食指/中指/无名指/小指），tab 区左下加同款图例一行。
另修：图例与拍号重叠（下移到 yBot+112）；APK 重打 58K sha debe9bc9…

