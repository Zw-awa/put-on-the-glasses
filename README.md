<p align="center">
  <img src="./public/icon/128.png" width="96" height="96" alt="真话眼镜图标">
</p>

# 真话眼镜

`put-on-the-glasses` 是一个 Chrome / Edge 浏览器扩展，把诱导式网页文案翻译成准确、对称、可理解的人话。

> 戴上眼镜，看看按钮到底在说什么。

## 效果

![对称模式下的网页翻译效果](./docs/screenshots/translated-page.png)

<p align="center">
  <img src="./docs/screenshots/popup.png" width="344" alt="真话眼镜扩展弹窗">
</p>

<details>
  <summary>查看完整设置页</summary>
  <img src="./docs/screenshots/options.png" alt="真话眼镜设置页">
</details>

## 翻译模式

| 网页原文 | 人话 | 对称 | 发疯 |
| --- | --- | --- | --- |
| 残忍卸载 | 卸载 | 立即卸载 | 开心卸载 |
| 狠心离开 | 离开 | 开心离开 | 潇洒离开 |
| 立即支付 | 确认支付 | 残忍支付 | 家破人亡支付 |
| 大额补贴 | 补贴 | 小额补贴 | 泼天富贵补贴 |
| 开心领取 | 领取 | 谨慎领取 | 强颜欢笑领取 |

自定义规则优先于内置规则。所有匹配都是本地、字面量、单次替换；替换结果不会继续触发另一条规则。

## 功能

- 自动处理初始页面和 SPA 动态新增的文字。
- 全局开关、三种模式和当前站点开关。
- 自定义翻译规则，以及 JSON 导入和导出。
- 切换模式或停用时恢复原文。
- 跳过输入框、代码块、脚本、样式和可编辑区域。
- 不使用远程代码、遥测或页面内容上传。

## 本地安装

要求 Node.js 20.19 或更高版本。

```powershell
npm install
npm run build
```

Chrome：

1. 打开 `chrome://extensions`。
2. 启用“开发者模式”。
3. 选择“加载已解压的扩展程序”。
4. 选择 `.output/chrome-mv3`。

Edge：

```powershell
npm run build:edge
```

然后在 `edge://extensions` 中加载 `.output/edge-mv3`。

开发模式：

```powershell
npm run dev
```

## 验证

```powershell
npm run compile
npm test
npm run build
npm run build:edge
npm run test:e2e
```

或者运行完整检查：

```powershell
npm run check
```

`test:e2e` 默认使用本机 Edge。其他 Chromium 浏览器可以通过 `POTG_BROWSER_PATH` 指定。

## 权限

| 权限 | 用途 |
| --- | --- |
| `storage` | 保存模式、自定义规则和停用的网站 |
| HTTP / HTTPS 页面访问 | 在网页文本节点中执行翻译 |

网页原文只在当前标签页内存中处理，不写入扩展存储。详细说明见 [PRIVACY.md](./PRIVACY.md)。

## 已知边界

- 浏览器内部页面、扩展商店和其他受保护页面不允许内容脚本运行。
- 原文被拆在多个 DOM 文本节点中时不会跨节点匹配。
- 关闭的 Shadow DOM 无法访问。
- 扩展被卸载或热更新时，浏览器不保证内容脚本有机会恢复原文；刷新页面即可恢复。
- 本项目只处理浏览器网页，不能修改原生 App。

## 项目结构

```text
entrypoints/       WXT 的内容脚本、弹窗、设置页和后台入口
utils/             规则、匹配器、设置模型和 DOM 翻译控制器
tests/             纯函数与 DOM 行为测试
public/icon/       随扩展打包的图标
scripts/           可复现的资源与验证脚本
```

## 参考

- [WXT](https://github.com/wxt-dev/wxt)：扩展构建与跨浏览器工程结构。
- [Chrome Extensions Samples](https://github.com/GoogleChrome/chrome-extensions-samples)：Manifest V3 官方范式。
- [Consent-O-Matic](https://github.com/cavi-au/Consent-O-Matic)：规则与执行器分离、站点配置的设计参考。
- [Millennials to Snake People](https://github.com/ericwbailey/millennials-to-snake-people)：网页文字替换扩展的经典案例。

本仓库没有复制这些参考项目的业务源码或规则。

## 贡献与许可

规则提议和代码贡献见 [CONTRIBUTING.md](./CONTRIBUTING.md)。项目使用 [MIT License](./LICENSE)，第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
