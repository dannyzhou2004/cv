# Zhou Yueyang · 个人简历网站

> 线上地址：<https://dannyzhou2004.github.io/cv/> ｜ 仓库：<https://github.com/dannyzhou2004/cv>
> 中文页 <https://dannyzhou2004.github.io/cv/zh/> · 英文页 <https://dannyzhou2004.github.io/cv/en/>

中英双语静态简历站。Astro 5 + TypeScript，无 UI 框架、无运行时依赖；构建产物是纯静态 HTML/CSS/JS，可直接托管在 GitHub Pages。

## 技术要点

- `/en/`、`/zh/` 两个静态页面，共用同一套布局与组件；内容全部来自 `src/data/*.ts`。
- 右上角 `EN / 中文` 是真实链接（禁用 JS 也能切换），选择结果记在 `localStorage['cv-lang']`，根路径 `/` 会按上次选择跳转。
- 所有内部链接与静态资源都走 `src/lib/paths.ts` 的 `withBase()`，因此部署到 `/<仓库名>/` 这种子路径也不会 404。
- 客户端 JS 只有一个模块（`src/scripts/main.ts`）：滚动出现动画、导航高亮、移动端菜单、背景音乐（点击播放 + 提示退场）、复制邮箱、打印。
- 打印样式（`@media print`）已内置：隐藏导航/音乐/按钮，A4 友好，可直接「打印 / 存为 PDF」。

## 目录结构

```
src/
  data/          # 唯一的内容来源（en / zh 两份结构必须一致）
  layouts/       # BaseLayout.astro（head、header、页脚、脚本）
  components/    # Header / Hero / Profile / Timeline / Projects / Awards / TagGroups / Languages / Contact
  pages/         # index.astro（语言跳转）、en/index.astro、zh/index.astro、404.astro
  styles/        # global.css（设计变量、组件样式、打印样式）
  scripts/       # main.ts（唯一客户端脚本）
  lib/           # paths.ts（BASE_URL 处理）、rich.ts（**加粗** → <strong>）、chrome.ts（无障碍文案）
public/          # favicon.svg、robots.txt、.nojekyll、audio/bgm.mp3
```

## 本地开发

需要 Node.js ≥ 20。

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # 输出到 dist/
npm run preview    # 预览构建结果 http://localhost:4321
```

## 修改内容

只改 `src/data/`，不要改组件：

- `src/data/resume.en.ts`、`src/data/resume.zh.ts` —— 英文 / 中文文案，两份字段完全对应。
- `src/data/types.ts` —— 字段定义（改结构时两份数据要一起改）。
- 句子里的 `**文字**` 会渲染为加粗（不需要 Markdown）。
- 区块标题取 `ui.sections.*`，导航取 `ui.nav.*`；`person.nameZh` 是中文名（当前为「周悦杨」），英文页会把它显示在拼音名下方。

## 背景音乐（点击播放 + 提示退场）

音频文件：`public/audio/bgm.mp3`（192 kb/s CBR，6.65 MB，290 s；已裁掉原曲开头 9 s；由原始视频音轨重新编码、两遍线性响度归一）。

- **不自动播放**：别人点什么都没发生，直到点击页头的均衡器按钮。按钮下方有手绘箭头 + 「thunder music......if you want」气泡；开始滚动后停留 0.6 s，再用 0.9 s 淡出退场（点击按钮也会让它退场）。
- 点击后：音量从 **0** 用 **4 s** 平方曲线升到 **0.294**；再点暂停（0.9 s 淡出），再点从 0 重新淡入。
- **跟着音乐自动滚动**：整页滚动时长 = 音频时长（290 s），速度按 `(scrollHeight − innerHeight) / duration` 计算（桌面约 25.8 px/s、手机约 30 px/s，两端都正好一轨滚完一页，窗口变化自动重算）。滚轮/触摸/点击/按键/拖滚动条立即停；静置 **5 分钟**无操作且音乐仍在播，则从当前位置继续。右下角浮动胶囊按钮显示「停止滚动 / 自动滚动」，音乐暂停时隐藏。
- **循环**：末尾 3 s 淡出，播完后从 0 秒重新开始并再次 4 s 淡入，接缝不突兀。
- 换歌：直接覆盖 `public/audio/bgm.mp3`（文件名不变），不需要改代码。生成参数见 [docs/audio.md](docs/audio.md)。
- 代价：整站产物约 7.21 MB，但音频改成 `preload="metadata"`，不点击不会下载整首 6.65 MB。

> 版权提醒：该音轨来自 B 站二传视频（原曲《拉夫劳伦进行曲》）。在公开站点上托管 MP3 的版权风险高于嵌入官方播放器；若用于正式求职/商业场景，建议换成授权的 production music（同名覆盖即可）。

## 发布到 GitHub Pages

1. 新建仓库并推送代码到 `main` 分支。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。
3. Actions 里的 `Deploy to GitHub Pages` 跑完后即为线上地址：

| 仓库命名 | 访问地址 | 自动推导的 `BASE_PATH` |
| --- | --- | --- |
| `cv`、`resume` 等普通名字 | `https://<用户名>.github.io/<仓库名>/` | `/<仓库名>/` |
| `<用户名>.github.io` | `https://<用户名>.github.io/` | `/` |

`BASE_PATH` 由 `.github/workflows/deploy.yml` 根据仓库名自动推导，无需手改。想在本地验证子路径构建，可 `BASE_PATH=/cv/ npm run build`。

## 自定义域名

- **Settings → Pages → Custom domain** 填写域名，并在 DNS 里加 `CNAME` 记录。
- 自定义域名站点位于根路径，需要把 `BASE_PATH` 固定为 `/`（改 workflow 里的 `base_path="/"`），否则资源会带上多余的子路径前缀。
- 建议同时在 `public/` 放一个 `CNAME` 文件（内容为域名），避免每次部署被重置。

## 发布到腾讯云 CloudBase（GitHub 联动）

在 CloudBase 控制台选「导入 Git 仓库」并授权 GitHub 后，按下表填（与截图一致）：

| 字段 | 值 |
| --- | --- |
| 项目名称 | `cv` |
| 生产分支 | `main` |
| 框架预设 | `Astro` |
| 根目录 | `./` |
| 输出目录 | `dist` |
| 构建命令 | `npm run build` |
| 安装命令 | `npm install`（有 lockfile 时 `npm ci` 更稳） |
| 加速区域 | 无备案选「全球可用区（不含中国大陆）」，有域名备案再选含大陆 |

- **不要**设 `BASE_PATH`：腾讯云站点在根路径 `/`，默认就是对的；设成 `/cv` 会 404。
- 可选环境变量 `SITE_URL=https://<腾讯云默认域名>`，让 canonical / JSON-LD 指向腾讯云；不设则仍指向 GitHub Pages。
- 若构建日志提示 Node 版本过低，加 `NODE_VERSION=20`（或按 CloudBase 文档换构建镜像）。
- 首次部署后访问 `<默认域名>/zh/`、`/en/`；之后每次 push 到 `main` 会自动重新部署。
- 绑定自己的域名：在域名管理里加域名 + 免费 HTTPS 证书；大陆加速的自定义域名需要 ICP 备案，默认 `*.tcloudbaseapp.com` 域名可直接使用。
- 音频、字体都用站内相对路径，根路径部署无需改代码；GitHub Pages 与腾讯云可以同时保留，互不影响。

## 隐私提醒

这个站点会**公开**在互联网上：邮箱、学校、成绩、实习经历等内容都能被搜索引擎抓取并缓存。手机号已从数据里移除（`person.phones: []`），如需再加回请自行权衡；其他不想公开的信息请在 `src/data/resume.*.ts` 中删掉后再发布。仓库本身公开时，提交历史里也能看到这些内容。
