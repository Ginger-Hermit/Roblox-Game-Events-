import { json, hide } from "./_lib.js";
// Catches anything unexpected in the helper: notes it in Cloudflare's own log, and gives the page a message it can show.
// Also turns away other websites, so they can't use their visitors to start games here. The daily job sends no Origin, so it isn't affected.
export async function onRequest(ctx) {
  const from = ctx.request.headers.get("Origin");
  if (from && from !== new URL(ctx.request.url).origin) return json({ msg: "Not allowed" }, 403);
  try { return await ctx.next(); }
  catch (e) {
    console.error(new URL(ctx.request.url).pathname, hide(e));
    return json({ msg: "Something went wrong. Try again later." }, 500);
  }
}
