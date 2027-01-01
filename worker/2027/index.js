// Each link delivers just its own HTML and static Open Graph image, including
// for clients that don't execute JavaScript. No names or route list in source.
// A four-character invitation is shareable and guessable, not authentication.
import a from './cards0.bin';
import b from './cards1.bin';
import c from './cards2.bin';
import d from './cards3.bin';
import e from './cards4.bin';
import f from './cards5.bin';

const packs = [a,b,c,d,e,f];
const salt = new Uint8Array(a,0,16);
const index = new Map();
for (const pack of packs) {
  const view = new DataView(pack);
  for (let pos=16; pos<view.byteLength;) {
    const length = view.getUint32(pos+8);
    index.set(view.getBigUint64(pos), {
      tag: new Uint8Array(pack,pos,8),
      nonce: new Uint8Array(pack,pos+12,12),
      bytes: new Uint8Array(pack,pos+24,length)
    });
    pos += 24 + length;
  }
}
const encoder = new TextEncoder();
async function lookup(code) {
  const subtle = crypto.subtle;
  const password = await subtle.importKey('raw',encoder.encode(code),'PBKDF2',false,['deriveBits']);
  const raw = await subtle.deriveBits({name:'PBKDF2',salt,iterations:14000,hash:'SHA-256'},password,256);
  const id = new DataView(await subtle.digest('SHA-256',raw)).getBigUint64(0);
  const row = index.get(id);
  if (!row) return null;
  const key = await subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  return subtle.decrypt({name:'AES-GCM',iv:row.nonce,additionalData:row.tag},key,row.bytes);
}
const policy = {
  'X-Robots-Tag':'noindex, nofollow, noarchive, noimageindex',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cache-Control':'private, max-age=300'
};
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const match = /^\/2027\/([a-z0-9]{4})(?:\/(card\.jpg)?)?$/.exec(path);
    if (!match) return env.ASSETS.fetch(request);
    if (request.method!=='GET' && request.method!=='HEAD') {
      return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    }
    const data = await lookup(match[1]);
    if (!data) return new Response('Not found',{status:404,headers:policy});
    const isImage = !!match[2];
    const htmlSize = new DataView(data).getUint32(0);
    const bytes = isImage ? new Uint8Array(data,4+htmlSize) : new Uint8Array(data,4,htmlSize);
    return new Response(request.method==='HEAD'?null:bytes,{
      headers:{...policy,'Content-Type':isImage?'image/jpeg':'text/html; charset=utf-8'}
    });
  }
};
