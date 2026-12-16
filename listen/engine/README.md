# 听见之后 · 自动概念卡

[打开网页体验版](https://xxiaoqqq.github.io/waiting-mvp/listen/#concepts)　·　[粘贴新文稿](https://xxiaoqqq.github.io/waiting-mvp/listen/#transcript)

网页中的自动卡来自个人版的一次本机运行，保留短选段和节目方原音链接。粘贴新文稿时，浏览器只匹配已有词卡和文稿里的明确定义。这部分不会调用模型。

这个目录提供个人版的选词、释义、文稿核对和队列代码，并配有独立的本机运行入口。输入为带时间的文稿。音频采集、自动转写、个人收听记录和模型文件均未打包。

## 本机运行

测试环境为 Apple 芯片 Mac、Node.js 24、Python 3.12、mlx-lm 和本地 MLX 版 Qwen3-4B-Instruct-2507。请使用装好 mlx-lm 的 Python 和已有的模型目录。程序不会从网页请求推理。

```sh
export MODEL_DIR="/path/to/local-mlx-model"
export PYTHON="python3"
node cli.mjs < example.json
```

时间单位为秒。每段需要独立的开始时间和有效的结束时间。建议每段一到三句话。标记为 review 的段落会跳过。脚本输出词库之外、通过核对的卡片。没有合适术语时允许返回空数组。

## 怎样避免把解释当成原话

- `app/archive.js` 包含可复用的解释、别名和语境限制。
- `lib/concepts.py` 分两次读取同批文稿，先找专业术语，再筛选并解释。两轮使用同一个模型，不能视作独立事实核查。
- `lib/concepts.mjs` 在文稿核对词形和原音位置。推测的全称需同时满足两次拼写一致和首字母匹配。inferred 标记专指推测的全称。所有模型释义都可能出错。
- 浏览器里的词卡索引与 JD 依据分开。给新 JD 找线索仍只使用原来的 12 段材料。
