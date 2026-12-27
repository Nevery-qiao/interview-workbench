# 开发与验证

用户直接打开根目录的 `index.html`。源码和打包产物一并维护，便于读者下载后直接使用。运行时不需要服务器、构建工具、外部资源或浏览器扩展。

## 修改入口

| 文件 | 职责 |
| --- | --- |
| `src/core.js` | 数据结构、项目分段、关键词建议、练习追问、回填解析和备份校验 |
| `src/app.js` | 页面、交互、本地持久化、备份和采纳候选 |
| `src/coach.js` | 生成用户可检查和编辑的 AI 任务，限定分享范围 |
| `src/template.html`、`src/style.css`、`src/art.svg` | 离线页面骨架、样式和原创插画 |
| `.agents/skills/*/SKILL.md` | 独立技能，标记 prompt 的部分也用于网页 |
| `scripts/build.py` | 用 Python 标准库生成单文件页面 |

项目以 ID 关联多场面试，每场的项目条目单独存放练习与进度。修改共享字段前应让用户看见影响范围。AI 回填先核对场次和项目组合编号，仅接受允许的字段。编号用于避免误贴，不能验证内容真假。所有材料均按普通文本显示。

## 本地检查

用 Python 3.10+ 与 Node.js 22 执行。修改源文件后同时提交生成页。

```sh
python3 scripts/build.py
python3 scripts/build.py --check
node --test tests/core.test.js
```

完整交互测试还需要 Python 的 Playwright 和桌面 Chrome。也可以通过 `--channel chromium` 使用已安装的 Playwright Chromium。测试在临时配置中打开本地文件，浏览器离线，资料均为虚构。

```sh
python3 tests/browser.py
python3 scripts/package.py
```

发布前从 ZIP 解压到新目录，用 `python3 tests/browser.py --page 解压目录/index.html` 再测一次。核对首页和练习页截图，确认未包含真实经历。使用版只包含网页、使用提示和许可证。完整源码通过仓库提供。

## 提交改进

请用虚构资料复现问题。检查用户能否从一个项目进入另一场面试、保留本人原句、发现待核对的数字，并在更换浏览器后通过备份恢复。新增资料字段时，同时检查默认分享范围、备份兼容和文本导出。别把本地备份、测试报告或真实简历放入提交。
