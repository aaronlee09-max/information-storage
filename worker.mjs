import home from "./home.mjs";
export class LinkStore {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS links (code TEXT PRIMARY KEY, url TEXT NOT NULL)");
  }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/api/links" && request.method === "POST") {
      const body = await request.json().catch(() => null);
      let url;
      try {
        if (typeof body?.url !== "string" || body.url.length > 8192) throw Error();
        url = new URL(body.url);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw Error();
      } catch {
        return Response.json({error:"http 또는 https로 시작하는 주소를 입력하세요."}, {status:400});
      }
      for (;;) {
        const code = crypto.randomUUID().replaceAll("-", "").slice(0, 10);
        const inserted = this.sql.exec("INSERT INTO links VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING code",code,url.href).toArray();
        if (inserted.length) return Response.json({path:"/"+code},{status:201});
      }
    }
    if (/^\/[a-f0-9]{10}$/.test(path) && ["GET","HEAD"].includes(request.method)) {
      const [link] = this.sql.exec("SELECT url FROM links WHERE code = ?",path.slice(1)).toArray();
      if (link) return Response.redirect(link.url,302);
    }
    return new Response("등록되지 않은 단축 링크입니다.",{status:404});
  }
}
export default {
  async fetch(request,env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/links" || /^\/[a-f0-9]{10}$/.test(path)) {
      const response=await env.LINKS.get(env.LINKS.idFromName("links")).fetch(request);
      if(path !== "/api/links") return response;
      const cors=new Response(response.body,response);
      cors.headers.set("Access-Control-Allow-Origin","*");
      return cors;
    }
    return path==='/' ? new Response(home,{headers:{'Content-Type':'text/html; charset=utf-8'}}) : new Response('Not found',{status:404});
  }
};
