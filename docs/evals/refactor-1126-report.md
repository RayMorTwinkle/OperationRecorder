# 录制之后，点击能回到同一个控件吗？

旧版在混排的兄弟元素中生成过一条语法正确、匹配数恰好为一，却点错控件的选择器。对同一组人工构造的 15 个页面场景运行录制和点击，`backup1126` 通过 3 项，本次修改通过 15 项。样本刻意集中在定位边界，不能据此估算任意网站的回放成功率。[基线原始结果](artifacts/selector-before.json) · [复测原始结果](artifacts/selector-after.json)

## 一次唯一匹配的错点

在 `<i></i><span></span><span></span>` 中录制对末尾 `span` 的点击。它在同类兄弟中排第二，在全部兄弟中排第三。旧算法把同类序号写进 `:nth-child(2)`。浏览器接受了这个选择器，收到点击的却是前一个 `span`。如果断言只检查“查询成功”，测试会误报通过。

本次改为按同类型和命名空间计算序号，配套生成 `:nth-of-type()`。生成器首先尝试 `data-testid` 等显式标识，用浏览器的 `CSS.escape` 转义值，逐项验证唯一性与节点身份。目标本身缺少标识时，向上寻找唯一锚点；整条祖先链都缺少锚点时，给出从文档根开始的结构路径。只有结构特征可用的页面，重排同类兄弟仍可能让位置选择器失效。

## 方法与证据

在独立的临时浏览器配置中打开本地夹具，用仓库里的 `Recorder.start()` 注册点击监听，点击目标，读取录制步骤并停止录制。对需要重建或插入节点的用例执行约定的 DOM 修改，再用内容脚本采用的原生查询和点击操作重放。通过条件同时要求生成了点击步骤、CSS 有效、恰好匹配一个节点，且收到事件的是夹具指定的目标。重建节点后，夹具会把预期目标切换到替换节点。[全部夹具](artifacts/selector-fixtures.html)

| 场景 | 基线现象 | 重构后 |
| --- | --- | --- |
| 文本按钮、文本链接、同名按钮 | 生成原生查询不支持的 `:contains()` | 结构路径选中目标 |
| 混排兄弟、同名输入框前插元素 | 查询唯一但点错 | 同类型序号或稳定测试属性定位 |
| 重复父 ID、深层重复子树、新增相邻区域 | 匹配多个元素 | 验证祖先锚点并补全路径 |
| 按钮重建后 ID 变化、祖先 ID 带空格 | 找不到元素 | 测试属性优先，属性值统一转义 |
| 数字开头类名、多行辅助说明 | 点击未生成录制步骤 | 生成可解析选择器 |
| 唯一 ID、变化的样式类、含引号说明 | 命中 | 命中 |

两次运行使用同一个 Chrome for Testing 155.0.8059.79 和同一脚本、夹具。JSON 记录浏览器版本、脚本及源码哈希、每个选择器、匹配数量或错误。浏览器直接加载源码模块，测试覆盖正常录制入口到 DOM 点击，不覆盖扩展安装、后台消息、SPA 跨文档导航或真实网站。此处没有耗时采样。MCP 调度桥的评测条件及原始记录见[调度桥报告](bridge-report.md)。

## 从仓库根目录复跑

准备 Python 3 和一个支持 `--headless --dump-dom` 的 Chromium 可执行文件。将 `BROWSER` 设为该文件的完整路径。以下命令只导出基线文件并读取当前工作树。

```sh
baseline_dir=$(mktemp -d)
git archive backup1126 src/contentScript/selector.js src/contentScript/recorder.js src/render/types/actions.js | tar -x -C "$baseline_dir"
python3 docs/evals/artifacts/run-selectors.py "$baseline_dir" --browser "$BROWSER"
python3 docs/evals/artifacts/run-selectors.py . --browser "$BROWSER"
```

本次基线提交为 `e9093e62351fbed9451d3df411b531fad0d3ee2d`。脚本输出 JSON，有失败用例时退出码为 1，全部通过时为 0。保留有失败的基线输出是为了给修复提供对照。[运行脚本](artifacts/run-selectors.py)

## 面试讨论

- **产品经理**　用户可能看见“回放完成”，却发现另一个选项被点了。可用混排兄弟样例演示为什么验收指标需要关注操作对象，以及页面作者设置稳定标识的价值。
- **AI Agent 开发**　上层调用者会按步骤发起执行，底层给出语法错误、找不到目标、错点时，需要采取不同动作。先保留选择器和步骤上下文，才能决定要纠正脚本、等待页面，还是让人确认。此次修改改善新录制的定位依据，旧脚本中已有的非法选择器需要重录相关步骤。
- **后训练与评测**　每个合成用例都有独立的目标节点作为判定依据。录制前后改变一个变量，例如重新挂载按钮并更换 ID。保留稳定 ID 等前后都应通过的对照。这个小集合适合作为回归门槛；要估计分布外泛化，还需增加独立网站和未参与开发的留出页面。

## 加载真实扩展后，脚本能否从头执行？

另做一次独立的端到端检查。Chrome for Testing 以临时配置加载两侧的生产构建。Puppeteer 在后台标签页中操作实际弹窗页面的 Vue 按钮，使本地合成页面保持为活动标签页。依次点击“录制”、页面的“保存”、“停止”和脚本的播放按钮。页面用会话存储记录访问次数和点击次数，每次导航都给按钮换一个 ID。验收同时要求正常保存步骤数组、发生重新导航、保存按钮再次收到点击、弹窗报告成功。这项检查没有打开浏览器工具栏原生浮窗。[运行脚本](artifacts/mv3-smoke.mjs)

| 证据 | backup1126 | refactor/1126 |
| --- | --- | --- |
| Chrome Storage 内的动作容器 | 带 `0`、`1` 键的对象 | 原生数组 |
| 回放重新导航 | 否 | 是 |
| 页面最终点击计数（含录制时的点击） | 1 | 2 |
| 弹窗报告执行成功 | 否 | 是 |

数据来自同一浏览器与同一脚本；每次运行都创建隔离的配置目录与本地 HTTP 夹具。[基线浏览器记录](artifacts/mv3-before.json) · [复测浏览器记录](artifacts/mv3-after.json)

修复消息生命周期之后，仍需处理存储边界。旧 UI 把响应式脚本交给 Chrome Storage，读回的动作可能是数字键对象；执行循环读取 `.length` 时会跳过全部步骤。现在弹窗先在内存中按事件顺序构造完整动作列表，再一次性保存普通 JSON 数据。历史脚本在读取时仅恢复已知数组字段（动作、子动作、变量、按键修饰符）里的连续数字键对象。正常数组继续可用，变量值里的业务对象也能保留。异常的非连续数字键对象按原值返回，修复损坏输入超出本次兼容范围。[存储夹具](artifacts/stored-scripts.mjs) · [基线](artifacts/stored-before.json) · [复测](artifacts/stored-after.json)

端到端复跑需要 Node 22.12 或更高版本、Puppeteer Core 25.14.0 和支持扩展的完整 Chrome for Testing 155.0.8059.79。两份源码用相同锁文件依赖运行 `pnpm exec vite build`。将 `BROWSER` 指向完整浏览器，`PUPPETEER_MODULE` 指向 Puppeteer Core 的模块入口；如果当前项目可解析 `puppeteer-core`，可省略后者。用同一份脚本分别传入两侧的 build 目录和源码目录。

```sh
node docs/evals/artifacts/mv3-smoke.mjs /path/to/baseline/build
node docs/evals/artifacts/mv3-smoke.mjs ./build
node docs/evals/artifacts/stored-scripts.mjs /path/to/baseline
node docs/evals/artifacts/stored-scripts.mjs .
```

## 构建与静态检查

两份源码使用同一 pnpm 锁文件安装依赖并通过 Vite 生产构建。两侧均出现 UnoCSS 多入口样式导入提示。本次把构建与格式化分开，运行 `pnpm build` 可直接生成扩展。ESLint 在两侧均报告 0 个错误、30 条警告。历史 npm 锁文件描述的是旧脚手架，复跑请使用仓库指定的 pnpm 版本。Node 消息契约脚本使用模块钩子，建议采用报告记录的 Node 24.15.0。[构建基线](artifacts/build-before.txt) · [构建复测](artifacts/build-after.txt) · [静态检查基线](artifacts/lint-before.txt) · [静态检查复测](artifacts/lint-after.txt)

## SKIPPED_BLACKBOX

| 保留路径 | 本次边界 |
| --- | --- |
| `src/render/components/login/**`、`md/快速接入登录功能模块.md`、`src/render/views/sidepanel/**` | 私有登录集成与关联说明 |
| `scripts/build-crx.js`、`md/crx打包说明.md` | 原有签名与打包流程 |
| `src/contentScript/index.js`、`src/background/executor.js` | 带页面求值、提取及兼容逻辑的现有执行入口；通过原有调用契约验证 |
| `src/background/mcp-server.js` | 保留工具注册、协议签名及截图等工具实现；此次改动位于外层 runtime 消息入口 |
| `src/background/logger.js`、`src/contentScript/logger.js`、`src/utils/logger.js`、`src/render/utils/idb.js` | 日志与历史记录实现 |
| `.trae/documents/**`、`.cursor/rules/**` | 原有开发记录和配置 |

评测只生成合成操作数据。基线代码取自 `git archive backup1126`；实际浏览器测试使用新的临时配置。ServerX 无变更，线上接口及部署未参与测试。
