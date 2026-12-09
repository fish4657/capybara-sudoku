# 猫咪数独 · 无广告版

个人/家庭自用的 H5 解谜游戏（原版 Meowdoku 的无广告重制版）。**非商业、不传播、不公开。**

## 在线地址

`https://fish4657.github.io/capybara-sudoku/`

## 游戏内容

- 玩法：每行/每列/每个颜色区域各一只猫，猫不能对角相邻，3 条命
- 原版关卡：5708 关（4×4 ~ 12×12）
- 原版猫咪逐帧动画（idle/appear/cry）
- 17 套猫皮肤 + 精确色板 + 原版爱心/背景/logo
- 交互：单击标 ✕、双击抓猫、滑动连打一排 ✕

## 仓库文件结构

```
├── index.html            # 游戏入口
├── style.css             # 样式
├── game.js               # 游戏逻辑（含关卡加载、皮肤、动画、存档）
├── robots.txt            # 阻止搜索引擎收录
├── assets/
│   ├── levels.json       # 原版 5708 关数据（regionMap + solution）
│   ├── anim/             # 猫咪动画帧（idle/appear/cry 精灵图）
│   ├── textures/         # 17 套猫皮肤
│   └── img/              # 爱心、背景、logo 等
├── README.md             # 本文件
└── CHANGELOG.md          # 操作日志（跨电脑同步用）
```

## 跨电脑协作约定（重要）

**每台电脑操作前，先看 `CHANGELOG.md` 和 `git log`，知道另一台做了什么。**

```bash
# 开始工作前：拉取最新
git pull

# 改完代码后：提交 + 推送（需翻墙）
git add -A
git commit -m "做了什么：一句话说明"
git push
```

**提交信息约定**：写清楚「改了什么」，方便另一台电脑看懂。例如：
- `新增皮肤：接入第 18 套卡皮巴拉皮肤`
- `修复：过关存档 bug`

## 从另一台电脑开始

```bash
git clone https://github.com/fish4657/capybara-sudoku.git
cd capybara-sudoku
git config user.name "你的名字"
git config user.email "你的邮箱"
```

改完 `git push` 即可。**只有 push 这一步需要翻墙**，家人访问不需要。

## 关键逆向信息（供后续维护参考）

| 项 | 值 |
|---|---|
| 原版引擎 | Godot 4.6.1（custom_build，单精度 float32） |
| 原版包 | `~/AI-Desktop/projects/meowdoku-noad/raw/`（XAPK 解包） |
| 纹理格式 | `.ctex`（Godot CompressedTexture2D，magic `GST2`） |
| 关卡解密 | XOR 密钥 `meowdoku-2026-bank-secret` + zstd 解压 |
| 关卡格式 | Godot 二进制 Variant 序列化（MDBK 头） |
| 脚本/关卡 | 原版 `.gdc`/`.bin` 都是 zstd 压缩，非 AES |

## 本机逆向工具（不在仓库里）

逆向工具、原始 APK、完整纹理（89MB）、猫动画源文件都在本机
`~/AI-Desktop/projects/meowdoku-noad/`：

```
├── web/                  # 开发源（含 extract_ctex.py、extract_levels.py、build_single.py 等工具）
├── raw/                  # XAPK 解包产物
├── deploy/               # 本仓库内容（干净游戏文件）
├── export/               # 导出的参考包（原皮猫头像 + 动画帧 + 单文件 HTML）
└── MEMORY.md             # 项目记忆（逆向细节、决策记录）
```

## 自制新皮肤接入流程

1. 参考 `export/原皮猫/` 里的头像 + 动画帧（尺寸/帧数规格见其 README）
2. AI 生成新皮肤帧（透明背景 PNG，帧数×尺寸严格一致）
3. 把帧发给懂的人拼成精灵图 → 放进 `assets/` → 改 `game.js` 的 SKINS 数组 → push
