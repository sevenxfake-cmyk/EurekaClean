import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
process.env.EUREKA_GESTION_CLAVE="a".repeat(40);
process.env.BLOB_READ_WRITE_TOKEN="mock";
// Ejecución local desde la raíz del proyecto con node --test tests/gestion.test.mjs
// Sustituir únicamente el proveedor de objetos. Se mantiene SQLite y el controlador real.
const src=readFileSync("api/gestion.mjs","utf8").replace('import {get,put} from "@vercel/blob";',`
let snap=null,version=0;
async function get(){return snap && {statusCode:200,stream:snap,blob:{etag:String(version)}}}
async function put(path,buf,opts){
 await new Promise(r=>setTimeout(r,5));
 if(snap && opts.ifMatch!==String(version))throw Error('precondition failed');
 snap=buf;version++;
}
`);

const handler=(await import("data:text/javascript;base64,"+Buffer.from(src).toString("base64"))).default;
let cookie="";
async function request(body,status=200,admin=false){
 const req={method:body?"POST":"GET",query:{catalog:"1"},headers:{host:"localhost",origin:"https://localhost","content-type":"application/json",cookie:admin?cookie:""},body};
 const res={status(n){this.code=n;return this},setHeader(k,v){if(k==="Set-Cookie")cookie=v.split(";")[0]},json(data){this.data=data}};
 await handler(req,res);
 assert.equal(res.code,status,JSON.stringify(res.data));return res.data;
}
await request({action:"orders"},401);
await request({action:"login",password:"abcd"},401);
await request({action:"login",password:process.env.EUREKA_GESTION_CLAVE});
const item=JSON.parse(readFileSync('catalogo_exportado.json')).varios.items.find(i=>i.code==="UNI00002");
const draft={action:"submit",customerName:"Prueba",customerPhone:"900000000",id:"prf_1234567890123_9",items:[{...item,price:40,qty:2}],totalAmount:80};
await request({...draft,totalAmount:50},409);
await request({...draft,items:[{...item,qty:0}]},400);
const [x,y]=await Promise.all([request(draft),request(draft)]);
assert.equal(x.id,y.id);
assert.equal((await request({action:"orders"},200,true)).orders.length,1);
const update={action:"update",status:"Confirmado",id:x.id,revision:1};
await request(update,200,true);
await request(update,409,true);
await request({...update,revision:2,status:"Entregado"},400,true);
const edit={action:"product",code:item.code,active:true,price:32.9,discountPct:10,revision:0};
await request(edit,401);
await request(edit,200,true);
await request(edit,409,true);
assert.equal((await request())[item.code].price,"32.90");
await request({...draft,id:"prf_1234567890124_8"},409);
console.log("OK SQL, validación, concurrencia, permisos, precios, estados");
