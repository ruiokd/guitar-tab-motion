# 压缩台账（LEDGER）

## r000001 · 第1轮：M1 渲染器 + 仓库骨架 + GitHub 空仓库（turn）
M1 渲染器落地：web/index.html 单文件 1080x1200 竖屏，指板手型/和弦面板/六线谱逐拍高亮/变速/循环/点拍跳转/WebM 导出；零依赖。
仓库骨架：README、LICENSE、.gitignore、PWA manifest+sw+icon、.github/workflows/pages.yml、shared/score.schema.json；2 个 commit。
已建 GitHub 空仓库 ruiokd/guitar-tab-motion（Public，无 README），push 卡在 GitHub sudo 验证（需 2FA/密码）。
沙箱无 GitHub 凭证；应用内 WebView 保留 ruiokd 登录 cookie（另一套凭证）。
视觉验证用本地 chrome headless（/workspace/.pw/chrome-linux/chrome）；窄屏布局在 WebView 实测 360 宽无溢出。

