import { json, hide } from "./_lib.js";
// Catches anything unexpected in the helper: notes it in Cloudflare's own log, and gives the page a message it can show.
export async function onRequest(ctx) {
  try { return await ctx.next(); }
  catch (e) {
    console.error(new URL(ctx.request.url).pathname, hide(e));
    return json({ msg: "Something went wrong. Try again later." }, 500);
  }
}
