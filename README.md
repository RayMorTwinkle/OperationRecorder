<div align="center">
<img src="assets/logo.svg" alt="" width="80">

# OperationRecorder · 浏览器操作录制器

把网页上的一串点击和输入存成脚本，下次在扩展弹窗里按播放。

[展示站（发布后）](https://raymortwinkle.github.io/OperationRecorder/) · [离线演示文件](docs/index.html) · [中文发布短片](docs/media/promo.mp4) · [回归评测](docs/evals/refactor-1126-report.md) · [English · 旧版指南](README_en.md)
</div>

## 先试一次

下载仓库后，用浏览器打开 `docs/index.html` 即可体验离线演示。要在自己的页面录制，请加载 Chrome 扩展。

```sh
git clone https://github.com/RayMorTwinkle/OperationRecorder.git
cd OperationRecorder
pnpm install --frozen-lockfile
pnpm build
```

在 `chrome://extensions/` 打开开发者模式，选择「加载已解压的扩展程序」，指向生成的 `build/` 目录。建议使用 Node.js 22.12+ 与 pnpm 10。打开一个普通网页并刷新，在弹窗中开始录制，点击页面按钮、填写测试文本，再点停止。保存的脚本会出现在列表里。将页面恢复到录制前的状态，点 ▶ 重放。

脚本可以改名、调整步骤、删除步骤和导出 JSON。设置页可备份数据。定时调度依赖 Chrome 的 alarms，浏览器需要运行。录制的输入值会进入脚本，分享前请检查导出的内容。浏览器内部设置页不支持注入；本地文件需要在扩展详情中允许访问文件网址。

## 为什么要验证点中了谁

同一行里依次放一个图标、两个标签。录制时点第二个标签，旧版在同类标签里数到二，把结果写作 `:nth-child(2)`。重放时浏览器按所有孩子计数，点中第一个标签。查询成功、命中唯一、没有异常，用户的操作却执行错了。

此次重构让定位器逐项验证候选属性的唯一性和目标身份。控件有稳定标识时优先使用它；缺少标识时，从可识别的祖先或文档根构造路径，按同类型兄弟输出 `:nth-of-type()`。同类兄弟重排仍可能影响结构路径，已有脚本里保存的错误选择器需要重录相关步骤。

| 离线回归 | 基线 | 本次 | 验收条件 |
| --- | ---: | ---: | --- |
| Chrome 合成 DOM 定位 | 3 / 15 | 15 / 15 | 录制得到合法 CSS，唯一匹配且指定控件收到点击 |
| Node 后台调度契约 | 2 / 8 | 8 / 8 | 分项核对消息保活、执行参数、错误回传和未知消息 |
| 历史脚本读回 | 2 / 4 | 4 / 4 | 恢复已知字段中的数组，保留正常数据及无法识别的形状 |
| 加载扩展后的录制与播放 | 失败 | 通过 | 在弹窗录制、保存、执行；页面重新导航更换按钮 ID 后，按钮收到第二次点击 |

端到端测试发现，旧版弹窗可能把 Vue 响应式动作数组保存成数字键对象。新录制现在一次写入完整脚本；读取历史数据时，已知数组字段中的连续数字键可以还原。定位夹具、带 IO 替身的后台测试和实际加载扩展的冒烟测试分别记录，样本不能用来估算真实网站成功率或延迟。[定位证据与复跑命令](docs/evals/refactor-1126-report.md) · [调度证据与复跑命令](docs/evals/bridge-report.md)

## 从录制到重放

| 环节 | 代码入口 | 职责 |
| --- | --- | --- |
| 记录 | `src/contentScript/recorder.js` 与 `selector.js` | 捕获页面事件，将目标和参数写成动作 |
| 管理 | `src/render/views/popup/` 与 `src/render/store/` | 控制录制、保存脚本、发起播放 |
| 调用 | `src/background/index.js` 与 `mcp-server.js` | 分派扩展内部消息，将弹窗的脚本与标签页参数交给工具，返回执行结果 |
| 回放 | `src/background/executor.js` 与 `src/contentScript/index.js` | 后台推进步骤，页面端定位元素并执行动作 |
| 调度 | `src/background/scheduler.js` | 使用 Chrome alarms 检查计划 |
| 保存 | `src/background/storage.js` | 用当前浏览器配置的本地扩展存储保存脚本、设置和执行记录 |

内部 MCP 分发器提供工具列表和 JSON-RPC 调用逻辑。当前版本尚未提供外部进程可连接的网络监听服务。设置中的端口字段不能作为外部客户端接入地址。动作模型、页面执行器和调度器各有支持范围，完整实现见源码。

## 开发与许可

- `pnpm dev` 启动 Vite 开发模式。
- `pnpm build` 生成可加载扩展。格式化单独运行 `pnpm format`，此命令会改写文件。
- `pnpm lint:check` 只检查静态规则。
- `pnpm zip` 打包扩展。原有 CRX 签名入口与登录组件保留。

项目使用 MIT 许可。扩展脚手架源自 BluerAngala 的 template-chrome-crx-vue-js，界面使用 Vue 3、Pinia 与 Naive UI。[LICENSE](LICENSE) · [原始脚手架](https://gitcode.com/BluerAngala/template-chrome-crx-vue-js)
