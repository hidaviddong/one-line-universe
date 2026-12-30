# 一行宇宙 · One Line Universe

[打开观测站](https://universe.daviddong.me/) · [备用地址](https://one-line-universe.hidaviddong.workers.dev/) · [读取当前步数](https://universe.daviddong.me/api/status) · [下载存档](https://universe.daviddong.me/api/checkpoint)

在一个没有边界的球面上，给一种场加一点初始扰动，然后只观察。实验的问题是：固定的局域规律能产生哪些长寿结构？这里没有预设生物、计算机、编程语言、奖励或进度表。波纹和色斑本身不能作为生命或智能的证据。没有证据表明这个有限模型会自发产生人类或 AI。

## 一行里的世界

```python
from math import*;U=lambda p,q,g:(lambda z:[2*x-p[i]+.0016*((.8+.2*cos(x))*sum(w*(z[j]-z[i])for j,w in b)/a-.5*sin(2*x))for i,(x,(a,b))in enumerate(zip(q,g))])([x+.2*(sin(x)-x)for x in q])
```

[law.py](law.py) 是可执行的一行 Python，共 189 字节，含末尾换行。给定前一时刻的场 p、当前的场 q 和固定几何 g，U 返回下一时刻的场。每个 g[i] 保存顶点的面积和相邻点的编号、余切权重。点与点之间只有局域耦合。

取 F(x) = x + 0.2 (sin x − x)。连续模型为

```text
∂²φ/∂t² = F′(φ) Δₛ F(φ) − sin(2φ)/2
```

球半径 12，连续模型的最高波速和小振幅固有角频率均为 1，耦合参数 κ = 0.4，时间步长 0.04。用四次细分的二十面体近似球面，共 2,562 个顶点、7,680 条边、5,120 个三角形。初始场在 π/2 附近，扰动由种子 1 生成，初速度为零。空间离散和数值精度都会影响长期轨迹。

真正推进服务器状态的是 [667 字节的 Wasm](src/law.wasm)，由[手写的 WebAssembly 文本](src/law.wat)组装。它没有导入项，连正弦近似都封装在内。Python 与 Wasm 实现同一递推式，舍入有差异，精确复算使用 Wasm。字节数只计演化核，另有 [184,368 字节的初值和几何数据](src/origin.bin)、时钟、存储与观测代码。

固定标识是 law.wasm 与 origin.bin 依次拼接后的 SHA-256，见 [src/id.mjs](src/id.mjs)。修改模型时应另开一条时间线。日常运行无需重新生成这些文件。

## 谁让时间往前走

* Cloudflare 的每分钟定时任务负责首次启动和检查遗漏的唤醒。一个名为 genesis 的 SQLite Durable Object 保存唯一状态。闹钟正常每 5 秒执行 20 步，每天约 345,600 步。墙钟只决定应该算到第几步。
* 按目标步数去重。延迟时单次最多补算 80 步，下一次唤醒至少间隔 1 秒。不会跳过中间的物理步。每次提交保存最近两个时刻的完整双精度场，同时保留最近 72 个模拟时钟整小时附近的循环存档。主记录缺失时优先尝试最新的小时记录。
* 浏览器只能接收快照、转动镜头、缩放、切换经纬网或下载存档。关掉最后一个页面不会停机。不同网络的显示可能相差几秒，同一步数对应相同的场。颜色随当帧均值和标准差调整，光照、等值线和星空仅辅助显示。
* 公开接口只有读取路径。GET /api/status 查看元数据，GET /api/frame 读取两项 Float64 时间信息和 2,562 个 Float32 场值，/api/live 通过 WebSocket 推送同格式数据。GET /api/checkpoint 下载一行 JSON 加换行，再接前后两组各 2,562 个小端 Float64，共 40,992 字节的状态。没有公开重置、调速、写入或恢复接口。

## 验证和运行

建议使用 Node.js 24、npm 与 Python 3。部署端不需要 Python。仓库包含编译好的核心。

```sh
npm ci
npm test
npm run check
npm run dev -- --port 8791
```

本地开发时 Cloudflare 不会自动发送首次定时事件。另开终端执行以下两条命令，然后打开 http://127.0.0.1:8791/ 。

```sh
curl -fsS 'http://127.0.0.1:8791/cdn-cgi/local/scheduled?format=json'
npm run observe -- http://127.0.0.1:8791
```

observe 用两个独立客户端比较连续观测和高精度存档。线上使用同一条命令传入站点 URL 即可，无需触发器模拟。首次部署时要等定时任务生效。

```sh
npx cf auth login
npm run deploy
```

部署脚本调用官方 cf deploy。部署自己的副本前请检查账号、修改 Worker 名称，并在 cloudflare.config.ts 中删除 domains 或替换成自己的空闲子域名。现有实例请保留原 Worker、类和对象名称。不要在生产实例上重新生成初值。研究分支可以使用 npm run compile 组装 Wasm，再用 npm run seal 生成几何、初值和模型标识。

## 保存和接续

点击网页的「下载存档」。可以从创世复算，也可以指定自己已验证的较早存档作为起点，缩短运行时间。

```sh
npm run verify -- universe-400.checkpoint
npm run verify -- universe-800.checkpoint universe-400.checkpoint
```

若持久存储完全丢失，在新工作副本中运行 `npm run restore -- universe-800.checkpoint`。此命令先复算比对，再把恢复数据写到本地 src/recovery.bin 和 src/boot.mjs。它不联网、不部署，也不覆盖已有对象。部署到空存储后，第一次定时任务会沿用原诞生时间并分批补算。只使用可信存档，复算可核对轨迹，无法鉴定时间戳的来源。

## 免费额度与限制

正常节奏约每天 17,280 次闹钟、1,440 次定时检查，主存档和设置闹钟约 34,560 行写入，另有小时存档、访客请求和异常重试。实际用量以 Cloudflare 为准。参见 [Durable Objects 定价](https://developers.cloudflare.com/durable-objects/platform/pricing/) 和 [Workers 定价](https://developers.cloudflare.com/workers/platform/pricing/)。免费额度由账号内项目共享。超额、平台中断或账号停用可打断运行。定期将存档另存到其他地方，尤其是在迁移前。
