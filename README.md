# guitar-tab-motion · 吉他指弹练习台

把一份谱（图片 / MusicXML / MIDI / ASCII 六线谱 / 自带 JSON / 音频扒谱）变成一块**会跟着拍走的指弹练习台**：四小节六线谱逐拍高亮 + 实时指板 + 波形走带，双主题（墨夜 / 水墨玉石），纯前端零依赖，可离线当 PWA 用。

![v4 · 墨夜（暗色）](docs/v4-墨夜.png)

![v4 · 水墨玉石（亮色）](docs/v4-宣纸.png)

![双主题对照](docs/v4-终版-双主题.png)

上手先看 [docs/使用说明-一页.md](docs/使用说明-一页.md)；界面规范与验收清单见 [docs/设计稿-v4-玻璃暗色界面.md](docs/设计稿-v4-玻璃暗色界面.md)；v3 的「墨纸 · 雕版」画布版留在 `legacy/v3-canvas-1920.html`，规范见 [docs/DESIGN-v3.md](docs/DESIGN-v3.md)。

## 界面（v4 终版）

- 布局：设计稿 1440×810，横屏整体等比缩放（任意分辨率构图一致）；竖屏退回流式堆叠。
- 顶部：歌名 + 指弹 Badge + 朱砂印章 + 难度；居中状态卡（小节 05/32 带胶囊进度、♩=120 BPM、4/4、标准调弦、节拍器）；右侧 设置 / 音频输出 / 调音器 / 个人中心。
- 六线谱：每页 4 小节（共 8 页 / 32 小节），每小节一张玻璃卡：和弦图（把位随真实品位）+ 六线谱（弦名 E B G D A E、拍号 1–4、发光指法徽章）+ 金色播放线；底部常驻指法图例。
- 指法徽章：圆内 = 左手 ①②③④（空弦写 0），圆右 = 品位，圆左小字 = 右手 i/m/a/p；当前拍整枚填色。
- 指板看板：13 品、木纹 + 金属品丝 + 珍珠品记，按点与六线谱同源；带品号与「第 N–M 品」把位虚框，正在响的弦高亮。
- 走带：01–32 小节刻度 + 波形（当前页 16 拍有循环底纹）、点击/拖动跳转、播放/暂停（空格）、上一/下一小节（← →）、循环本页、0.5×–1.6× 倍速、节拍器、音量、主题、导出 JSON、全屏。
- 音频：WebAudio 拨弦（triangle + 八度泛音 + lowpass 衰减）、节拍器方波、调音器六弦试听，全部内置无外链。
- 音频扒谱支持平台加密文件本地解锁（`web/js/decrypt.js`：网易云 ncm、QQ 音乐 QMC v1；解密后走内置识别或服务端）。
- 音频扒谱两条路：**内置**（`web/js/transcribe.js`，YIN 基频 → 音符 → 拍点 → score，离线、无依赖）、**服务端**（`server/app.py` basic-pitch，质量更好）；另有「从链接导入谱面」和 `?score=<url>` 深链。
- 双主题：`?theme=light` 或右下主题键切换；暗色 = 玻璃拟物金铜微光，亮色 = 水墨留白 + 温润玉石（宣纸底、远山墨韵、青白玉卡、朱砂印章、青玉/暖珀/黛青/朱砂 指法色、紫檀指板）。
- 深链：`?bar=5` 定位小节、`?theme=light`、`?play=1`、`?pop=settings|tuner`。

## 手机安装（APK）

`dist/guitar-tab-motion.apk`（约 66 KB，v1+v2+v3 签名，minSdk 21 / targetSdk 33，**不申请任何权限**，全离线，横屏锁定）。

```bash
bash android/build_apk.sh     # 重新构建 → dist/guitar-tab-motion.apk
```

壳子是 `android/src/com/littlecodesauce/guitartab/MainActivity.java`：一个 WebView 加载 `assets/index.html`（就是 `web/index.html` 同一份文件），横屏锁定、深色状态栏、不缩放。包名 `com.littlecodesauce.guitartab`，桌面名「指弹谱」。

## 导入格式

设置（右上齿轮）→ 导入谱面：

| 入口 | 吃什么 | 怎么处理 |
|---|---|---|
| 图片谱 | 六线谱截图 / 扫描件 | `web/js/ocr.js` 纯前端：灰度→二值→找 6 条弦线→小节线→数字模板匹配→量化到拍 |
| 谱面文件 | `.json` `.musicxml` `.xml` `.mid` `.midi` `.txt` `.tab` | `web/js/importers.js`：MusicXML / MIDI / ASCII 六线谱各自解析，统一成 score 对象；只有音高的再走 `assignFrets` 定弦品 |
| 音频 | mp3 / wav / m4a / flac / ogg | 发给扒谱服务（下）或 GitHub Actions |

（`.gp3–.gpx` 暂未接，需要在线 alphaTab，后续补。）

## 音频扒谱：两条路

**A. 局域网服务（最快）**

```bash
cd server && pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000      # 电脑 / 旧手机
```
App → `＋ 导入` → `扒谱服务地址` 填 `http://<内网IP>:8000` → 选音频 → 返回 score 直接播。

**B. GitHub Actions（不用自己电脑）**

把音频丢进仓库 `inbox/`（网页或 API 都行）→ `Transcribe inbox` workflow 跑
`Demucs(可选) → Basic Pitch → 拍点量化 → 指法 → scores/<名字>.json` 并自动 commit 回仓库。

流水线代码见 `server/transcribe.py`，CLI 也能单跑：
```bash
python3 server/transcribe.py song.mp3 -o scores/song.json [--demucs]
```

谱面产出后会同时复制到 `web/scores/`，随 Pages 一起发布，手机直接点链接就能下：
`https://ruiokd.github.io/guitar-tab-motion/scores/<名字>.json`（`Transcribe inbox` 跑完会由 `workflow_run` 接力触发一次 `Deploy Pages`）

## 跑起来

```bash
# 任意静态服务器，或直接双击 web/index.html
python3 -m http.server 8080 -d web
```

手机上：部署到 GitHub Pages 后在浏览器打开 →「添加到主屏幕」。录音 / 导出等需要安全上下文的 API 必须走 HTTPS。

## 目录

```
web/                    # 纯静态前端（Pages 根）
  index.html            # M1 渲染器，单文件零依赖
shared/score.schema.json # 谱面数据契约（score.json）
server/                 # 音频扒谱后端（M3，可选）
android/                # 离线 APK 工程（无 Gradle：aapt+javac+dx+apksigner）
dist/                   # 构建产物 guitar-tab-motion.apk
docs/                   # 截图与设计记录
.github/workflows/pages.yml # 推 main 自动部署 Pages
```

## 谱面数据（score.json）

见 `shared/score.schema.json`。核心是小节数组，每拍给出该拍的音：弦号、品位、左手手指、时值。

```json
{
  "title": "不说", "bpm": 120, "timeSig": "4/4", "tuning": "standard",
  "bars": [
    { "no": 5, "chords": ["Em7", "Em7", "Dm7", "Dm7"],
      "beats": [ { "notes": [ { "string": 6, "fret": 7, "finger": 1 } ] } ] }
  ]
}
```

## 路线图

- M1 ✅ 渲染器（当前）
- M2 alphaTab 接入：读 `.gp3/.gp4/.gp5/.gpx/.musicxml/.mxl/.atex`，直接出谱面 + 音频
- M3 扒谱后端：Demucs(htdemucs_6s) → Basic Pitch → Viterbi 指法 → score.json
- M4 成片导出：1080×1920 60fps 视频渲染
- APK ✅ 离线 WebView 壳已能装（android/ + dist/）

## 许可

MIT
