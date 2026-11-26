# 后台收到播放请求后，弹窗能拿到什么？

弹窗用 `chrome.runtime.sendMessage({type: 'EXECUTE_SCRIPT', scriptId, tabId})` 播放脚本。基线有三处契约未对齐。监听器启动异步处理后返回了 `false`；工具处理器读取的是 `script_id` 和 `tab_id`；异常经 JSON-RPC 转换后，外层仍可能回复 `success: true`。只检查工具函数本身，会漏掉发生在消息入口和出口的错误。

重构从已注册工具名和本地数据管理消息生成监听范围。属于该范围的消息同步返回 `true`，将回复留给异步处理器。执行请求在分发前统一字段，校验脚本 ID 与可选标签页 ID。失败响应保留工具结果，供界面同时读取外层失败状态和具体原因。其他消息仍可交给原有处理器。

| 相同用例组 | backup1126 | refactor/1126 |
| --- | ---: | ---: |
| 后台消息契约 | 2 / 8 | 8 / 8 |

测试实际加载后台入口、消息类型和内部 MCP 模块。用 Node 模块钩子替换日志、存储、执行器和调度器，用监听器替身记录同步返回值、回调次数及收到的参数。替身会保留已发起的回调，以便区分通道生命周期和结果内容。该组用例没有安装扩展或连接外部 MCP 客户端。稳定对照包括原有 snake_case 请求和未知消息。逐项输入在脚本中，逐项实收参数、回执和断言结果在原始记录中。[脚本](artifacts/bridge.mjs) · [基线](artifacts/bridge-before.json) · [复测](artifacts/bridge-after.json)

复跑使用 Node.js 24.15.0，从仓库根目录执行。基线有回归项失败，第一条 node 命令会返回 1。

```sh
base=$(mktemp -d)
git archive backup1126 | tar -x -C "$base"
node docs/evals/artifacts/bridge.mjs "$base"
node docs/evals/artifacts/bridge.mjs .
```

外部传输、录制工具的完整行为、调度参数和所有工具的 schema 验证均在本组测试范围之外。
