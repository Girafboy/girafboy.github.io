# 长颈鹿的动作与中断

首屏和页边各有一张状态图。两者通过 [同一个动画时钟实现](../assets/giraffe-motion.js) 管理帧、延迟和暂停。图中英文名称对应 `.giraffe` 和 `.giraffe-edge` 的 `data-phase` 属性。

## 首屏

```mermaid
stateDiagram-v2
    direction LR
    state "等待 idle" as idle
    state "低头 lower" as lower
    state "咀嚼 chew" as chew
    state "抬头 lift" as lift
    state "睡觉 sleep" as sleep
    state "醒着 awake" as awake
    [*] --> idle : 白天
    [*] --> sleep : 深夜
    idle --> lower : 首次 5 秒，之后 60 秒
    lower --> chew : 嘴碰到草
    lower --> lift : 被碰到或入夜
    chew --> lift : 吃完、被碰到或入夜
    lift --> idle : 白天
    lift --> sleep : 已入夜
    lift --> awake : 入夜且仍在对话
    idle --> sleep : 23 点
    sleep --> awake : 点击
    awake --> sleep : 最近一次唤醒后 11 秒
    sleep --> idle : 6 点
    awake --> idle : 6 点
```

[首屏动作](../assets/giraffe.js)按访客本地时间切换昼夜。白天在抬头完成后开始下一次等待，对话期间暂缓。鼠标在正文里移动不影响吃草。低头时被碰到，保留当前高度和下行速度，先减速再抬起。咀嚼时被碰到，嘴部动作随抬头逐渐收住。

视线、点头、眨眼、睡帽和对话可以同时变化。连点推进对话，点头从当前角度继续。开启系统的“减少动态效果”后停用自动吃草、眨眼与跟随，点击仍能显示对话。

## 论文区与文章页

```mermaid
stateDiagram-v2
    state "背景 shadow" as shadow
    state "背景淡出 fade" as fade
    state "初露角或毛球 hint" as hint
    state "停在边缘 tips" as tips
    state "缩回 pull" as pull
    state "藏好 away" as away
    state "探头 rise" as rise
    state "张望 watch" as watch
    state "对视 caught" as caught
    state "退场 leave" as leave
    [*] --> shadow
    shadow --> fade : 论文区停留 650 毫秒或点背景鹿
    fade --> hint : 背景完全透明
    hint --> tips : 露出到位
    hint --> pull : 提前点击
    tips --> pull : 靠近或点击
    pull --> away : 完全缩回
    away --> rise : 鼠标移开 1.74 秒
    rise --> watch : 探头完成
    rise --> caught : 已露出足够多时被发现
    watch --> caught : 对视或点击
    caught --> leave : 2.19 秒后
    leave --> shadow : 退到不可见
    fade --> shadow : 中断淡出
    away --> shadow : 隐藏时取消
```

[页边动作](../assets/giraffe-edge.js)只主动邀请一次。论文区有足够空位时，点击背景鹿的头可以再玩一次。两篇文章保留背景鹿，分别响应标点和对话。

| 操作 | 转换规则 |
| --- | --- |
| 初露时点击 | 从已经露出的长度缩回。 |
| 探头时被发现 | 保持当前探出距离，再转动眼睛、眨眼和歪头。 |
| 按 Esc、离开论文区、换页、改变窗口宽度或跨昼夜 | 特写可见时从当前姿势进入 `leave`，用约 520 毫秒退回页边。已经透明时直接回到背景。淡出中断时从现有透明度恢复。 |
| 切换标签页或打开引用框 | 两张图暂停，保留姿势和计时器剩余时间。回来先核对昼夜、视口和页面，再继续。 |
| 首屏滚出视口 | 仅暂停首屏。回来时从上一帧继续。 |
| 切换标点、语言或重复获得焦点 | 重新检查布局和标签。位置仍可用时保留当前动作。 |

## 维护与验证

每次换状态，`enter` 取消旧状态的 `phase` 计时。对话、眨眼等独立动作各用自己的计时器名称。动作进度按实际绘制的帧累加，单帧最多前进 48 毫秒。静止时只保留需要的计时器。

使用 Python 3、Node.js 和 Playwright 的 Chromium。在仓库根目录执行下面的命令即可离线构建并运行[浏览器回归测试](../tests/giraffe.cjs)。已有 Chrome 可用时，可将环境变量 `CHROME_PATH` 指向它的可执行文件。

```sh
python -c "import runpy,shutil; runpy.run_path('.github/build_site.py')['build_pages'](''); shutil.copy('site.js','public'); shutil.copytree('assets','public/assets',dirs_exist_ok=True)"
node tests/giraffe.cjs
```
