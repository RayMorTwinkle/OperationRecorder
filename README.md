<div align="center">
  <img src="assets/logo.svg" alt="OperationRecorder 标志" width="88">

  # OperationRecorder

  **录好这一次，留给下一次。**

  那些明天还要再点一遍的网页操作，先做一次，让浏览器帮你记住。 👆 → 🎬 → ▶️

  [![Chrome Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](src/manifest.js)
  [![Vue 3](https://img.shields.io/badge/Vue-3-42B883?style=for-the-badge&logo=vuedotjs&logoColor=white)](package.json)
  [![MIT License](https://img.shields.io/badge/License-MIT-F5B942?style=for-the-badge)](LICENSE)
  [![在线体验](https://img.shields.io/badge/在线体验-GitHub%20Pages-7657E8?style=for-the-badge&logo=github&logoColor=white)](https://raymortwinkle.github.io/OperationRecorder/)
  [![中文宣传片](https://img.shields.io/badge/中文宣传片-点击观看-EC5D8A?style=for-the-badge)](https://raymortwinkle.github.io/OperationRecorder/media/promo.mp4)
  [![GitHub Stars](https://img.shields.io/github/stars/RayMorTwinkle/OperationRecorder?style=for-the-badge&logo=github&label=Star&color=F5B942)](https://github.com/RayMorTwinkle/OperationRecorder)

  [✨ 在线交互体验站](https://raymortwinkle.github.io/OperationRecorder/) · [🎬 观看中文宣传片](https://raymortwinkle.github.io/OperationRecorder/media/promo.mp4) · [🚀 3 分钟上手](#quick-start) · [📊 实测对比](#evaluation) · [🏗️ 核心架构](#architecture)
</div>

<div align="center">
  <a href="https://raymortwinkle.github.io/OperationRecorder/media/promo.mp4">
    <img src="docs/media/showcase-1.png" alt="宣传片封面：明天，还要再点一遍？点击观看中文宣传片" width="100%">
  </a>
  <p><strong>▶ 点击封面，观看中文宣传片</strong>　·　<a href="https://raymortwinkle.github.io/OperationRecorder/">✨ 打开在线交互体验站 ↗</a></p>
  <video controls width="100%" poster="docs/media/promo-cover.jpg" src="https://raymortwinkle.github.io/OperationRecorder/media/promo.mp4">
    你的阅读器不支持内嵌视频，请<a href="https://raymortwinkle.github.io/OperationRecorder/media/promo.mp4">点击这里观看</a>。
  </video>
  <p><sub>GitHub README 等阅读器可能不显示视频播放器，点击封面或链接即可观看。以下画面来自宣传演示，并非扩展界面截图。</sub></p>
</div>

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/media/showcase-2.png" alt="宣传画面：按下回放，跟着步骤走"><br><strong>▶ 按下回放，跟着步骤走</strong><br><sub>让重复动作有迹可循。</sub></td>
    <td width="50%" align="center"><img src="docs/media/showcase-3.png" alt="宣传画面：录好这一次，留给下一次"><br><strong>✦ 录一次，留给下一次</strong><br><sub>从最常重复的小事开始。</sub></td>
  </tr>
</table>

## 💡 为什么做它？

🔁 每次都打开同一张报表、选同一个条件、点同一个按钮？一次不麻烦，天天重复就很磨人。

🎬 OperationRecorder 是一款 Chrome 扩展：你在网页上操作一遍，它把点击和输入录成脚本，下次就可以从弹窗发起重放。把手从重复劳动里解放出来，去做更有意思的事。

## ✨ 核心亮点

- 🎥 **像平时一样操作**：打开录制，在网页上点击、输入，停止后保存为脚本。
- ▶️ **下一次，点播放**：在扩展弹窗选择脚本，让浏览器按步骤执行。
- 🛠️ **脚本由你整理**：改名、调整顺序或删除步骤，也能导出 JSON；设置页支持备份数据。
- 🎯 **认真寻找目标**：新录制的选择器优先尝试稳定标识，并验证唯一性和目标身份，减少点错控件的机会。
- 💾 **数据留在本地**：脚本、设置与执行记录使用当前浏览器配置的本地扩展存储。
- ⏰ **后台支持调度**：通过 Chrome alarms 检查计划任务；执行时浏览器需要保持运行。

<a id="architecture"></a>
## 🏗️ 工作原理

**录制 → 保存 → 回放**，从一次手动操作，变成下次可重用的脚本：

```mermaid
flowchart LR
    U["👆 操作网页"] --> R["🎥 内容脚本<br/>录制动作与定位目标"]
    P["🧩 扩展弹窗"] -->|"开始 / 停止录制"| R
    R -->|"返回录制结果"| P
    P -->|"保存脚本"| S["💾 本地扩展存储"]
    P -->|"发起播放"| B["⚙️ 后台执行器"]
    S -->|"读取脚本"| B
    T["⏰ Chrome alarms"] -->|"检查计划任务"| B
    B -->|"逐步执行"| C["▶️ 页面内容脚本"]
    C --> W["🌐 目标网页"]
```

<details>
<summary>🔎 代码入口与能力边界</summary>

- 录制与定位：[`recorder.js`](src/contentScript/recorder.js)、[`selector.js`](src/contentScript/selector.js)；弹窗与状态管理：[`popup/`](src/render/views/popup/)、[`store/`](src/render/store/)。
- 后台分发与执行：[`background/index.js`](src/background/index.js)、[`mcp-server.js`](src/background/mcp-server.js)、[`executor.js`](src/background/executor.js)；页面动作由 [`contentScript/index.js`](src/contentScript/index.js) 处理。
- 调度与存储：[`scheduler.js`](src/background/scheduler.js)、[`storage.js`](src/background/storage.js)。动作模型、页面执行器和调度器各有支持范围。
- 内部 MCP 分发器提供工具列表和 JSON-RPC 调用逻辑，但当前没有供外部进程连接的网络监听服务；设置中的端口字段不能当作外部接入地址。
- 只有结构特征可用时，同类兄弟元素重排仍可能影响定位；旧脚本里已有的错误或非法选择器需要重录相关步骤。

</details>

<a id="evaluation"></a>
## 📊 实测改善：Before vs After

能跑完不够，还要看**是不是点中了正确的控件**。下面是同一组回归用例在基线 `backup1126` 与本次重构后的对比：

| 回归项目 | Before | After | 看什么？ |
| --- | ---: | ---: | --- |
| 🎯 Chrome 合成 DOM 定位 | **3 / 15** | **15 / 15** | 选择器合法、唯一匹配，且指定控件收到点击 |
| 🔌 Node 后台消息契约 | **2 / 8** | **8 / 8** | 消息保活、执行参数、错误回传与未知消息 |
| 📦 历史脚本读回 | **2 / 4** | **4 / 4** | 恢复已知数组字段，同时保留正常数据与无法识别的形状 |
| ▶️ 加载扩展后录制与播放 | **失败** | **通过** | 保存、重放和重新导航后，目标再次收到点击 |

> 这些结果来自特定合成夹具与冒烟测试，**不是任意真实网站的回放成功率，也不是性能数据**。

<details>
<summary>📐 展开评测口径与复现证据</summary>

定位测试使用 15 个人工构造的页面场景，直接加载源码模块；不覆盖扩展安装、后台消息、跨文档导航或真实网站，也没有采集耗时。后台消息契约测试使用 IO 替身，不包含外部 MCP 客户端连接。端到端冒烟测试加载生产构建，在本地合成页面和实际弹窗页面中操作，但未打开浏览器工具栏原生浮窗。历史脚本兼容仅恢复已知数组字段中的连续数字键对象；非连续数字键对象保持原样。

查看[完整评测报告、原始记录与复跑命令](docs/evals/refactor-1126-report.md)，以及[后台调度桥报告](docs/evals/bridge-report.md)。

</details>

<a id="quick-start"></a>
## 🚀 3 分钟本地跑起来

准备 **Node.js 22.12+**、**pnpm 10** 和 Chrome，在终端运行：

```sh
git clone https://github.com/RayMorTwinkle/OperationRecorder.git
cd OperationRecorder
pnpm install --frozen-lockfile
pnpm build
```

1. 打开 Chrome 的 `chrome://extensions/`，开启「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择仓库生成的 `build/` 目录。
3. 打开并刷新一个普通网页，在扩展弹窗中开始录制；点击按钮、输入测试文本，然后停止录制并保存。
4. 将页面恢复到录制前的状态，在脚本列表中点 **▶**，看看它重放你的操作。

> 想先看看？打开[在线交互体验站](https://raymortwinkle.github.io/OperationRecorder/)，或在浏览器打开本地的 [`docs/index.html`](docs/index.html)。展示站用于体验定位示例；在自己的网页录制仍需加载扩展。

<details>
<summary>🧭 使用前的小提示</summary>

- 录制的输入值会进入脚本，分享导出的内容前请检查。
- 浏览器内部设置页不支持注入；本地文件需要在扩展详情中允许访问文件网址。
- 开发模式运行 `pnpm dev`；静态检查运行 `pnpm lint:check`；打包运行 `pnpm zip`。`pnpm format` 会改写文件。

</details>

## 📚 延伸阅读 & 许可

- ✨ [在线交互体验站](https://raymortwinkle.github.io/OperationRecorder/) · 🎬 [中文宣传片](https://raymortwinkle.github.io/OperationRecorder/media/promo.mp4)
- 📊 [重构评测报告](docs/evals/refactor-1126-report.md) · 🔌 [后台调度桥报告](docs/evals/bridge-report.md) · 🌐 [English · 旧版指南](README_en.md)
- 👋 [Ray 的个人主页](https://raymor.top) · 📄 [MIT 开源许可](LICENSE)

项目使用 Vue 3、Pinia 与 Naive UI，扩展脚手架源自 [BluerAngala 的 template-chrome-crx-vue-js](https://gitcode.com/BluerAngala/template-chrome-crx-vue-js)。

<div align="center">
  <p>如果它帮你省下了重复点击，欢迎点个 ⭐ Star，让更多人发现它。</p>
  <strong>把时间留给更有意思的事。</strong>
</div>
