// phylab.uk：www.phylab.uk 跳到 phylab.uk，其余请求直接发网站文件。
// 网页在真人的浏览器里加载完成后才记一次访问（见 visit.js，机器人基本不会触发），往共享的 "visits" 数据集写一条记录，stats.phylab.uk 读取它：
// index = 域名，blobs = 路径、国家、城市、设备、网络名称、是否机房网络（不记 IP，不用 cookie）。
import { withCounter, hit } from './visit.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.phylab.uk') {
      url.hostname = 'phylab.uk';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/__hit') return hit(request, env);
    if (url.pathname.endsWith('/') || url.pathname.endsWith('.html')) return withCounter(request, await env.ASSETS.fetch(request));
    return env.ASSETS.fetch(request);
  },
};
