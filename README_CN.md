# Tailscale Panel

[English](README.md) · [MIT 许可证](LICENSE)

面向 Surge 的 Tailscale 本地节点状态面板，提供实验性手动连接探测，无需 Tailscale API Token、额外服务器或手动输入策略名称。

## 功能

- 自动发现 Tailscale 策略，按策略显示可见节点。
- 显示在线、离线、IPv4/IPv6 直连、DERP 区域、延迟、路径过期及最近活动。
- 显示本机信息与已连接的 DERP 区域。
- 默认被动查询，手动刷新尝试触发连接路径发现。

## 安装

在 Surge 模块设置中导入以下远程模块并启用：

```
https://fastly.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
https://cdn.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

在策略选择页查看信息面板。需要支持 MCP 和信息面板的较新 Surge 版本及相应功能权益。模块自动设置 `http-api-mcp = true`，不必手动修改主配置。不要将管理接口暴露给不可信网络；模块不会配置外部监听。

## 实现与主动探测

通过本地 HTTP API 发现策略，再调用本地 MCP 的 `get_proxy_runtime_status` 获取节点信息。根据连接类型判断直连或中继，而不是根据 DERP 字段是否存在判断。

手动刷新（Surge 报告触发类型为 `button` 时）会在有限时间窗口内对每个策略最多五个可见在线节点的 TCP 80 端口发起 HTTP HEAD 请求，不发送请求正文、不跟随重定向，然后重新读取路径状态。HTTP 失败不代表节点无法直连，读取的路径也可能来自此前的连接。这不是原生逐节点 Tailscale ping，不能断言某节点永久无法直连。

## 验证状态

早期单策略 MCP 查询及直连/DERP 格式化已在 Surge iOS 实机验证。本仓库版本的自动发现、模块安装、手动触发识别及主动探测尚未实机验证。Peer Relay 的具体中继节点名称尚未实现；macOS 和其他客户端未验证。仅显示 Surge 可见的节点。

状态查询在本地执行；手动探测会向自己的可见节点发送流量。远程安装会从 GitHub 下载脚本。代码不包含遥测。由于模块启用了高权限管理接口，请审阅代码，不使用时可禁用模块。

## 许可

MIT。独立项目，与 Surge 或 Tailscale 官方无关联。
