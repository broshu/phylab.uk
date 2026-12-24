# labs/cn — labs for the Chinese curriculum

Labs here follow a specific Chinese textbook or workbook problem and stay in Chinese.
They are published (e.g. `phylab.uk/labs/cn/dynamic-equilibrium/`) so p.phylab.uk can link to them,
but they are not listed on the international Labs page (`labs/labs.json`).

- `dynamic-equilibrium/` — 动态平衡问题动画演示（解析法、图解法、相似三角形法）
- `conveyor-belt/` — 传送带模型互动演示：自由调倾角、方向、速度、μ，课本类型和例题作为可选预设
- `block-plank/` — 板块模型互动演示：滑块与木板，横向铺满，可调质量、μ₁、μ₂、木板长度；外力可作用于 M 或 m，也可改为初速度；可切换地面/木板参考系
- `thin-film-flatness/` — 用薄膜干涉（空气劈尖、等厚干涉）检查平面是否平整：三维场景可旋转缩放；样板、工件、薄片、空气薄膜；工件一开始是平的，学生用锤子敲出凹坑、粘碎屑做出凸起（有动画），可撤销、全部抹平；点一条暗纹，在工件上显示同一厚度的等厚线和竖直“尺子”；可调波长、薄片厚度、每次的深浅、竖直放大倍数
- `sports-gravity/` — 球场上的引力：三维势能面。NBA（2015-12-25 骑士对勇士，SportVU 走位数据，github.com/linouk23/NBA-Player-Movements）四个回合、萨拉赫对南安普敦的进球（Last Row 数据，github.com/Friends-of-Tracking-Data-FoTD/Last-Row）、太阳与行星；可旋转、慢放、调球星质量。源码在 `src/`，改完用 `npx esbuild src/main.js --bundle --minify --format=esm --outfile=app.js` 重新打包（需要 `three`）；人体模型和贴图来自 three.js 示例
- `charge-runner/` — 电磁闯关：单人横版闯关小游戏（高中生寒假作业）。第一关：跳坑、踩滑板过逆行传送带、选正负电荷过电场、在磁场里转半圈到终点。第二关（极光雪山）：滑板在水平电场里加速后平抛过坑、算好速度让半径刚好、逆行传送带加电场起跳、弹簧鞋加电场上高台。单个文件，分三块脚本：`physics`（1/240 s 固定步长 RK4，不碰画面）、`levels`（关卡数据，加一关就在 `LEVELS` 里加一份，每关的设计数据写在注释里）、`view-code`（画面、声音、操作）；新机关的力加在 `FORCES`，新道具加在 `ITEMS`，新场景加在 `THEMES`。第三关「风暴之眼」在 `charge-runner/level3/`，是单独的 3D 页面（three.js），全关和 128 BPM 的配乐锁在一起，规则只有“异性相吸，同性相斥”：`src/path.js` 赛道走向，`src/course.js` 按拍编排的机关、检查点、提示，`src/sim.js` 玩法规则（不碰画面），`src/sky.js`、`post.js` 天空、体积云和后期，`track.js`、`props.js`、`storm.js`、`whale.js`、`hero.js`、`fx.js` 场景和角色，`lod.js` 远近精细度和剔除，`main.js` 流程、镜头、操作，`audio.js` 音效。画面、模型、音乐全部由代码生成。改完在 `level3/` 里 `npm i && npm run build` 重新打包 `app.js`。配乐源码是 `src/music/music.cpp`（`g++ -O3 -march=native music.cpp -o music && ./music song.wav`，再用 ffmpeg 压成 `assets/storm.m4a`，AAC 176k）。网址后加 `?auto=拍数` 从某一拍开始看自动演示，`?q=0/1/2` 指定画质，`?scale=1` 固定分辨率（默认会在载入时实测设备速度，自动选分辨率）
- `sky-isles/` — 浮岛机关：单人 3D 益智闯关（three.js，参考《双人成行》），八段连成一条路：铁块压踏板开门；往驳船上装铁块让水面涨、木筏浮上去；把船上的铁块扔进井里让水面降、露出隧道；抱着磁铁上小车，被铁柱拉过去；抱着磁铁跳进铜管，涡流让人慢慢落；拨对传送带让磁铁一圈圈穿过线圈发电；升降机里站着的人在加速上升时变重，才压得动硬弹簧开关；在毛毯上蹭出静电，踩着木箱过一碰就放电的金属桥，用同性相斥浮上高台，点亮灯塔。屏幕上没有数字也没有讲解。`src/level.js` 场地（全部是轴对齐的方块），`src/world.js` 规则（走跳搬、浮力水位、传送带、磁铁、升降机，1/120 s 步长，不碰画面），`src/view.js` 机关的画面，`isle.js` 浮岛和草木，`walker.js` 小人，`sky.js`、`post.js`、`gfx.js`、`lod.js` 天空、后期、材质、远近精细度，`main.js` 镜头、操作、流程，`audio.js` 音效和换曲。天色跟着进度从上午走到夜里。画面、模型、音乐全部由代码生成。改完 `npm i && npm run build` 重新打包 `app.js`。配乐源码 `src/music/isles.cpp`（`./isles day day.wav`，再用 ffmpeg 压成 AAC 104k 放进 `assets/`）。网址后加 `?room=1…8` 直接从某一段开始，`?q=0/1/2` 指定画质，`?scale=1` 固定分辨率
