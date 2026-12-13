# 假装很忙 · Lazy for Work

一款第一人称办公室摸鱼反应小游戏。老板靠近时切到工作画面，收好桌上的零食，争取准时下班！

**在线试玩：[lazyforwork.aicreatehome.com](https://lazyforwork.aicreatehome.com/)**  
备用地址：[lazyforwork.pages.dev](https://lazyforwork.pages.dev/)

![游戏画面](docs/gameplay.png)

## 玩法

- 轻松实习无需管理吃喝状态，常态打工只有饥饿值，魔鬼周五两项都有。每个启用的状态从 10 格开始。每 5 秒消耗一滴水，每 10 秒消耗一个鸡腿。短按饮料或零食可恢复对应的 1 格，任意一栏耗尽立即判负。

- 选择轻松实习、常态打工或魔鬼周五，点击「打卡开工」开始一局 5 分钟的游戏。
- 摸鱼游戏每秒获得 1 分；巡查时切到工作画面并收起桌面物品，成功伪装可获得奖励。被抓 3 次结束。
- 短按饮料喝一口，奶茶、可乐和咖啡每次点击各得 0.05 分，可连续点击不同饮料。点牛肉面、辣条、薯片各得 5 基础分；敲击木鱼基础奖励为 10 分。
- 零食、道具、巡查和突发事件奖励乘以当前难度倍率；戴大眼墨镜时，所有获得的积分再翻倍。
- 零食和饮料短按可吃喝并得分，长按半秒可单独收进抽屉。轻松实习和常态打工也可一键全收，魔鬼周五只能逐件收。老板检查时，看见任何零食、饮料或手机就记一次违规，戴墨镜也一样。

| 操作 | 快捷键 |
| --- | --- |
| 工作 / 摸鱼切屏 | Space 或 Tab |
| 一键全收 / 摆回（魔鬼周五仅摆回） | 1 |
| 戴上 / 摘下大眼墨镜 | 2 |
| 暂停 / 继续 | Esc |

顶部显示老板信任度，开局为 100%。轻松实习每秒下降 0.5 个百分点，常态打工和魔鬼周五每秒下降 1 个百分点。在工作报表上，按 T 增加 0.1 个百分点，按 Enter 增加 0.5 个百分点。所有难度下，老板检查时信任度低于 50% 就当场违规；正好 50% 符合信任度要求。每趟巡查最多记一次。

## 本地运行

需要 Node.js 22 或更新版本。克隆仓库后：

```sh
git clone https://github.com/meggie321/lazyforwork.git
cd lazyforwork
npm install
npm run dev
```

打开终端中显示的本地地址（默认 http://localhost:5180）。此游戏无需 API Key、数据库或后端服务。

```sh
npm test       # 检查开始页、难度、快捷键、全部道具奖励、双倍积分和抽屉收纳
npm run build # 类型检查与生产构建
npm run preview
```

也可以使用 pnpm：`pnpm install --frozen-lockfile && pnpm dev`。

## 部署自己的版本

`npm run build` 生成 `dist/`，可以直接部署到静态托管平台。Cloudflare Pages 支持直接上传该目录：

```sh
npx wrangler login
npx wrangler pages deploy dist --project-name=你的项目名称
```

需要自定义域名时，在自己的 Cloudflare Pages 项目添加域名，并按控制台提示配置 DNS。部署凭据只存放在本地或平台密钥设置中，不提交到仓库。

## 项目结构

- `src/BusyGame.tsx`：游戏状态、老板巡查、计分和界面。
- `src/busy.css`：场景、桌面道具、开始页和响应式布局。
- `public/`：由项目发起者提供的参考图素材；当前场景与道具通过 CSS 从参考图中取用。
- `scripts/check-game-entry.mjs`：游戏交互回归检查。

技术栈：React、TypeScript、Vite、Tailwind CSS、Lucide。

## 使用许可

原创程序代码采用 MIT 许可。参考截图素材及其中的第三方图像、商标不属于代码许可的授权范围，相关权利归各自权利人。


## 管理员观战

玩家打开首页开始对局，管理员在 `/admin/` 输入访问码。管理员可以跟随一局，查看游戏状态、点击位置和最近 40 条游戏操作。玩家可以在开场页注册或登录，登录后的对局会显示用户名。访客使用随机编号。状态和操作约每两秒同步，超过 12 秒没有更新就标为离线。过期对局不再显示。

托管时用 Cloudflare Pages 的 Worker 模式。建立 D1 数据库，先执行 `live/schema.sql`，再一次性执行 `live/player-accounts.sql`，在部署配置绑定为 `LIVE_DB`。在项目的加密变量中设置 `SPECTATOR_PASSWORD` 作为管理员访问码，并以独立生成的随机值设置 `SPECTATOR_KEY` 来签名管理员登录会话。另设独立的、持久保存的随机变量 `PLAYER_PASSWORD_KEY`，用于保护玩家密码。部署 Vite 生成的 `dist`，其中包含观战面板和受访问码保护的 API。
