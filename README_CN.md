# Surge Tailscale Probe

[English](README.md) · [MIT License](LICENSE)

<img src="docs/peer-status.svg" width="340" alt="Tailscale 节点状态界面预览">

## 功能说明

面向 Surge 的 Tailscale 节点连接探测工具，无需 API Token、额外服务器或手动输入策略名称。

- 自动识别 Tailscale 策略，按策略显示可见节点。
- 显示节点名称、IP、连接方式、延迟及最近活动时间。
- 支持 IPv4 / IPv6 直连、DERP 中继（地区及旗帜）、Peer Relay、路径过期、离线和未确认状态。
- 打开面板查询当前状态，点击刷新尝试主动探测；失败时仅提示对应节点的异常。
- 纯本地状态查询，不保存历史、不显示统计、不进行后台定时探测。

## 模块地址

```
https://fastly.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

在 Surge 模块设置中导入并启用，随后进入策略组页面的信息面板。需要支持 MCP 和信息面板的 Surge 版本及相应功能权益。模块自动启用 MCP，无需手动修改配置。

> 说明：手动刷新通过 HTTP HEAD 尝试触发连接，支持 IPv4 / IPv6 节点，跨策略最多五个节点并发，在总时限内分批探测所有符合条件的在线节点。IPv4 请求失败时尝试可用的 IPv6 地址；已探测节点均有有效直连路径时提前结束轮询。超过时限或没有可用地址的在线节点会标注「本次未探测」。请求失败不代表无法直连；Peer Relay 暂不显示具体中继节点名称。已在 Surge iOS 验证基本功能，v0.3.1 提供模拟回归测试（`node --test tests/probe.test.js`），不等同于真实网络测试；其他平台及不同节点的探测可靠性仍需验证。请勿向不可信网络开放 MCP 管理接口。

## 许可

MIT。独立项目，与 Surge 或 Tailscale 官方无关联。
