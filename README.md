# guitar-tab-motion · 吉他指弹可视化播放器

把一份谱（GP / MusicXML / 自带 JSON）渲染成「会动的指弹谱」：横向指板手型 + 和弦图 + 六线谱逐拍高亮 + 可变速播放 + 一键导出竖屏视频。手机竖屏优先，纯前端零依赖，可加到主屏幕当 PWA 用。

![墨纸 · 默认](docs/v3-ink.png)

![宣纸 · 主题](docs/v3-paper.png)

设计规范见 [docs/DESIGN-v3.md](docs/DESIGN-v3.md)。

## 现在能做什么（M1）

- 竖屏单屏布局：标题 / 小节号 / 当前和弦 + 和弦图 + 手指图例 / 横向 15 品指板 / 六线谱 / 图例 / 状态行 / 进度条
- 指板：整手手型淡色底 + 当前拍按弦点高亮（带左手 1–4 指编号）
- 六线谱：两小节窗口、和弦名、小节号、拍号行、当前拍发光竖条 + 逐拍脉冲
- 播放：内置拨弦合成音源（无外部资源），0.25×–1.5× 变速，单小节循环
- 交互：点谱面任意拍跳转
- 导出：canvas + 音频轨录成 WebM（手机浏览器直接下载）

## 手机安装（APK）

`dist/guitar-tab-motion.apk`（约 41 KB，v1+v2+v3 签名，minSdk 21 / targetSdk 33，**不申请任何权限**，全离线）。

```bash
bash android/build_apk.sh     # 重新构建 → dist/guitar-tab-motion.apk
```

壳子是 `android/src/com/littlecodesauce/guitartab/MainActivity.java`：一个 WebView 加载 `assets/index.html`（就是 `web/index.html` 同一份文件），竖屏锁定、深色状态栏、不缩放。包名 `com.littlecodesauce.guitartab`，桌面名「指弹谱」。


## 导入格式

顶栏 `＋ 导入` 三格：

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
