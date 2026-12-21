import {DatabaseSync} from "node:sqlite";
import {promisify} from "node:util";
import {randomUUID,randomBytes,scrypt,createHmac,timingSafeEqual} from "node:crypto";
import {readFileSync,writeFileSync,rmSync} from "node:fs";
import {get,put} from "@vercel/blob";

const file = "gestion/v1.sqlite";
const secret = process.env.EUREKA_GESTION_CLAVE;
// En producción se autoriza únicamente a la cuenta de Google configurada
// por el titular. La clave de firmas no sirve para abrir el panel.
const adminEmail=process.env.EUREKA_RECOVERY_EMAIL?.trim().toLowerCase();
const googleOnly=Boolean(adminEmail)||process.env.VERCEL_ENV==="production";
const catalog = JSON.parse(readFileSync(process.cwd()+"/catalogo_exportado.json","utf8"));
const products = new Map(Object.values(catalog).flatMap(g=>g.items.map(row=>[row.code,{...row,name:row.name.replace(/\s+/g," ").trim().slice(0,120)}])));
const transitions = {
  Nuevo:["Atendido","Confirmado","Cancelado"], Atendido:["En preparación","Enviado","Cancelado"],
  Confirmado:["Atendido","En preparación","Enviado","Cancelado"], Enviado:["Entregado","Cancelado"],
  "En preparación":["Enviado","En reparto","Entregado","Cancelado"], "En reparto":["Entregado","Cancelado"],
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
        CREATE TABLE IF NOT EXISTS staff(customer TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS staff_permissions(
          customer TEXT PRIMARY KEY REFERENCES staff(customer) ON DELETE CASCADE,
          role TEXT NOT NULL, suspended INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS staff_events(
          id INTEGER PRIMARY KEY, created INTEGER, actor TEXT, name TEXT, action TEXT, detail TEXT);
        CREATE TABLE IF NOT EXISTS order_documents(id TEXT PRIMARY KEY,serial TEXT,issued INTEGER);
        CREATE TABLE IF NOT EXISTS changes(code TEXT PRIMARY KEY, data TEXT, revision INTEGER);
        CREATE INDEX IF NOT EXISTS by_date ON orders(created);
        CREATE TABLE IF NOT EXISTS google_settings(id INTEGER PRIMARY KEY,client TEXT);
        CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY,subject TEXT UNIQUE,email TEXT,name TEXT,profile TEXT);
        CREATE TABLE IF NOT EXISTS password_accounts(
          email TEXT PRIMARY KEY,customer TEXT NOT NULL UNIQUE REFERENCES customers(id),salt TEXT NOT NULL,digest TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS access_limits(key TEXT PRIMARY KEY,expires INTEGER,attempts INTEGER);
        CREATE TABLE IF NOT EXISTS member_sessions(token TEXT PRIMARY KEY,customer TEXT,expires INTEGER);
        CREATE TABLE IF NOT EXISTS used_challenges(nonce TEXT PRIMARY KEY,expires INTEGER);
        CREATE TABLE IF NOT EXISTS customer_orders(id TEXT PRIMARY KEY,customer TEXT);
        CREATE TABLE IF NOT EXISTS quotes(
          seq INTEGER PRIMARY KEY AUTOINCREMENT,customer TEXT NOT NULL,id TEXT NOT NULL,
          created INTEGER NOT NULL,record TEXT NOT NULL,UNIQUE(customer,id));
        CREATE INDEX IF NOT EXISTS recent_quotes ON quotes(customer,seq);
        CREATE TABLE IF NOT EXISTS inquiries(
          id TEXT PRIMARY KEY,customer TEXT NOT NULL,request TEXT NOT NULL,created INTEGER NOT NULL,
          client TEXT,subject TEXT,message TEXT,attachment TEXT,reply TEXT DEFAULT '',answered INTEGER,
          revision INTEGER DEFAULT 1,UNIQUE(customer,request));
        CREATE INDEX IF NOT EXISTS recent_inquiries ON inquiries(customer,created);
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
  check(typeof b.code==="string" && /^[A-Z0-9][A-Z0-9-]{2,39}$/.test(b.code),400,"Revisa el código del producto.");
  const prev=db.prepare("SELECT revision,data FROM changes WHERE code=?").get(b.code);
  const previous=prev?JSON.parse(prev.data):{};
  const extra=!products.has(b.code);
  if(b.create)check(extra&&!prev,409,"Este código ya está registrado.");
  if(extra)check(b.create===true||previous.categoryKey,400,"El producto no existe.");
  check((prev?.revision||0)===b.revision,409,"Otro usuario editó este producto. Actualiza el panel.");
  const {price,discountPct,active}=b;
  const image=clean(b.image,600);
  const localPhoto=/^img\/productos\/[a-zA-Z0-9_-]+\.(?:avif|webp|png|jpe?g)$/i.test(image);
  check(!image||localPhoto||/^https:\/\/[^\s<>"']+$/i.test(image),400,"Usa una dirección HTTPS válida para la foto.");
  check(Number.isFinite(price)&&price>=0&&price<=1000000&&Number.isFinite(discountPct)&&Number(discountPct.toFixed(2))===discountPct&&discountPct>=0&&discountPct<=90
    &&typeof active==="boolean"&&(!active||Math.round(price*100*(100-discountPct)/100)>0),400,"Verifica el precio y el descuento.");
  if(image && !localPhoto){
    let url;
    try{url=new URL(image)}catch{}
    check(url && url.protocol==="https:" && !url.username && !url.password,400,"Revisa la dirección de la foto.");
  }
  const change={price:price.toFixed(2),discountPct,active,image};
  const title=clean(b.name??previous.name,120).replace(/\s+/g," ");
  if(extra||b.name!==undefined)check(title.length>1 && !/[<>]/.test(title),400,"Revisa el nombre del producto.");
  if(title)change.name=title;
  if(extra){
    const categoryKey=previous.categoryKey||clean(b.categoryKey,60);
    check(Object.hasOwn(catalog,categoryKey),400,"Elige una categoría disponible.");
    change.categoryKey=categoryKey;
    change.description="Categoria origen: "+catalog[categoryKey].label;
  }
  const description=clean(b.description??previous.description??change.description,600);
  check(!/[<>]/.test(description),400,"Revisa la descripción del producto.");
  if(description || b.description!==undefined)change.description=description;
  const stock=b.stock===undefined?previous.stock:b.stock;
  if(stock!=null){
    check(Number.isInteger(stock)&&stock>=0&&stock<=999999,400,"Revisa las existencias.");
    change.stock=stock;
    if(!stock)change.active=false;
  }
  db.prepare("INSERT OR REPLACE INTO changes VALUES (?,?,?)").run(b.code,JSON.stringify(change),b.revision+1);
  return {data:{...change,revision:b.revision+1},write:true};
}
// La instantánea solo se publica cuando todas las revisiones del lote coinciden.
function editProducts(db,b){
  check(Array.isArray(b.rows) && b.rows.length>0 && b.rows.length<=50);
  const changes={};
  for(const row of b.rows){
    check(row && typeof row.code==="string" && !Object.hasOwn(changes,row.code));
    try{
      changes[row.code]=updateProduct(db,row).data;
    }catch(error){
      if(error.publicStatus)error.message=row.code.slice(0,40)+" · "+error.message;
      throw error;
    }
  }
  return {data:{changes},write:true,detail:b.rows.length+" productos"};
}
function quoteClient(b){
  const name=clean(b.customerName), phone=clean(b.customerPhone,18).replace(/\D/g,"");
  check(name && /^\d{7,15}$/.test(phone) && /^prf_\d{10,16}_\d{1,5}$/.test(clean(b.id,60)),400,"Revisa el nombre, teléfono y proforma.");
  const client={name,phone,email:clean(b.customerEmail),ruc:clean(b.customerRuc,11),
    department:clean(b.customerDepartment),district:clean(b.customerDistrict),address:clean(b.customerAddress)};
  check(!client.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(client.email),400,"Revisa el correo de contacto.");
  check(!client.ruc||/^(10|20)\d{9}$/.test(client.ruc));
  check(Array.isArray(b.items)&&b.items.length>0&&b.items.length<=300);
  return client;
}
function pricedItems(db,b){
  check(Array.isArray(b.items)&&b.items.length>0&&b.items.length<=300,400,"Usa entre 1 y 300 productos por proforma.");
  const changes=patches(db);
  const seen=new Set();
  let total=0;
  const items=b.items.map(row=>{
    check(row && Number.isInteger(row.qty)&&row.qty>=1&&row.qty<=9999&&!seen.has(row.code));
    seen.add(row.code);
    const base=products.get(row.code), product={...base,...changes[row.code]};
    const cents=Math.round(Math.round(Number(product.price)*100)*(100-product.discountPct)/100);
    check(product.stock==null||row.qty<=product.stock,409,"La cantidad disponible cambió. Revisa "+product.name+".");
    check((base || product.categoryKey) && product.active && cents>0 && Number.isFinite(row.price) && cents===Math.round(row.price*100)
      && product.name===row.name,409,"Cambió el precio o la disponibilidad. Vuelve al catálogo y actualiza los productos de tu proforma.");
    total+=cents*row.qty;
    return {code:row.code,name:product.name,qty:row.qty,cents};
  });
  check(Number.isSafeInteger(total)&&total===Math.round(b.totalAmount*100),409,"Revisa el total de la proforma.");
  return {items,total,changes};
}
function orderFingerprint(phone,id,customer){
  return sign("order:"+(customer?customer+":":"")+phone+":"+id);
}
function submit(db,b,source,req){
  const owner=b.accountId?requireMember(db,req).id:null;
  if(owner)check(owner===b.accountId,401,"Tu sesión cambió. Vuelve a ingresar antes de enviar.");
  const quote=owner && findQuote(db,owner,b.id);
  // Al enviar una proforma de cuenta usamos su copia emitida, no precios o datos del navegador.
  if(quote)b=quote;
  const client=quoteClient(b);
  const fingerprint=orderFingerprint(client.phone,b.id,owner);
  let prior=db.prepare("SELECT id,total FROM orders WHERE fingerprint=?").get(fingerprint);
  if(owner && !prior){
    // Mantener los reintentos de pedidos creados antes de separar las huellas por cuenta.
    prior=db.prepare(`SELECT o.id,o.total FROM orders o JOIN customer_orders c ON c.id=o.id
      WHERE o.fingerprint=? AND c.customer=?`).get(orderFingerprint(client.phone,b.id,null),owner);
  }
  if(prior)return {data:prior};
  const now=Date.now();
  check(db.prepare("SELECT COUNT(*) AS n FROM orders WHERE source=? AND created>?").get(source,now-600000).n<12,429,"Espera unos minutos antes de registrar más pedidos.");
  const {items,total}=pricedItems(db,b);
  const id="EC-"+randomUUID().slice(0,8).toUpperCase();
  db.prepare("INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?)").run(id,fingerprint,now,JSON.stringify(client),JSON.stringify(items),total,"Nuevo","",1,JSON.stringify([["Nuevo",now]]),source);
  const serial=quote?.serial || (typeof b.serial==="string" && /^PF01-\d{6,9}$/.test(b.serial)?b.serial:id);
  const issued=Date.parse(b.issuedAt);
  db.prepare("INSERT INTO order_documents VALUES(?,?,?)").run(id,serial,issued>0 && issued<=now?issued:now);
  if(owner)db.prepare("INSERT INTO customer_orders VALUES(?,?)").run(id,owner);
  return {data:{id,total},write:true};
}
const roles=["seller","warehouse","admin","owner"];
const staffQuery=`SELECT s.customer,s.email,s.name,coalesce(p.role,'seller') role,
  coalesce(p.suspended,0) suspended,coalesce(p.revision,0) revision
  FROM staff s LEFT JOIN staff_permissions p ON p.customer=s.customer`;
function staffMember(db,user){
  if(!user || user.subject.startsWith("local:"))return null;
  if(googleOnly){
    if(!adminEmail?.endsWith("@gmail.com") || user.email!==adminEmail)return null;
    const name=user.name.trim().slice(0,70);
    return {customer:user.id,email:user.email,name:name.length>=2?name:"Eureka Clean",role:"admin"};
  }
  const row=db.prepare(staffQuery+" WHERE s.customer=? AND s.email=?").get(user.id,user.email);
  return row && !row.suspended && roles.includes(row.role)?row:null;
}
function team(db){
  return {data:{team:db.prepare(staffQuery+" ORDER BY s.name").all(),
    events:db.prepare("SELECT created,name,action,detail FROM staff_events ORDER BY id DESC LIMIT 60").all()}};
}
function grantAccess(db,b){
  const email=clean(b.email,254).toLowerCase(), name=clean(b.name,70),role=b.role??"seller";
  check(email.includes("@") && name.length>=2 && roles.includes(role),400,"Indica el correo, el nombre y el rol.");
  const matches=db.prepare("SELECT id FROM customers WHERE email=? AND subject NOT LIKE 'local:%'").all(email);
  check(matches.length===1,409,"Pide a la persona que entre primero con Google en Mi cuenta. Se necesita una única cuenta de Google registrada.");
  check(db.prepare("INSERT OR IGNORE INTO staff(customer,email,name) VALUES(?,?,?)").run(matches[0].id,email,name).changes,
    409,"Esta persona ya está en el equipo. Puedes editar su rol en la lista.");
  db.prepare("INSERT INTO staff_permissions(customer,role) VALUES(?,?)").run(matches[0].id,role);
  return {write:true,data:{},detail:email+" · "+role};
}
function updateAccess(db,b,actor){
  const id=clean(b.customer,60);
  const row=db.prepare(staffQuery+" WHERE s.customer=?").get(id);
  check(row && (b.revision===row.revision || (b.action==="removeAccess" && b.revision==null)),409,"La cuenta cambió. Actualiza el equipo.");
  const remove=b.action==="removeAccess";
  check(remove || (roles.includes(b.role)&&typeof b.suspended==="boolean"));
  if(row.role==="owner" && !row.suspended && (remove||b.suspended||b.role!=="owner")){
    check(actor?.customer!==id,409,"Otro superadministrador debe cambiar tu acceso.");
    check(db.prepare("SELECT 1 FROM staff_permissions WHERE role='owner' AND suspended=0 AND customer<>?").get(id),
      409,"Asigna primero otro superadministrador activo.");
  }
  if(remove){
    db.prepare("DELETE FROM staff_permissions WHERE customer=?").run(id);
    db.prepare("DELETE FROM staff WHERE customer=?").run(id);
  }else{
    db.prepare("INSERT OR REPLACE INTO staff_permissions VALUES(?,?,?,?)").run(id,b.role,+b.suspended,row.revision+1);
  }
  return {write:true,data:{},detail:row.email+(remove?"":" · "+b.role+(b.suspended?" · suspendido":" · activo"))};
}
const dispatchStates=["En preparación","Enviado","En reparto","Entregado"];
function workplace(db,b,req){
  const key=!googleOnly && Boolean(signedIn(req));
  const actor=staffMember(db,member(db,req));
  check(key||actor,401,"Ingresa con una cuenta autorizada del equipo.");
  const role=key?"owner":actor.role;
  const access={role,admin:["owner","admin"].includes(role),name:actor?.name||"",key};
  const warehouse=role==="warehouse";
  const teamActions=["team","grantAccess","removeAccess","updateAccess"];
  const operations=new Map([
    ["orders",listOrders],["update",changeOrder],["inquiries",inbox],["replyInquiry",replyInquiry],
    ["team",team],["grantAccess",grantAccess],["removeAccess",updateAccess],["updateAccess",updateAccess],
    ["product",updateProduct],["editProducts",editProducts],["catalog",db=>({data:{changes:patches(db)}})],
    ["googleSettings",db=>({data:{client:settings(db)}})],["googleConfigure",setClient]
  ]);
  const op=operations.get(b.action);
  check(op);
  if(teamActions.includes(b.action)||b.action.startsWith("google"))check(role==="owner",401,"Se requiere acceso de superadministrador.");
  if(["catalog","product","editProducts"].includes(b.action))check(access.admin,401,"Se requiere acceso de administrador.");
  if(warehouse)check(["orders","update"].includes(b.action),401,"Acceso limitado a despachos.");
  const result=op(db,b,key?null:actor);
  if(result.write){
    const detail=result.detail||b.code||b.id||"";
    db.prepare("INSERT INTO staff_events(created,actor,name,action,detail) VALUES(?,?,?,?,?)")
      .run(Date.now(),key?null:actor.customer,key?"Clave de gestión":actor.name,b.action,detail);
    if(teamActions.includes(b.action))result.data=team(db).data;
  }
  if(warehouse&&result.data.orders){
    result.data.orders=result.data.orders.filter(o=>!["Nuevo","Cancelado","Entregado"].includes(o.status)).map(o=>{
      const {name,phone,address,district,department}=o.client;
      return {id:o.id,created:o.created,issued:o.issued,serial:o.serial,status:o.status,revision:o.revision,
        client:{name,phone,address,district,department},items:o.items.map(({code,name,qty})=>({code,name,qty})),
        log:o.log.map(([state,time,who,id])=>[state,time,who,Boolean(id)]),next:o.next.filter(t=>dispatchStates.includes(t))};
    });
  }
  if(["team","grantAccess","removeAccess","updateAccess","orders","inquiries","catalog","googleSettings"].includes(b.action))result.data.access=access;
  return result;
}
function changeOrder(db,b,actor){
  const order=db.prepare("SELECT * FROM orders WHERE id=?").get(clean(b.id,20));
  check(order && order.revision===b.revision,409,"El pedido cambió. Actualiza la lista.");
  const warehouse=actor?.role==="warehouse";
  if(warehouse)check(!["Nuevo","Cancelado","Entregado"].includes(order.status)&&dispatchStates.includes(b.status)&&b.status!==order.status,403,"Selecciona un avance del despacho.");
  const log=JSON.parse(order.log);
  if(b.status!==order.status){
    check(transitions[order.status].includes(b.status),400,"Cambio de estado inválido.");
    const name=actor?.name || clean(b.operator,70);
    check(name.length>=2,400,"Indica quién realizó esta gestión.");
    log.push([b.status,Date.now(),name,actor?.customer||null]);
  }
  const notes=warehouse?order.notes:typeof b.notes==="string"?b.notes.trim():"";
  check(notes.length<=800);
  db.prepare("UPDATE orders SET status=?,notes=?,log=?,revision=revision+1 WHERE id=?").run(b.status,notes,JSON.stringify(log),b.id);
  return {data:{ok:true},write:true};
}
function listOrders(db){
  const orders=db.prepare(`SELECT o.id,o.created,o.client,o.items,o.total,o.status,o.notes,o.revision,o.log,
    coalesce(d.serial,o.id) AS serial,coalesce(d.issued,o.created) AS issued FROM orders o
    LEFT JOIN order_documents d ON d.id=o.id ORDER BY o.created DESC`).all();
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
  return db.prepare(`SELECT c.id,c.name,c.email,c.profile,c.subject FROM member_sessions s
    JOIN customers c ON c.id=s.customer WHERE s.token=? AND s.expires>?`)
    .get(sign("member:"+token),Date.now());
}
function publicUser(row){
  return {id:row.id,name:row.name,email:row.email,profile:JSON.parse(row.profile),role:"customer",provider:row.subject.startsWith("local:")?"email":"google"};
}
function sessionUser(db,user){
  const staff=staffMember(db,user);
  return {...publicUser(user),staff:Boolean(staff),...(staff && ["admin","owner"].includes(staff.role)?{admin:true}:{})};
}
function requireMember(db,req){
  const user=member(db,req);
  check(user,401,"Tu sesión terminó. Vuelve a iniciar sesión.");
  return user;
}
function setClient(db,b){
  const client=clean(b.client,190);
  check(!client || webClient.test(client),400,"Pega el ID completo de un cliente web de Google.");
  check(settings(db)===b.previous,409,"La configuración cambió. Vuelve a cargarla.");
  if(client===b.previous)return {data:{client}};
  db.prepare("INSERT OR REPLACE INTO google_settings VALUES(1,?)").run(client);
  db.exec("DELETE FROM member_sessions WHERE customer NOT IN (SELECT customer FROM password_accounts)");
  return {write:true,data:{client}};
}
// Mantener los últimos desafíos de este navegador para que abrir otra pestaña
// no invalide un acceso en curso. Cada nonce se consume una sola vez en SQLite.
function activeChallenges(req,mode){
  return readCookie(req,mode).split("~").filter(value=>{
    const [nonce,expires,mac]=value.split(".");
    return nonce && Number(expires)>Date.now() && mac && equal(mac,sign(mode+":"+nonce+":"+expires));
  }).slice(-4);
}
function googleChallenge(req,res,redirect){
  const mode=redirect?"return":"challenge";
  const nonce=randomUUID(), expires=Date.now()+600000;
  const mac=sign(mode+":"+nonce+":"+expires);
  const values=activeChallenges(req,mode).slice(-3);
  values.push(nonce+"."+expires+"."+mac);
  const challenge=sessionCookie(mode,values.join("~"),600);
  // Solo el desafío de retorno debe viajar en el POST de Google.
  res.setHeader("Set-Cookie",redirect?challenge.replace("SameSite=Lax","SameSite=None"):challenge);
  return nonce;
}
async function googleLogin(req,res,b,mode="challenge"){
  const id=await transaction(db=>({data:settings(db)}));
  check(id && webClient.test(id),409,"El acceso con Google aún no está habilitado.");
  const pending=activeChallenges(req,mode);
  const retry="El acceso de Google caducó. Pulsa «Reintentar con Google» para renovarlo.";
  check(pending.length,401,retry);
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
  const challenge=pending.find(value=>value.split(".")[0]===payload?.nonce);
  check(challenge,401,retry);
  const [nonce,expires]=challenge.split(".");
  check(payload.email_verified===true && payload.email && typeof payload.sub==="string" && payload.sub && !payload.sub.startsWith("local:") &&
    (!payload.azp||payload.azp===id),401,retry);
  const email=clean(payload.email,254).toLowerCase();
  const name=clean(payload.name||email.split("@")[0],180);
  const token=randomUUID()+randomUUID();
  const data=await transaction(db=>{
    check(Number(expires)>Date.now(),401,retry);
    check(settings(db)===id,409,retry);
    const now=Date.now();
    db.prepare("DELETE FROM used_challenges WHERE expires<=?").run(now);
    check(db.prepare("INSERT OR IGNORE INTO used_challenges VALUES(?,?)").run(nonce,+expires).changes,401,retry);
    // El identificador de Google es estable. Un correo coincidente no acredita pedidos previos.
    db.prepare(`INSERT INTO customers(id,subject,email,name,profile) VALUES(?,?,?,?,'{}')
      ON CONFLICT(subject) DO UPDATE SET email=excluded.email,name=excluded.name`)
      .run(randomUUID(),payload.sub,email,name);
    const user=db.prepare("SELECT id,name,email,profile,subject FROM customers WHERE subject=?").get(payload.sub);
    return startSession(db,req,user,token);
  });
  setMemberCookies(res,token);
  return data;
}
function startSession(db,req,user,token){
  const now=Date.now();
  db.prepare("DELETE FROM member_sessions WHERE expires<=? OR token=?").run(now,sign("member:"+readCookie(req,"user")));
  db.prepare("INSERT INTO member_sessions VALUES(?,?,?)").run(sign("member:"+token),user.id,now+userTTL*1000);
  return {write:true,data:{user:sessionUser(db,user)}};
}
function setMemberCookies(res,token){
  res.setHeader("Set-Cookie",[cookie("",0),sessionCookie("user",token,userTTL),sessionCookie("online","1",userTTL,false),sessionCookie("challenge","",0),sessionCookie("return","",0)]);
}
function contactProfile(b){
  const profile={customerName:clean(b.name),customerPhone:clean(b.phone,22).replace(/\s/g,""),ruc:clean(b.ruc,11),customerAddress:clean(b.address)};
  check(!profile.ruc||/^(10|20)\d{9}$/.test(profile.ruc),400,"Verifica el RUC de 11 dígitos.");
  check(!profile.customerPhone||/^\+?\d{7,14}$/.test(profile.customerPhone),400,"Verifica el teléfono.");
  return profile;
}
const derivePassword=promisify(scrypt);
function countAttempt(db,key,max,now){
  const count=db.prepare("SELECT attempts FROM access_limits WHERE key=?").get(key);
  check(!count||count.attempts<max,429,"Demasiados intentos. Espera unos minutos y vuelve a intentarlo.");
  db.prepare(`INSERT INTO access_limits VALUES(?,?,1)
    ON CONFLICT(key) DO UPDATE SET attempts=attempts+1`).run(key,now+600000);
}
async function emailAccess(req,res,b){
  const register=b.action==="emailRegister";
  const email=clean(b.email,254).toLowerCase();
  check(/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(email) && !email.endsWith(".local"),400,"Escribe un correo válido.");
  check(typeof b.password==="string" && b.password.length>0 && b.password.length<=128,400,"Revisa la contraseña.");
  const password=b.password.normalize("NFC");
  check(!register||[...password].length>=15,400,"Usa al menos 15 caracteres para la contraseña.");
  const profile=register?contactProfile(b):null;
  const source=sign("access:"+b.action+":"+(req.headers["x-real-ip"]||req.socket?.remoteAddress||""));
  const key=sign("email:"+email);
  // Reservar el intento antes del trabajo costoso, incluso con solicitudes simultáneas.
  const stored=await transaction(db=>{
    db.prepare("DELETE FROM access_limits WHERE expires<=?").run(Date.now());
    countAttempt(db,source,register?6:30,Date.now());
    if(!register)countAttempt(db,key,10,Date.now());
    return {write:true,data:register?null:db.prepare("SELECT customer,salt,digest FROM password_accounts WHERE email=?").get(email)};
  });
  const salt=stored?.salt||randomBytes(16).toString("hex");
  const digest=await derivePassword(password,Buffer.from(salt,"hex"),64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
  const invalid="Correo o contraseña incorrectos. Si creaste tu cuenta con Google, continúa con Google.";
  check(register || (stored && timingSafeEqual(digest,Buffer.from(stored.digest,"hex"))),401,invalid);
  const token=randomUUID()+randomUUID();
  const data=await transaction(db=>{
    if(register){
      check(!db.prepare("SELECT 1 FROM customers WHERE email=?").get(email),409,
        "No se pudo registrar este correo. Prueba iniciar sesión con tu contraseña o con Google.");
      const id=randomUUID();
      db.prepare("INSERT INTO customers VALUES(?,?,?,?,?)").run(id,"local:"+id,email,"",JSON.stringify(profile));
      db.prepare("INSERT INTO password_accounts VALUES(?,?,?,?)").run(email,id,salt,digest.toString("hex"));
    }
    // Nunca vincular cuentas, historial ni permisos por coincidencia de correo.
    const user=db.prepare(`SELECT c.id,c.name,c.email,c.profile,c.subject FROM password_accounts p
      JOIN customers c ON c.id=p.customer WHERE p.email=? AND p.digest=? AND p.salt=?`).get(email,digest.toString("hex"),salt);
    check(user && (register || user.id===stored.customer),401,invalid);
    db.prepare("DELETE FROM access_limits WHERE key=?").run(key);
    return startSession(db,req,user,token);
  });
  setMemberCookies(res,token);
  return data;
}
// Las proformas son copias de los precios al emitirlas. Enviar el pedido vuelve a validar el catálogo.
function findQuote(db,customer,id){
  const row=db.prepare("SELECT record FROM quotes WHERE customer=? AND id=?").get(customer,clean(id,60));
  return row && JSON.parse(row.record);
}
function saveQuote(db,customer,b){
  const client=quoteClient(b);
  const prior=findQuote(db,customer,b.id);
  if(prior)return {data:{record:prior}};
  const now=Date.now();
  check(db.prepare("SELECT COUNT(*) n FROM quotes WHERE customer=? AND created>?").get(customer,now-600000).n<30,
    429,"Espera unos minutos antes de generar otra proforma.");
  const {items,total,changes}=pricedItems(db,b);
  const seq=db.prepare("INSERT INTO quotes(customer,id,created,record) VALUES(?,?,?,'')").run(customer,b.id,now).lastInsertRowid;
  const record={
    id:b.id,serial:"PF02-"+String(seq).padStart(6,"0"),issuedAt:new Date(now).toISOString(),
    customerName:client.name,customerPhone:client.phone,customerEmail:client.email,customerRuc:client.ruc,
    customerAddress:client.address,customerDepartment:client.department,customerDistrict:client.district,
    totalAmount:total/100,totalItems:items.reduce((sum,item)=>sum+item.qty,0),
    items:items.map(({code,name,qty,cents})=>{
      const product=changes[code]||products.get(code);
      return {code,name,qty,price:cents/100,originalPrice:Number(product.price),discountPct:product.discountPct,isPromotion:product.discountPct>0};
    })
  };
  db.prepare("UPDATE quotes SET record=? WHERE seq=?").run(JSON.stringify(record),seq);
  return {data:{record},write:true};
}
function messageText(value){
  check(typeof value==="string" && value.trim() && value.length<=2000 && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value),
    400,"Escribe un mensaje de hasta 2000 caracteres.");
  return value.trim();
}
function createInquiry(db,customer,b){
  const key=clean(b.request,60);
  check(/^[a-f0-9-]{36}$/.test(key));
  const previous=db.prepare("SELECT id FROM inquiries WHERE customer=? AND request=?").get(customer,key);
  if(previous)return {data:previous};
  const client={name:clean(b.name),phone:clean(b.phone,24).replace(/[\s()+-]/g,""),email:clean(b.email,254)};
  const subject=clean(b.subject,140),message=messageText(b.message);
  check(subject && client.name && /^\d{7,15}$/.test(client.phone),400,"Completa el asunto, el nombre y el teléfono.");
  const now=Date.now(), id="CO-"+randomUUID().slice(0,12).replace("-","").toUpperCase();
  check(db.prepare("SELECT COUNT(*) n FROM inquiries WHERE customer=? AND created>?").get(customer,now-600000).n<12,
    429,"Espera unos minutos antes de enviar otra consulta.");
  let attachment=null;
  if(b.quoteId){
    const quote=findQuote(db,customer,b.quoteId);
    check(quote,404,"Esta proforma ya no está disponible.");
    attachment=JSON.stringify({serial:quote.serial,total:quote.totalAmount,items:quote.items.map(({name,qty})=>({name,qty}))});
  }
  db.prepare(`INSERT INTO inquiries(id,customer,request,created,client,subject,message,attachment)
    VALUES(?,?,?,?,?,?,?,?)`).run(id,customer,key,now,JSON.stringify(client),subject,message,attachment);
  return {write:true,data:{id}};
}
function inbox(db){
  const inquiries=db.prepare("SELECT id,created,client,subject,message,attachment,reply,answered,revision FROM inquiries ORDER BY created DESC")
    .all().map(row=>({...row,client:JSON.parse(row.client),attachment:JSON.parse(row.attachment)}));
  return {data:{inquiries}};
}
function replyInquiry(db,b){
  check(Number.isInteger(b.revision));
  const result=db.prepare("UPDATE inquiries SET reply=?,answered=?,revision=revision+1 WHERE id=? AND revision=?")
    .run(messageText(b.reply),Date.now(),clean(b.id,30),b.revision);
  check(result.changes,409,"La consulta cambió. Actualiza la bandeja.");
  return {write:true,data:{ok:true}};
}
function memberHistory(db,customer,b){
  const before=b.before??Number.MAX_SAFE_INTEGER;
  check(Number.isSafeInteger(before)&&before>0);
  let rows;
  switch(b.kind){
    case "quotes":
      rows=db.prepare("SELECT seq AS cursor,record FROM quotes WHERE customer=? AND seq<? ORDER BY seq DESC LIMIT 11")
        .all(customer,before).map(({cursor,record})=>({cursor,...JSON.parse(record)}));
      break;
    case "inquiries":
      rows=db.prepare(`SELECT rowid AS cursor,id,created,subject,message,reply,answered,json_extract(attachment,'$.serial') AS serial
        FROM inquiries WHERE customer=? AND rowid<? ORDER BY rowid DESC LIMIT 11`).all(customer,before);
      break;
    case "orders":
      rows=db.prepare(`SELECT c.rowid AS cursor,o.id,o.status,o.total,o.created,o.items FROM orders o
        JOIN customer_orders c ON o.id=c.id WHERE c.customer=? AND c.rowid<? ORDER BY c.rowid DESC LIMIT 11`)
        .all(customer,before).map(o=>({...o,items:JSON.parse(o.items).map(({name,qty,cents})=>({name,qty,cents}))}));
      break;
    default:check(false);
  }
  return {data:{entries:rows.slice(0,10),next:rows.length>10?rows[9].cursor:null}};
}
function customerActivity(db,req,b){
  const customer=requireMember(db,req).id;
  check(customer===b.accountId,401,"Tu sesión cambió. Vuelve a ingresar para continuar.");
  switch(b.action){
    case "myHistory":return memberHistory(db,customer,b);
    case "saveQuote":return saveQuote(db,customer,b);
    case "getQuote":{
      const record=findQuote(db,customer,b.id);
      if(!record)return {data:{record:null}};
      const fingerprint=orderFingerprint(record.customerPhone,record.id,customer);
      const order=db.prepare("SELECT id FROM orders WHERE fingerprint=?").get(fingerprint);
      return {data:{record,orderId:order?.id}};
    }
    case "removeQuote":{
      const removed=db.prepare("DELETE FROM quotes WHERE customer=? AND id=?").run(customer,clean(b.id,60));
      return {data:{ok:true},write:!!removed.changes};
    }
    case "createInquiry":return createInquiry(db,customer,b);
  }
}
async function accountAction(req,res,b){
  switch(b.action){
    case "googleStart":{
      const client=await transaction(db=>({data:settings(db)}));
      if(!client)return {client:""};
      return {client,nonce:googleChallenge(req,res,b.redirect===true)};
    }
    case "emailRegister":case "emailLogin":return emailAccess(req,res,b);
    case "googleLogin":return googleLogin(req,res,b);
    case "customerExit":{
      const token=readCookie(req,"user");
      if(token)await transaction(db=>({write:db.prepare("DELETE FROM member_sessions WHERE token=?").run(sign("member:"+token)).changes>0}));
      res.setHeader("Set-Cookie",[sessionCookie("user","",0),sessionCookie("online","",0,false),cookie("",0)]);
      return {ok:true};
    }
    case "customerMe":return transaction(db=>{
      const user=member(db,req);
      return {data:{user:user?sessionUser(db,user):null}};
    });
    case "myHistory":case "saveQuote":case "getQuote":case "removeQuote":case "createInquiry":
      return transaction(db=>customerActivity(db,req,b));
    case "myOrders":return transaction(db=>{
      const user=requireMember(db,req);
      const orders=db.prepare(`SELECT o.id,o.status,o.total,o.created,o.items FROM orders o
        JOIN customer_orders c ON o.id=c.id WHERE c.customer=? ORDER BY o.created DESC LIMIT 100`)
        .all(user.id).map(o=>({...o,items:JSON.parse(o.items).map(({name,qty,cents})=>({name,qty,cents}))}));
      return {data:{orders}};
    });
    case "saveProfile":return transaction(db=>{
      const user=requireMember(db,req);
      check(!b.accountId||user.id===b.accountId,401,"Tu sesión cambió. Recarga la página.");
      const profile=contactProfile(b);
      db.prepare("UPDATE customers SET profile=? WHERE id=?").run(JSON.stringify(profile),user.id);
      return {write:true,data:{profile}};
    });
    default:return null;
  }
}

// Esta ruta de formulario solo procesa el retorno de Google. No despacha
// acciones de la API JSON ni acepta un destino de redirección del cliente.
async function googleReturn(req,res){
  let result="error";
  try{
    const form=typeof req.body==="string"?Object.fromEntries(new URLSearchParams(req.body)):req.body;
    const csrf=(req.headers.cookie||"").split(/;\s*/).find(c=>c.startsWith("g_csrf_token="))?.slice("g_csrf_token=".length);
    check(csrf && typeof form?.g_csrf_token==="string" && form.g_csrf_token.length<1024 &&
      equal(csrf,form.g_csrf_token),403);
    const {user}=await googleLogin(req,res,{credential:form.credential},"return");
    result=user.admin?"admin":"listo";
  }catch(error){
    if(error.publicStatus===401||error.publicStatus===403)result="caducado";
    console.warn("googleReturn",error.publicStatus||503);
  }
  res.setHeader("Location",result==="admin"?"/gestion.html":"/login.html?google="+result);
  return res.status(303).end();
}
// La foto se guarda separada de SQLite y se sirve como una imagen de catálogo.
async function savePhoto(req,b){
  await transaction(db=>{
    const actor=staffMember(db,member(db,req));
    check(["admin","owner"].includes(actor?.role),401,"Acceso de administración requerido.");
    return {};
  });
  check(typeof b.image==="string" && b.image.length<=550000 &&
    /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(b.image),400,"Imagen WebP no válida.");
  const bytes=Buffer.from(b.image.split(",")[1],"base64");
  check(bytes.length>=20 && bytes.toString("latin1",0,4)==="RIFF" && bytes.readUInt32LE(4)===bytes.length-8 &&
    bytes.toString("latin1",8,12)==="WEBP" && ["VP8 ","VP8L","VP8X"].includes(bytes.toString("latin1",12,16)),
    400,"El formato de la imagen es incorrecto.");
  const id=randomUUID();
  await put("catalogo/"+id+".webp",bytes,{access:"private",addRandomSuffix:false,contentType:"image/webp"});
  return {url:"https://"+req.headers.host+"/api/gestion?photo="+id};
}
export default async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  try {
    check(secret?.length>=24 && process.env.BLOB_READ_WRITE_TOKEN,503,"El servicio comercial aún no está configurado.");
    if(req.method==="GET" && req.query?.photo){
      const id=req.query.photo;
      check(typeof id==="string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id),404);
      const photo=await get("catalogo/"+id+".webp",{access:"private"});
      check(photo?.statusCode===200,404,"Imagen no encontrada.");
      res.setHeader("Content-Type","image/webp");
      res.setHeader("Cache-Control","public, max-age=31536000, immutable");
      return res.status(200).end(Buffer.from(await new Response(photo.stream).arrayBuffer()));
    }
    if(req.method==="GET" && req.query?.catalog==="1"){
      return res.status(200).json(await transaction(db=>{
        const prices=patches(db);
        for(const [code,product] of Object.entries(prices)){
          delete product.revision;
          if(!product.active && product.categoryKey)delete prices[code];
        }
        return {data:prices};
      }));
    }
    check(req.method==="POST",405);
    if(/^application\/x-www-form-urlencoded\b/i.test(req.headers["content-type"]||"")){
      return await googleReturn(req,res);
    }
    check(req.headers.origin==="https://"+req.headers.host && /^application\/json\b/i.test(req.headers["content-type"]||""),403,"Origen no autorizado.");
    const b=req.body;
    if(b?.action==="savePhoto")return res.status(200).json(await savePhoto(req,b));
    check(b && typeof b.action==="string" && JSON.stringify(b).length<120000);
    const customer=await accountAction(req,res,b);
    if(customer)return res.status(200).json(customer);
    if(b.action==="login"){
      check(!googleOnly,403,"Ingresa con la cuenta de Google autorizada.");
      const key=sign("admin:"+(req.headers["x-real-ip"]||req.socket?.remoteAddress||""));
      const valid=typeof b.password==="string" && equal(secret,b.password);
      await transaction(db=>{
        db.prepare("DELETE FROM access_limits WHERE expires<=?").run(Date.now());
        countAttempt(db,key,8,Date.now());
        if(valid)db.prepare("DELETE FROM access_limits WHERE key=?").run(key);
        return {write:true};
      });
      check(valid,401,"La clave de gestión no es válida.");
      const until=Date.now()+8*3600000;
      res.setHeader("Set-Cookie",cookie(until+"."+sign("session:"+until),28800));
      return res.status(200).json({ok:true});
    }
    if(b.action==="logout"){
      res.setHeader("Set-Cookie",cookie("",0));
      return res.status(200).json({ok:true});
    }
    if(b.action==="validateQuote"){
      return res.status(200).json(await transaction(db=>{
        pricedItems(db,b);
        return {data:{ok:true}};
      }));
    }
    if(b.action==="submit"){
      const source=sign("ip:"+(req.headers["x-real-ip"]||req.socket?.remoteAddress||""));
      return res.status(200).json(await transaction(db=>submit(db,b,source,req)));
    }
    return res.status(200).json(await transaction(db=>workplace(db,b,req)));
  } catch(error){
    if(req.body?.action==="googleLogin")console.warn("googleLogin",error.publicStatus||503);
    if(!error.publicStatus) console.error("gestion",error.name,error.code);
    return res.status(error.publicStatus||503).json({error:error.publicStatus?error.message:"No se pudo conectar con la base de datos. Vuelve a intentarlo."});
  }
}
