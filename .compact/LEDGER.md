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

