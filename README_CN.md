# Surge Tailscale Probe

[English](README.md) · [MIT 许可证](LICENSE)

面向 Surge 的 Tailscale 节点连接诊断工具。查看 P2P 直连、DERP 中继及延迟，并通过手动刷新尝试触发节点路径发现。无需 Tailscale API Token、额外服务器或手动输入策略名称。

与普通在线状态面板不同，本项目关注 Surge 本机与各个可见节点之间的实际连接路径，而非云端设备管理数据。

## 使用方式

- 普通刷新：读取当前连接状态，不主动探测。
- 手动刷新：尝试触发节点连接并重新查询路径，尚待实机验证。
- 路径过期或未知时，不将其判定为无法直连。

## 功能

- 自动发现 Tailscale 策略，按策略显示可见节点。
- 显示在线、离线、IPv4/IPv6 直连、DERP 区域、延迟、路径过期及最近活动。
- 显示本机信息与主 DERP 区域。
- 默认被动查询，手动刷新尝试触发连接路径发现。

## 安装

在 Surge 模块设置中导入以下远程模块并启用：

**GitHub Raw（开发测试推荐）：**

```
https://raw.githubusercontent.com/burgess/surge-tailscale-probe/main/TailscaleProbe.sgmodule
```

开发期间模块及脚本直接使用 GitHub Raw，减少 CDN 缓存影响。GitHub Raw 和 Surge 本地仍可能缓存，请更新远程资源。

**Fastly CDN（备用）：**

```
https://fastly.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

**备用安装地址（任选其一，无需重复安装）：**

```
https://cdn.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

在策略选择页查看信息面板。需要支持 MCP 和信息面板的较新 Surge 版本及相应功能权益。模块自动设置 `http-api-mcp = true`，不必手动修改主配置。不要将管理接口暴露给不可信网络；模块不会配置外部监听。

## 实现与主动探测

通过本地 HTTP API 发现策略，再调用本地 MCP 的 `get_proxy_runtime_status` 获取节点信息。根据连接类型判断直连或中继，而不是根据 DERP 字段是否存在判断。

手动刷新（Surge 报告触发类型为 `button` 时）会在有限时间窗口内对每个策略最多五个可见在线节点的 TCP 80 端口发起 HTTP HEAD 请求，不发送请求正文、不跟随重定向，然后重新读取路径状态。HTTP 失败不代表节点无法直连，读取的路径也可能来自此前的连接。这不是原生逐节点 Tailscale ping，不能断言某节点永久无法直连。

## 探测结果

每个节点独立显示探测结果：已观察到路径更新、已有有效路径但本次未确认更新、请求超时、请求失败、路径未确认或跳过。仅在没有有效路径时将 HTTP 请求失败标为节点错误。策略查询失败不会影响其他策略；探测后查询失败时明确标注上次状态。面板汇总探测数量及耗时，主图标始终固定。

## 验证状态

本地 MCP 查询、自动策略发现、模块安装和节点状态显示已在 Surge iOS 实机验证。手动触发识别及主动探测仍需实机验证。Peer Relay 的具体中继节点名称尚未实现；macOS 和其他客户端未验证。仅显示 Surge 可见的节点。

状态查询在本地执行；手动探测会向自己的可见节点发送流量。远程安装会从 GitHub 下载脚本。代码不包含遥测。由于模块启用了高权限管理接口，请审阅代码，不使用时可禁用模块。

## 许可

MIT。独立项目，与 Surge 或 Tailscale 官方无关联。
