import {DatabaseSync} from "node:sqlite";
import {randomUUID,createHmac,timingSafeEqual} from "node:crypto";
import {readFileSync,writeFileSync,rmSync} from "node:fs";
import {get,put} from "@vercel/blob";

const file = "gestion/v1.sqlite";
const secret = process.env.EUREKA_GESTION_CLAVE;
const catalog = JSON.parse(readFileSync(process.cwd()+"/catalogo_exportado.json","utf8"));
const products = new Map(Object.values(catalog).flatMap(g=>g.items.map(row=>[row.code,{...row,name:row.name.replace(/\s+/g," ").trim().slice(0,120)}])));
const transitions = {
  Nuevo:["Confirmado","Cancelado"], Confirmado:["En preparación","Cancelado"],
  "En preparación":["En reparto","Entregado","Cancelado"], "En reparto":["Entregado","Cancelado"],
  Entregado:[], Cancelado:[]
};
function check(ok,status=400,message="Revisa los datos enviados."){
  if(!ok) throw Object.assign(new Error(message),{publicStatus:status});
}
function sign(text){return createHmac("sha256",secret).update(text).digest("hex")}
function equal(a,b){return timingSafeEqual(Buffer.from(sign(a)),Buffer.from(sign(b)))}
function cookie(value,ttl){
  return `__Host-ec=${value}; Max-Age=${ttl}; Path=/; Secure; HttpOnly; SameSite=Strict`;
}
function signedIn(req){
  const token=(req.headers.cookie||"").match(/(?:^|; )__Host-ec=(\d+)\.([a-f0-9]{64})(?:;|$)/);
  return token && +token[1]>Date.now() && equal(token[2],sign("session:"+token[1]));
}
function clean(value,max=180){
  check(value==null||typeof value==="string");
  const s=(value||"").trim();
  check(s.length<=max && !/[\x00-\x1f]/.test(s));
  return s;
}

// Each request works on its own snapshot. Only commit if the original version is still current.
async function transaction(action){
  for(let attempt=0;attempt<4;attempt++){
    const current=await get(file,{access:"private",useCache:false});
    const tmp="/tmp/"+randomUUID()+".sqlite";
    let db;
    try {
      if(current){
        check(current.blob.etag && current.statusCode===200,503,"No se pudo verificar la versión de la base.");
        writeFileSync(tmp,Buffer.from(await new Response(current.stream).arrayBuffer()),{mode:0o600});
      }
      db=new DatabaseSync(tmp);
      db.exec(`CREATE TABLE IF NOT EXISTS orders(
        id TEXT PRIMARY KEY, fingerprint TEXT UNIQUE, created INTEGER, client TEXT, items TEXT,
        total INTEGER, status TEXT, notes TEXT, revision INTEGER, log TEXT, source TEXT);
        CREATE TABLE IF NOT EXISTS changes(code TEXT PRIMARY KEY, data TEXT, revision INTEGER);
        CREATE INDEX IF NOT EXISTS by_date ON orders(created);
        CREATE TABLE IF NOT EXISTS google_settings(id INTEGER PRIMARY KEY,client TEXT);
        CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY,subject TEXT UNIQUE,email TEXT,name TEXT,profile TEXT);
        CREATE TABLE IF NOT EXISTS member_sessions(token TEXT PRIMARY KEY,customer TEXT,expires INTEGER);
        CREATE TABLE IF NOT EXISTS used_challenges(nonce TEXT PRIMARY KEY,expires INTEGER);
        CREATE TABLE IF NOT EXISTS customer_orders(id TEXT PRIMARY KEY,customer TEXT);
        CREATE INDEX IF NOT EXISTS by_customer ON customer_orders(customer);`);
      const {data,write}=action(db);
      db.close(); db=null;
      if(write || (!current && data?.orders)){
        await put(file,readFileSync(tmp),{access:"private",addRandomSuffix:false,
          contentType:"application/vnd.sqlite3",...(current?{ifMatch:current.blob.etag}:{allowOverwrite:false})});
      }
      return data;
    } catch(err) {
      if(err.publicStatus || !/PreconditionFailed|already exists|precondition failed/i.test(err.name+" "+err.message)) throw err;
    } finally {
      db?.close();
      rmSync(tmp,{force:true});
    }
  }
  check(false,409,"Hay varias actualizaciones en curso. Vuelve a intentar.");
}
function patches(db){
  return Object.fromEntries(db.prepare("SELECT * FROM changes").all().map(r=>[r.code,{...JSON.parse(r.data),revision:r.revision}]));
}
function updateProduct(db,b){
  check(products.has(b.code));
  const prev=db.prepare("SELECT revision FROM changes WHERE code=?").get(b.code);
  check((prev?.revision||0)===b.revision,409,"Otro usuario editó este producto. Actualiza el panel.");
  const {price,discountPct,active}=b;
  const image=clean(b.image,600);
  check(!image||/^https:\/\/[^\s<>"']+$/i.test(image),400,"Usa una dirección HTTPS válida para la foto.");
  check(Number.isFinite(price)&&price>=0&&price<=1000000&&Number.isInteger(discountPct)&&discountPct>=0&&discountPct<=90
    &&typeof active==="boolean"&&(!active||Math.round(price*100*(100-discountPct)/100)>0),400,"Verifica el precio y el descuento.");
  if(image){
    let url;
    try{url=new URL(image)}catch{}
    check(url && url.protocol==="https:" && !url.username && !url.password,400,"Revisa la dirección de la foto.");
  }
  const change={price:price.toFixed(2),discountPct,active,image};
  db.prepare("INSERT OR REPLACE INTO changes VALUES (?,?,?)").run(b.code,JSON.stringify(change),b.revision+1);
  return {data:{...change,revision:b.revision+1},write:true};
}
function submit(db,b,source,req){
  const name=clean(b.customerName), phone=clean(b.customerPhone,18).replace(/\D/g,"");
  check(name && /^\d{7,15}$/.test(phone) && /^prf_\d{10,16}_\d{1,5}$/.test(clean(b.id,60)),400,"Revisa el nombre, teléfono y proforma.");
  const client={name,phone,email:clean(b.customerEmail),ruc:clean(b.customerRuc,11),
    department:clean(b.customerDepartment),district:clean(b.customerDistrict),address:clean(b.customerAddress)};
  check(!client.ruc||/^(10|20)\d{9}$/.test(client.ruc));
  check(Array.isArray(b.items)&&b.items.length>0&&b.items.length<=300);
  const fingerprint=sign("order:"+phone+":"+b.id);
  const prior=db.prepare("SELECT id,total FROM orders WHERE fingerprint=?").get(fingerprint);
  if(prior)return {data:prior};
  const now=Date.now();
  check(db.prepare("SELECT COUNT(*) AS n FROM orders WHERE source=? AND created>?").get(source,now-600000).n<12,429,"Espera unos minutos antes de registrar más pedidos.");
  const changes=patches(db);
  const seen=new Set();
  let total=0;
  const items=b.items.map(row=>{
    check(row && Number.isInteger(row.qty)&&row.qty>=1&&row.qty<=9999&&!seen.has(row.code));
    seen.add(row.code);
    const base=products.get(row.code), product={...base,...changes[row.code]};
    const cents=Math.round(Math.round(Number(product.price)*100)*(100-product.discountPct)/100);
    check(base && product.active && cents>0 && Number.isFinite(row.price) && cents===Math.round(row.price*100)
      && product.name===row.name,409,"Cambió el precio o la disponibilidad. Vuelve al catálogo y actualiza los productos de tu proforma.");
    total+=cents*row.qty;
    return {code:row.code,name:product.name,qty:row.qty,cents};
  });
  check(Number.isSafeInteger(total)&&total===Math.round(b.totalAmount*100),409,"Revisa el total de la proforma.");
  const id="EC-"+randomUUID().slice(0,8).toUpperCase();
  db.prepare("INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?)").run(id,fingerprint,now,JSON.stringify(client),JSON.stringify(items),total,"Nuevo","",1,JSON.stringify([["Nuevo",now]]),source);
  const user=member(db,req);
  if(b.accountId)check(user && b.accountId===user.id,401,"Tu sesión cambió. Vuelve a ingresar antes de enviar.");
  if(user && b.accountId)db.prepare("INSERT INTO customer_orders VALUES(?,?)").run(id,user.id);
  return {data:{id,total},write:true};
}
function changeOrder(db,b){
  const order=db.prepare("SELECT * FROM orders WHERE id=?").get(clean(b.id,20));
  check(order && order.revision===b.revision,409,"El pedido cambió. Actualiza la lista.");
  const log=JSON.parse(order.log);
  if(b.status!==order.status){
    check(transitions[order.status].includes(b.status),400,"Cambio de estado inválido.");
    log.push([b.status,Date.now()]);
  }
  const notes=typeof b.notes==="string"?b.notes.trim():"";
  check(notes.length<=800);
  db.prepare("UPDATE orders SET status=?,notes=?,log=?,revision=revision+1 WHERE id=?").run(b.status,notes,JSON.stringify(log),b.id);
  return {data:{ok:true},write:true};
}
function listOrders(db){
  const orders=db.prepare("SELECT id,created,client,items,total,status,notes,revision,log FROM orders ORDER BY created DESC").all();
  for(const row of orders){
    for(const key of ["client","items","log"]) row[key]=JSON.parse(row[key]);
    row.next=transitions[row.status];
  }
  return {data:{orders}};
}
// Las identidades de compra y las de gestión usan cookies y permisos independientes.
const userTTL=7*24*3600;
const webClient=/^\d{5,32}-[a-zA-Z0-9_-]{8,128}\.apps\.googleusercontent\.com$/;
let verifier;
const sessionCookie=(name,value,seconds,httpOnly=true)=>
  `__Host-ec-${name}=${value}; Path=/; Max-Age=${seconds}; Secure; SameSite=Lax${httpOnly?"; HttpOnly":""}`;
function readCookie(req,name){
  const prefix="__Host-ec-"+name+"=";
  return (req.headers.cookie||"").split(/;\s*/).find(c=>c.startsWith(prefix))?.slice(prefix.length)||"";
}
function settings(db){
  return db.prepare("SELECT client FROM google_settings WHERE id=1").get()?.client||"";
}
function member(db,req){
  const token=readCookie(req,"user");
  if(!token)return null;
  return db.prepare(`SELECT c.id,c.name,c.email,c.profile FROM member_sessions s
    JOIN customers c ON c.id=s.customer WHERE s.token=? AND s.expires>?`)
    .get(sign("member:"+token),Date.now());
}
function publicUser(row){
  return {id:row.id,name:row.name,email:row.email,profile:JSON.parse(row.profile),role:"customer",provider:"google"};
}
function requireMember(db,req){
  const user=member(db,req);
  check(user,401,"Tu sesión terminó. Vuelve a ingresar con Google.");
  return user;
}
function setClient(db,b){
  const client=clean(b.client,190);
  check(!client || webClient.test(client),400,"Pega el ID completo de un cliente web de Google.");
  check(settings(db)===b.previous,409,"La configuración cambió. Vuelve a cargarla.");
  if(client===b.previous)return {data:{client}};
  db.prepare("INSERT OR REPLACE INTO google_settings VALUES(1,?)").run(client);
  db.exec("DELETE FROM member_sessions");
  return {write:true,data:{client}};
}
async function googleLogin(req,res,b){
  const id=await transaction(db=>({data:settings(db)}));
  check(id && webClient.test(id),409,"El acceso con Google aún no está habilitado.");
  const [nonce,expires,mac]=readCookie(req,"challenge").split(".");
  const retry="Vuelve a cargar la página para iniciar sesión con Google.";
  check(nonce && Number(expires)>Date.now() && mac && equal(mac,sign("challenge:"+nonce+":"+expires)),401,retry);
  check(typeof b.credential==="string" && b.credential.length<12000,400);
  let payload;
  try{
    const {OAuth2Client}=await import("google-auth-library");
    verifier ||= new OAuth2Client();
    const ticket=await verifier.verifyIdToken({idToken:b.credential,audience:id});
    payload=ticket.getPayload();
  }catch{
    check(false,401,"Google no pudo verificar esta cuenta. Vuelve a intentarlo.");
  }
  check(payload?.nonce===nonce && payload.email_verified===true && payload.email && payload.sub &&
    (!payload.azp||payload.azp===id),401,retry);
  const email=clean(payload.email,254).toLowerCase();
  const name=clean(payload.name||email.split("@")[0],180);
  const token=randomUUID()+randomUUID();
  const data=await transaction(db=>{
    check(settings(db)===id,409,retry);
    const now=Date.now();
    db.prepare("DELETE FROM member_sessions WHERE expires<=?").run(now);
    db.prepare("DELETE FROM used_challenges WHERE expires<=?").run(now);
    check(db.prepare("INSERT OR IGNORE INTO used_challenges VALUES(?,?)").run(nonce,+expires).changes,401,retry);
    // El identificador de Google es estable. Un correo coincidente no acredita pedidos previos.
    db.prepare(`INSERT INTO customers(id,subject,email,name,profile) VALUES(?,?,?,?,'{}')
      ON CONFLICT(subject) DO UPDATE SET email=excluded.email,name=excluded.name`)
      .run(randomUUID(),payload.sub,email,name);
    const user=db.prepare("SELECT id,name,email,profile FROM customers WHERE subject=?").get(payload.sub);
    db.prepare("INSERT INTO member_sessions VALUES(?,?,?)").run(sign("member:"+token),user.id,now+userTTL*1000);
    return {write:true,data:{user:publicUser(user)}};
  });
  res.setHeader("Set-Cookie",[sessionCookie("user",token,userTTL),sessionCookie("online","1",userTTL,false),sessionCookie("challenge","",0)]);
  return data;
}
async function accountAction(req,res,b){
  switch(b.action){
    case "googleStart":{
      const client=await transaction(db=>({data:settings(db)}));
      if(!client)return {client:""};
      const nonce=randomUUID(), expires=Date.now()+600000;
      const mac=sign("challenge:"+nonce+":"+expires);
      res.setHeader("Set-Cookie",sessionCookie("challenge",nonce+"."+expires+"."+mac,600));
      return {client,nonce};
    }
    case "googleLogin":return googleLogin(req,res,b);
    case "customerExit":{
      const token=readCookie(req,"user");
      if(token)await transaction(db=>({write:db.prepare("DELETE FROM member_sessions WHERE token=?").run(sign("member:"+token)).changes>0}));
      res.setHeader("Set-Cookie",[sessionCookie("user","",0),sessionCookie("online","",0,false)]);
      return {ok:true};
    }
    case "customerMe":return transaction(db=>{
      const user=member(db,req);
      return {data:{user:user?publicUser(user):null}};
    });
    case "myOrders":return transaction(db=>{
      const user=requireMember(db,req);
      const orders=db.prepare(`SELECT o.id,o.status,o.total,o.created,o.items FROM orders o
        JOIN customer_orders c ON o.id=c.id WHERE c.customer=? ORDER BY o.created DESC LIMIT 100`)
        .all(user.id).map(o=>({...o,items:JSON.parse(o.items).map(({name,qty,cents})=>({name,qty,cents}))}));
      return {data:{orders}};
    });
    case "saveProfile":return transaction(db=>{
      const user=requireMember(db,req);
      const profile={customerName:clean(b.name),customerPhone:clean(b.phone,15),ruc:clean(b.ruc,11),customerAddress:clean(b.address)};
      check(!profile.ruc||/^(10|20)\d{9}$/.test(profile.ruc),400,"Verifica el RUC de 11 dígitos.");
      check(!profile.customerPhone||/^\+?\d{7,14}$/.test(profile.customerPhone),400,"Verifica el teléfono.");
      db.prepare("UPDATE customers SET profile=? WHERE id=?").run(JSON.stringify(profile),user.id);
      return {write:true,data:{profile}};
    });
    default:return null;
  }
}

export default async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  try {
    check(secret?.length>=24 && process.env.BLOB_READ_WRITE_TOKEN,503,"El servicio comercial aún no está configurado.");
    if(req.method==="GET" && req.query?.catalog==="1"){
      res.setHeader("Vercel-CDN-Cache-Control","max-age=15");
      return res.status(200).json(await transaction(db=>({data:patches(db)})));
    }
    check(req.method==="POST",405);
    check(req.headers.origin==="https://"+req.headers.host && /^application\/json\b/i.test(req.headers["content-type"]||""),403,"Origen no autorizado.");
    const b=req.body;
    check(b && typeof b.action==="string" && JSON.stringify(b).length<120000);
    const customer=await accountAction(req,res,b);
    if(customer)return res.status(200).json(customer);
    if(b.action==="login"){
      check(typeof b.password==="string" && equal(secret,b.password),401,"La clave de gestión no es válida.");
      const until=Date.now()+8*3600000;
      res.setHeader("Set-Cookie",cookie(until+"."+sign("session:"+until),28800));
      return res.status(200).json({ok:true});
    }
    if(b.action==="logout"){
      res.setHeader("Set-Cookie",cookie("",0));
      return res.status(200).json({ok:true});
    }
    if(b.action==="submit"){
      const source=sign("ip:"+(req.headers["x-real-ip"]||req.socket?.remoteAddress||""));
      return res.status(200).json(await transaction(db=>submit(db,b,source,req)));
    }
    check(signedIn(req),401,"Ingresa con la clave de gestión.");
    if(b.action==="googleSettings")return res.status(200).json(await transaction(db=>({data:{client:settings(db)}})));
    if(b.action==="googleConfigure")return res.status(200).json(await transaction(db=>setClient(db,b)));
    const operation=new Map([["orders",listOrders],["update",changeOrder],["product",updateProduct],["catalog",db=>({data:patches(db)})]]).get(b.action);
    check(operation,400);
    return res.status(200).json(await transaction(db=>operation(db,b)));
  } catch(error){
    if(!error.publicStatus) console.error("gestion",error.name,error.code);
    return res.status(error.publicStatus||503).json({error:error.publicStatus?error.message:"No se pudo conectar con la base de datos. Vuelve a intentarlo."});
  }
}
