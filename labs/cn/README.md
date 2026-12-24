# labs/cn — labs for the Chinese curriculum

Labs here follow a specific Chinese textbook or workbook problem and stay in Chinese.
They are published (e.g. `phylab.uk/labs/cn/dynamic-equilibrium/`) so p.phylab.uk can link to them,
but they are not listed on the international Labs page (`labs/labs.json`).

- `dynamic-equilibrium/` — 动态平衡问题动画演示（解析法、图解法、相似三角形法）
- `conveyor-belt/` — 传送带模型互动演示：自由调倾角、方向、速度、μ，课本类型和例题作为可选预设
- `block-plank/` — 板块模型互动演示：滑块与木板，横向铺满，可调质量、μ₁、μ₂、木板长度；外力可作用于 M 或 m，也可改为初速度；可切换地面/木板参考系
- `thin-film-flatness/` — 用薄膜干涉（空气劈尖、等厚干涉）检查平面是否平整：三维场景可旋转缩放；样板、工件、薄片、空气薄膜；工件一开始是平的，学生用锤子敲出凹坑、粘碎屑做出凸起（有动画），可撤销、全部抹平；点一条暗纹，在工件上显示同一厚度的等厚线和竖直“尺子”；可调波长、薄片厚度、每次的深浅、竖直放大倍数
- `sports-gravity/` — 球场上的引力：三维势能面。NBA（2015-12-25 骑士对勇士，SportVU 走位数据，github.com/linouk23/NBA-Player-Movements）四个回合、萨拉赫对南安普敦的进球（Last Row 数据，github.com/Friends-of-Tracking-Data-FoTD/Last-Row）、太阳与行星；可旋转、慢放、调球星质量。源码在 `src/`，改完用 `npx esbuild src/main.js --bundle --minify --format=esm --outfile=app.js` 重新打包（需要 `three`）；人体模型和贴图来自 three.js 示例
- `charge-runner/` — 电磁闯关：单人横版闯关小游戏（高中生寒假作业）。第一关：跳坑、踩滑板过逆行传送带、选正负电荷过电场、在磁场里转半圈到终点。第二关（极光雪山）：滑板在水平电场里加速后平抛过坑、算好速度让半径刚好、逆行传送带加电场起跳、弹簧鞋加电场上高台。单个文件，分三块脚本：`physics`（1/240 s 固定步长 RK4，不碰画面）、`levels`（关卡数据，加一关就在 `LEVELS` 里加一份，每关的设计数据写在注释里）、`view-code`（画面、声音、操作）；新机关的力加在 `FORCES`，新道具加在 `ITEMS`，新场景加在 `THEMES`
