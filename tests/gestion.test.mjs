import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
process.env.EUREKA_GESTION_CLAVE="a".repeat(40);
process.env.BLOB_READ_WRITE_TOKEN="mock";
delete process.env.EUREKA_RECOVERY_EMAIL;
delete process.env.VERCEL_ENV;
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
await request(update,400,true);
update.operator="Administración";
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

// Proveedor simulado únicamente en memoria para comprobar sesiones y separación de cuentas.
const testing=src.replace('await import("google-auth-library")',`({OAuth2Client: class {
  async verifyIdToken({idToken,audience}){
    const payload=JSON.parse(idToken);
    if(payload.aud!==audience) throw Error("audience");
    return {getPayload:()=>payload};
  }
}})`);
let accounts=(await import("data:text/javascript;base64,"+Buffer.from(testing).toString("base64"))).default;
const cookies={};
async function call(action,data={},status=200){
  const headers={host:"localhost",origin:"https://localhost","content-type":"application/json",
    cookie:Object.entries(cookies).map(([k,v])=>k+"="+v).join("; ")};
  const res={status(n){this.code=n;return this},setHeader(k,v){
    if(k==="Set-Cookie")for(const line of [v].flat()){
      const [key,value]=line.split(";")[0].split("=");
      cookies[key]=value;
    }
  },json(data){this.data=data}};
  await accounts({method:"POST",headers,body:{action,...data}},res);
  assert.equal(res.code,status,JSON.stringify(res.data));return res.data;
}
assert.equal((await call("googleStart")).client,"");
await call("googleConfigure",{},401);
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
await call("googleConfigure",{client:"invalid",previous:""},400);
const client="1234567890-testonly123456.apps.googleusercontent.com";
await call("googleConfigure",{client,previous:""});
await call("logout");
const user={sub:"101",email:"cliente@example.org",email_verified:true,name:"Cliente",aud:client};
const challenge=await call("googleStart");
const saved=cookies["__Host-ec-challenge"];
const login=(fields,status=200)=>call("googleLogin",{credential:JSON.stringify({...user,nonce:challenge.nonce,...fields})},status);
await login({nonce:"wrong"},401);
await login({email_verified:false},401);
await login({aud:"other"},401);
const first=(await login({})).user;
cookies["__Host-ec-challenge"]=saved;
await login({},401);
await call("orders",{},401);
await call("saveProfile",{name:"Comercial",phone:"987654321"});
await call("submit",{...draft,accountId:first.id});
assert.equal((await call("myOrders")).orders.length,1);
const {action,...fields}=draft;
const quote={...fields,accountId:first.id,id:"prf_1234567890126_5"};
await call("saveQuote",{...quote,totalAmount:1},409);
const [a,b]=await Promise.all([call("saveQuote",quote),call("saveQuote",quote)]);
assert.deepEqual(a.record,b.record);
assert.equal(a.record.totalAmount,80);
assert.equal((await call("myOrders")).orders.length,1);
const history=(kind,accountId=first.id,before)=>call("myHistory",{accountId,kind,before});
assert.equal((await history("quotes")).entries.length,1);
const inquiry={accountId:first.id,request:"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",name:"Cliente",phone:"+51 900 000 000",
  subject:"Consulta",message:"Hola\n¿Tienen este producto?",quoteId:quote.id};
await call("createInquiry",{...inquiry,message:" "},400);
const sent=await call("createInquiry",inquiry);
assert.equal((await call("createInquiry",inquiry)).id,sent.id);
await call("inquiries",{},401);
await call("replyInquiry",{id:sent.id,reply:"texto",revision:1},401);
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
const inbox=(await call("inquiries")).inquiries;
assert.equal(inbox.length,1);
assert.equal(inbox[0].attachment.serial,a.record.serial);
const response={id:sent.id,reply:"Respuesta de prueba",revision:1};
await call("replyInquiry",response);
await call("replyInquiry",response,409);
await call("logout");
const placed=await call("submit",quote);
assert.equal((await call("getQuote",quote)).orderId,placed.id);
assert.equal((await call("submit",quote)).id,placed.id);
const token=cookies["__Host-ec-user"];
await call("customerExit");
cookies["__Host-ec-user"]=token;
await call("myOrders",{},401);
for(const action of ["myHistory","createInquiry","getQuote","saveQuote","removeQuote"])await call(action,quote,401);
const other=(await login({nonce:(await call("googleStart")).nonce,sub:"102"})).user;
assert.notEqual(other.id,first.id);
await call("myHistory",{kind:"quotes",accountId:first.id},401);
for(const kind of ["orders","inquiries","quotes"])assert.deepEqual((await history(kind,other.id)).entries,[]);
assert.equal((await call("getQuote",{...quote,accountId:other.id})).record,null);
await call("createInquiry",{...inquiry,accountId:other.id},404);
await call("removeQuote",{...quote,accountId:other.id});
assert.equal((await call("myOrders")).orders.length,0);
await call("customerExit");
const same=(await login({nonce:(await call("googleStart")).nonce,email:"nuevo@example.org"})).user;
assert.equal(same.id,first.id);
assert.equal(same.profile.customerPhone,"987654321");
assert.equal((await history("orders")).entries.length,2);
const messages=(await history("inquiries")).entries;
assert.equal(messages.length,1);
assert.equal(messages[0].reply,response.reply);
assert.equal(messages[0].message,inquiry.message);
assert.deepEqual((await call("getQuote",quote)).record,a.record);
for(let i=0;i<10;i++)await call("saveQuote",{...quote,id:"prf_1234567890127_"+i});
const page=await history("quotes");
assert.equal(page.entries.length,10);
assert.equal((await history("quotes",same.id,page.next)).entries[0].id,quote.id);
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
await call("product",edit);
assert.equal((await call("getQuote",quote)).record.totalAmount,80);
await call("saveQuote",{...quote,id:"prf_1234567890128_5"},409);
await call("removeQuote",quote);
assert.equal((await call("getQuote",quote)).record,null);
assert.equal((await history("orders")).entries.length,2);
console.log("OK sesiones, perfil, historial por cliente, proformas, consultas y respuestas");

// Se requiere autorización explícita y el nombre verificado por el equipo prevalece.
const teamMember={email:same.email,name:"Ana del equipo"};
await call("grantAccess",{...teamMember,email:"sin-cuenta@example.org"},409);
await call("grantAccess",teamMember);
await call("logout");
assert.equal((await call("customerMe")).user.staff,true);
await call("team",{},401);
await call("grantAccess",teamMember,401);
await call("googleSettings",{},401);
await call("product",edit,401);
const queue=await call("orders");
assert.deepEqual(queue.access,{admin:false,name:teamMember.name,role:"seller",key:false});
const order=queue.orders.find(row=>row.id===placed.id);
assert.equal(order.serial,a.record.serial);
assert.equal(order.issued,Date.parse(a.record.issuedAt));
assert.equal(order.items[0].cents,4000);
const change={id:order.id,operator:"Otra persona",revision:1,status:"Atendido"};
await call("update",{...change,status:"Enviado"},400);
await call("update",change);
await call("update",change,409);
await call("update",{...change,revision:2,status:"Enviado"});
const shipped=(await call("orders")).orders.find(row=>row.id===placed.id);
assert.deepEqual(shipped.log.slice(1).map(([state,,who])=>[state,who]),[["Atendido",teamMember.name],["Enviado",teamMember.name]]);
assert.equal((await history("orders")).entries.find(r=>r.id===placed.id).status,"Enviado");
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
await call("removeAccess",{customer:same.id});
await call("logout");
await call("orders",{},401);
await call("update",{...change,revision:3,status:"Entregado"},401);
console.log("OK equipo, revocación, responsables, importes y proforma tras eliminar la copia del cliente");

await call("customerExit");
const credentials={email:"Compras@Example.org",password:"una frase larga para las pruebas"};
await call("emailRegister",{...credentials,password:"corta"},400);
await call("emailRegister",{...credentials,ruc:"123"},400);
await call("emailRegister",{...credentials,email:same.email},409);
const local=(await call("emailRegister",credentials)).user;
assert.equal(local.provider,"email");
assert.equal(local.staff,false);
assert.equal(local.email,"compras@example.org");
assert.deepEqual(local.profile,{customerName:"",customerPhone:"",ruc:"",customerAddress:""});
assert.deepEqual(Object.keys(local).sort(),["email","id","name","profile","provider","role","staff"]);
await call("emailRegister",{...credentials,email:local.email},409);
await call("myHistory",{kind:"quotes",accountId:first.id},401);
await call("saveProfile",{accountId:first.id,name:"Error"},401);
await call("saveProfile",{accountId:local.id,name:"Lima",phone:"987 654 321",ruc:"20123456789"});
const newQuote={...quote,accountId:local.id,items:[{...item,price:29.61,qty:2}],totalAmount:59.22};
await call("saveQuote",newQuote);
await call("createInquiry",{...inquiry,accountId:local.id});
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
await call("grantAccess",{email:local.email,name:"Operador"},409);
await call("logout");
const oldToken=cookies["__Host-ec-user"];
await call("customerExit");
cookies["__Host-ec-user"]=oldToken;
assert.equal((await call("customerMe")).user,null);
await call("emailLogin",{...credentials,password:"otra frase de prueba"},401);
const restored=(await call("emailLogin",{...credentials,email:local.email})).user;
assert.equal(restored.id,local.id);
assert.equal(restored.profile.ruc,"20123456789");
assert.equal(restored.profile.customerPhone,"987654321");
assert.equal(restored.profile.customerName,"Lima");
for(const kind of ["quotes","inquiries"])assert.equal((await history(kind,local.id)).entries.length,1);
await call("saveProfile",{accountId:local.id});
assert.deepEqual((await call("customerMe")).user.profile,local.profile);
await call("customerExit");
const independent=(await login({nonce:(await call("googleStart")).nonce,sub:"300",email:local.email})).user;
assert.notEqual(independent.id,local.id);
assert.equal((await history("quotes",independent.id)).entries.length,0);
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
await call("grantAccess",{email:local.email,name:"Equipo"});
await call("logout");
assert.equal((await call("customerMe")).user.staff,true);
await call("customerExit");
assert.equal((await call("emailLogin",credentials)).user.staff,false);
await call("orders",{},401);
await call("customerExit");
for(let i=0;i<10;i++)await call("emailLogin",{...credentials,password:"incorrecta"},401);
await call("emailLogin",credentials,429);
console.log("OK registro, perfil opcional, historial, cierre, separación de Google y límites de acceso");

const tabA=await call("googleStart");
await call("googleStart");
const fromFirstTab=(await login({nonce:tabA.nonce,email:same.email})).user;
assert.equal(fromFirstTab.id,same.id);
await call("customerExit");
const direct=await call("googleStart",{redirect:true});
const proof=cookies["__Host-ec-return"];
async function callback(csrf,nonce,result,raw=false,challengeCookie=proof,identity={}){
  const headers={host:"localhost",origin:"https://accounts.google.com","content-type":"application/x-www-form-urlencoded;charset=UTF-8",
    cookie:"g_csrf_token=test; __Host-ec-return="+challengeCookie};
  const body={credential:JSON.stringify({...user,nonce,email:same.email,...identity}),g_csrf_token:csrf,action:"login"};
  const res={status(n){this.code=n;return this},setHeader(k,v){
    if(k==="Location")this.location=v;
    if(k==="Set-Cookie")for(const line of v){
      const [key,value]=line.split(";")[0].split("=");
      cookies[key]=value;
    }
  },end(){this.done=true}};
  await accounts({method:"POST",headers,body:raw?new URLSearchParams(body).toString():body},res);
  assert.equal(res.code,303);
  assert.equal(res.location,result==="admin"?"/gestion.html":"/login.html?google="+result);
  assert.equal(res.done,true);
}
await callback("distinto",direct.nonce,"caducado");
await callback("test","otro","caducado");
assert.equal((await call("customerMe")).user,null);
await callback("test",direct.nonce,"listo",true);
assert.equal((await call("customerMe")).user.id,same.id);
await call("customerExit");
await callback("test",direct.nonce,"caducado");
assert.equal((await call("customerMe")).user,null);
console.log("OK Google en dos pestañas, retorno, CSRF, sesión y rechazo de la reutilización");

// La cuenta de la tienda y la clave inicial se prueban por separado.
const logged=await login({nonce:(await call("googleStart")).nonce,email:same.email});
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
await call("grantAccess",{...teamMember,role:"root"},400);
await call("grantAccess",{...teamMember,role:"owner"});
await call("logout");
assert.equal((await call("team")).access.role,"owner");
await call("removeAccess",{customer:logged.user.id},409);
const changeRole=async(role,suspended=false)=>{
 const person=(await call("team")).team.find(p=>p.customer===independent.id);
 return call("updateAccess",{customer:person.customer,role,suspended,revision:person.revision});
};
await changeRole("admin");
await login({nonce:(await call("googleStart")).nonce,sub:"300",email:local.email});
assert.equal((await call("catalog")).access.role,"admin");
for(const a of ["googleSettings","team","grantAccess","updateAccess","removeAccess"])await call(a,{},401);
const product={code:"ECR-001",create:true,revision:0,name:"Jabón de manos",categoryKey:"varios",price:10,active:true,discountPct:0,stock:2};
await call("product",product);
await call("product",product,409);
const orderBody={...draft,id:"prf_1234567890999_1",items:[{...product,qty:2}],totalAmount:20};
await call("submit",{...orderBody,items:[{...product,qty:3}],totalAmount:30},409);
const prepared=await call("submit",orderBody);
await call("update",{id:prepared.id,status:"Atendido",revision:1,notes:"Privado"});
await call("product",{...product,revision:1,create:false,stock:0});
await call("submit",{...orderBody,id:"prf_1234567890999_2"},409);
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
await changeRole("warehouse");
await call("logout");
const queue2=await call("orders");
assert.equal(queue2.access.role,"warehouse");
const shipment=queue2.orders.find(i=>i.id===prepared.id);
assert(!("notes" in shipment || "total" in shipment || "email" in shipment.client || "cents" in shipment.items[0]));
for(const a of ["inquiries","replyInquiry","product","catalog","team","googleConfigure"])await call(a,{},401);
await call("update",{id:prepared.id,status:"Cancelado",revision:2},403);
await call("update",{id:prepared.id,status:"En preparación",revision:2,notes:"Cambio"});
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
assert.equal((await call("orders")).orders.find(o=>o.id===prepared.id).notes,"Privado");
await changeRole("warehouse",true);
await call("logout");
await call("orders",{},401);
assert.equal((await call("customerMe")).user.staff,false);
await call("login",{password:process.env.EUREKA_GESTION_CLAVE});
assert((await changeRole("seller")).events.some(e=>e.action==="product"));
await call("logout");
assert.equal((await call("orders")).access.role,"seller");
await call("customerExit");
for(let i=0;i<8;i++)await call("login",{password:"incorrecta"},401);
await call("login",{password:"incorrecta"},429);
console.log("OK roles, suspensión, trazabilidad, catálogo y preparación de pedidos");

// La instancia de producción se inicia con Google ya configurado y dos pedidos.
process.env.VERCEL_ENV="production";
process.env.EUREKA_RECOVERY_EMAIL="owner@gmail.com";
const configured=testing.replace("function settings(db){", 'function settings(db){return '+JSON.stringify(client)+';');
accounts=(await import("data:text/javascript;base64,"+Buffer.from(configured).toString("base64"))).default;
const identity={email:process.env.EUREKA_RECOVERY_EMAIL,sub:"905",name:"Responsable"};
await call("login",{password:process.env.EUREKA_GESTION_CLAVE},403);
cookies["__Host-ec"]=cookie;
await call("orders",{},401);
await call("submit",draft);
await call("submit",{...draft,id:"prf_1234567890124_8"});
await call("emailRegister",{...credentials,email:identity.email});
assert.equal((await call("customerMe")).user.staff,false);
await call("orders",{admin:true,email:identity.email},401);
await call("customerExit");
await login({...identity,nonce:(await call("googleStart")).nonce,email_verified:false},401);
await login({nonce:(await call("googleStart")).nonce,email:"other@gmail.com"});
await call("orders",{},401);
await call("customerExit");
const redirectAdmin=await call("googleStart",{redirect:true});
await callback("test",redirectAdmin.nonce,"admin",true,cookies["__Host-ec-return"],identity);
assert.equal((await call("customerMe")).user.admin,true);
const pendingOrders=await call("orders");
assert.equal(pendingOrders.access.role,"admin");
assert.equal(pendingOrders.orders.length,2);
const selected=pendingOrders.orders[0];
await call("update",{id:selected.id,status:"Atendido",revision:selected.revision,operator:"Otra persona"});
assert.equal((await call("orders")).orders.find(o=>o.id===selected.id).log.at(-1)[2],identity.name);
await call("inquiries");
await call("catalog");
for(const action of ["team","grantAccess","googleConfigure"])await call(action,{},401);
await call("customerExit");
await call("orders",{},401);
assert((await login({...identity,nonce:(await call("googleStart")).nonce})).user.admin);
await call("orders");
await call("customerExit");
console.log("OK gestión directa con Google, cliente separado, pedidos, responsable y cierre de sesión");
