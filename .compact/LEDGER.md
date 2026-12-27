# 压缩台账（LEDGER）

## r000012 · 第12轮：真机黑边 + 导入无反应 + 音频链路（APK 1.2→1.4）（turn）
- 黑边：fitViewport 改「逻辑尺寸=视口/k」；壳用 FrameLayout 容器吃 insets + 沉浸式 + getDisplayCutout 反射（WebView.setPadding 只裁剪不缩视口，是上一版失败原因）
- 导入：壳补 WebChromeClient.onShowFileChooser + onActivityResult（WebView 默认不处理 input[type=file]）
- 音频：Manifest 加 INTERNET + usesCleartextTraffic；设置弹层加「扒谱服务地址」输入（localStorage.gtm_server）
- UA 追加 GuitarTabMotion/1.4；APK 1.4 / code 4，70KB
- 验证：headless 844×390 / 1024×768 / 1344×756 / 1920×1080 / 2400×1080 无黑边

## r000013 · 第13轮：谱面走 Pages 发布（CI 接力）（turn）
- transcribe.yml 增 Publish scores into Pages dir：scores/*.json → web/scores/ 同 commit
- pages.yml 加 workflow_run(Transcribe inbox, completed) + if conclusion==success（GITHUB_TOKEN 推送不触发 push 事件）
- 下载地址 https://ruiokd.github.io/guitar-tab-motion/scores/<名>.json
- 验证：Deploy Pages aed63da success，站点 200

## r000014 · 第14轮：项目收尾（STATE 重写 + 使用说明 + 交付清单）（turn）
- STATE.md 重写为 v4 收尾版（已交付表 / 文件清单 / 铁律 / 视口约定 / 未验证 / 下一步 / 通道）
- 新增 docs/使用说明-一页.md；APK 交付为 /chat/outputs/guitar-tab-motion-1.4.apk
- 未验证清单已列：真机音色、server 未跑过、ocr 不稳、无成片导出、L1-L4 未逐档回归

## s000001 · v4 交付 收尾（2026-12-27）（stage）
阶段摘要 · v4 交付 收尾（2026-12-27）（11 张轮卡片）
- r000001 第1轮：M1 渲染器 + 仓库骨架 + GitHub 空仓库: M1 渲染器落地：web/index.html 单文件 1080x1200 竖屏，指板手型/和弦面板/六线谱逐拍高亮/变速/循环/点拍跳转/WebM 导出；零依赖。  [raw/-]
- r000002 第2轮：push + Pages 上线 + 删临时 token: 用户过 GitHub sudo 验证后，网页上生成 classic PAT（repo+workflow），API 开 Pages(build_type=workflow)，push 成功。  [raw/-]
- r000003 第3轮：离线 APK + 退出 GitHub 登录: APK 出炉：android/ 无 Gradle 工程（aapt+javac+dx+apksigner），assets/index.html 复用 web/index.html。  [raw/-]
- r000004 第4轮：改口定方案 v2（横屏 + 多格式导入 + 分级编配）: 用户改口：产品=横屏、能导入任意谱源（图片优先，文件/音频同样需要）、同一首生成多档编配（L1 骨架→L4 完整指弹）。  [raw/-]
- r000005 第5轮：P1 横屏布局 + L1–L4 档位: P1 横屏落地：web/index.html 重写为 1920x1080，顶栏(L1-L4 档位/导入/导出/主题) + 指板 + 和弦面板/和弦条 + 四小节六线谱 + 底栏(播放/前后/进度/变速/循环/换档)。  [raw/-]
- r000006 第6轮：推送 P1 上线 + 退出登录恢复 2FA: 用户重新登录后：建 classic PAT(gtm push temp 2) → push cc84aea（P1 横屏+APK）→ Actions 部署 success，站点 title 变 指弹谱 · guitar-tab-motion。  [raw/-]
- r000007 第7轮：P2 文件导入 + P3 OCR + P5 音频管线: P2/P4/P5 代码落地：importers.js(MusicXML/MIDI/ASCII/score.json)、model.js(通用 score+arrange)、ocr.js(纯前端六线谱 OCR)。  [raw/-]
- r000008 第8轮：v3 艺术版视觉重做: v3 艺术版落地：墨纸(默认)/宣纸双主题；六线谱主画布60%+雕版弦线(压印副线)+符干/符尾/附点+右手pima+左手手指+技巧字母+手写批注(let ring/rubato/v/把位)。  [raw/-]
- r000009 第9轮：保留左手手指徽记（①②③④）+ 图例: 用户要求保留「哪个手指按哪一品」元素：六线谱每个品位数字左上角画 jade 圆圈徽记 1-4（食指/中指/无名指/小指），tab 区左下加同款图例一行。  [raw/-]
- r000010 第10轮：v4 界面全量重写（DOM+SVG 玻璃工作台）: - web/index.html 从 1920×1080 canvas 重写为 DOM+SVG（约 1100 行）：四小节卡 / 和弦图随把位 / 发光徽章 / 指板看板 / 波形+32 刻度 / 走带 / 弹层 / 深链  [raw/-]
- r000011 第11轮：亮色皮肤改「水墨留白+温润玉石」: - 独立亮色皮肤：宣纸底 #F4F1EA + 远山 <svg class="mountains">、青白玉玻璃卡、朱砂印章 .seal、青玉/暖珀/黛青/朱砂 指法色、紫檀指板、青玉播放键与波形  [raw/-]
原文均可 read <id> 回读；已折叠卡片不删。

## r000015 · 第15轮：内置扒谱（端上 YIN）+ 从链接导入 + APK 1.5（turn）
- web/js/transcribe.js：YIN 基频→midi→分段→IOI 估拍→量化→assignFrets+指法；node 自测 12/12 音、beat=0.5s(120BPM)
- 音频扒谱不再要地址：无 gtm_server 走内置；有地址才 POST 给 basic-pitch 服务
- 设置弹层加「从链接导入谱面」（scores/x.json 贴地址即导入），地址框贴谱面链接会自动转填；?score=<url> 深链
- web/scores/demo.json 示例；sw.js 升 gtm-v2 + 网络优先
- APK 1.5 / code 5，78KB

## 已折叠
- r000001 第1轮：M1 渲染器 + 仓库骨架 + GitHub 空仓库 → s000001
- r000002 第2轮：push + Pages 上线 + 删临时 token → s000001
- r000003 第3轮：离线 APK + 退出 GitHub 登录 → s000001
- r000004 第4轮：改口定方案 v2（横屏 + 多格式导入 + 分级编配） → s000001
- r000005 第5轮：P1 横屏布局 + L1–L4 档位 → s000001
- r000006 第6轮：推送 P1 上线 + 退出登录恢复 2FA → s000001
- r000007 第7轮：P2 文件导入 + P3 OCR + P5 音频管线 → s000001
- r000008 第8轮：v3 艺术版视觉重做 → s000001
- r000009 第9轮：保留左手手指徽记（①②③④）+ 图例 → s000001
- r000010 第10轮：v4 界面全量重写（DOM+SVG 玻璃工作台） → s000001
- r000011 第11轮：亮色皮肤改「水墨留白+温润玉石」 → s000001
