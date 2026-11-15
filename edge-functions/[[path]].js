const NOT_FOUND_PATH = '/404.html';

// 腾讯位置服务 key：优先取环境变量 QQMAP_KEY，取不到回退站点配置里的公开 key
// （该 key 本来就随首页下发到浏览器，放这里不算额外暴露）
const QQMAP_KEY =
    (typeof process !== 'undefined' && process.env && process.env.QQMAP_KEY) ||
    'NUIBZ-T3YW3-BYN3X-OCL46-7SFC2-XBBS2';

async function serveNotFound(context, url, reason) {
    // 兜底：把未命中的路径交还给自定义 404 页面，同时保留 404 状态码。
    // 之前直接 context.next() 会抛 "Error return from script"（HTTP 545），404 页永远命中不了。
    try {
        const notFoundUrl = new URL(NOT_FOUND_PATH, url.origin).toString();
        const res = await fetch(notFoundUrl, {
            method: 'GET',
            headers: { 'user-agent': context.request.headers.get('user-agent') || 'edge-404' },
        });
        if (res.ok) {
            const body = await res.arrayBuffer();
            return new Response(body, {
                status: 404,
                headers: {
                    'content-type': 'text/html; charset=utf-8',
                    'cache-control': 'no-store',
                    'x-404-reason': reason || 'not-found',
                },
            });
        }
    } catch (e) {
        // 落到下面的极简兜底
    }
    return new Response('404 Not Found', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
}

export default async function onRequest(context) {
    const { request } = context;
    const url = new URL(request.url);

    // 1. 获取用户真实 IP
    const forwarded = typeof request.headers.get === 'function' ? request.headers.get('x-forwarded-for') : null;
    const clientIp = (request.eo && request.eo.clientIp) || (forwarded ? forwarded.split(',')[0].trim() : '');

    // 2. 腾讯地图接口代理（定位 / 天气）
    if (url.pathname.startsWith('/ws/location/v1/ip') || url.pathname.startsWith('/ws/weather/v1')) {
        const targetUrlObj = new URL('https://apis.map.qq.com' + url.pathname + url.search);

        // 定位接口没带 ip 参数时补上用户真实 IP
        if (url.pathname.includes('/v1/ip') && clientIp && !targetUrlObj.searchParams.has('ip')) {
            targetUrlObj.searchParams.set('ip', clientIp);
        }
        // 未带 key 时用服务端配置的 key，避免直接返回「必要字段key缺少」
        if (QQMAP_KEY && !targetUrlObj.searchParams.has('key')) {
            targetUrlObj.searchParams.set('key', QQMAP_KEY);
        }

        const newRequest = new Request(targetUrlObj.toString(), {
            method: request.method,
            headers: request.headers,
        });
        newRequest.headers.set('Host', 'apis.map.qq.com');

        try {
            return await fetch(newRequest);
        } catch (e) {
            return new Response(JSON.stringify({ status: 500, message: '上游接口请求失败' }), {
                status: 502,
                headers: { 'content-type': 'application/json; charset=utf-8' },
            });
        }
    }

    // 3. 404 页面本体直接透传，避免兜底递归
    if (url.pathname === NOT_FOUND_PATH) {
        return context.next();
    }

    // 4. 静态资源走正常链路，未命中时回落到自定义 404 页
    try {
        const response = await context.next();
        if (response && response.status === 404 && !url.pathname.endsWith(NOT_FOUND_PATH)) {
            return serveNotFound(context, url, 'next-404');
        }
        return response;
    } catch (e) {
        return serveNotFound(context, url, 'script-error');
    }
}
