// phylab.uk：www.phylab.uk 跳到 phylab.uk，其余请求直接发网站文件。
// 打开网页时（不含图片、脚本等文件）往共享的 "visits" 数据集写一条记录，stats.phylab.uk 读取它：
// index = 域名，blobs = 路径、国家、城市、设备（不记 IP，不用 cookie）。
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.phylab.uk') {
      url.hostname = 'phylab.uk';
      return Response.redirect(url.toString(), 301);
    }
    if (request.method === 'GET' && (url.pathname.endsWith('/') || url.pathname.endsWith('.html')) && !/bot|crawl|spider|slurp|preview|curl|wget/i.test(request.headers.get('User-Agent') || '')) {
      const cf = request.cf || {};
      const device = /OculusBrowser|Quest/i.test(request.headers.get('User-Agent') || '') ? 'headset' : 'other';
      try { env.VISITS?.writeDataPoint({ indexes: [url.hostname], blobs: [url.pathname, cf.country || '', cf.city || '', device], doubles: [1] }); } catch (e) { /* 绝不影响网页 */ }
    }
    return env.ASSETS.fetch(request);
  },
};
