(() => {
  const $=id=>document.getElementById(id);
  const money=n=>"S/ "+(n/100).toLocaleString("es-PE",{minimumFractionDigits:2,maximumFractionDigits:2});
  const date=n=>new Date(n).toLocaleString("es-PE",{timeZone:"America/Lima",dateStyle:"medium",timeStyle:"short"});
  const normalize=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const status=["Nuevo","Confirmado","En preparación","En reparto","Entregado","Cancelado"];
  let tab=location.hash==="#google"?"google":location.hash==="#consultas"?"inquiries":"orders",rows=[],page=0,selection=null,version=0;
  function node(tag,text,css){
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    if(css)el.className=css;
    return el;
  }
  function login(){
    ++version;
    rows=[];selection=null;
    $("details").close();
    for(const id of ["fields","stats","list","query","message","count","caption"]) $(id).replaceChildren();
    $("query").value="";page=0;$("filter").replaceChildren();
    $("panel").hidden=$("logout").hidden=true;
    $("connectInfo").hidden=tab!=="google";
    $("generalInfo").hidden=tab==="google";
    $("client").value="";
    $("login").hidden=false;
    $("key").focus();
  }
  async function api(action,fields={}){
    const res=await fetch("/api/gestion",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...fields})});
    if(res.status===401)login();
    const data=await res.json().catch(()=>({error:"Servicio no disponible."}));
    if(!res.ok||data.error)throw Error(data.error||"Vuelve a intentarlo.");
    return data;
  }
  function stats(){
    const metrics=tab==="inquiries"?[
      ["Consultas",rows.length],["Por responder",rows.filter(o=>!o.answered).length],
      ["Respondidas",rows.filter(o=>o.answered).length],["Con proforma",rows.filter(o=>o.attachment).length]
    ]:tab==="orders"?[
      ["Por atender",rows.filter(o=>o.status==="Nuevo").length],
      ["En curso",rows.filter(o=>status.slice(1,4).includes(o.status)).length],
      ["Entregados",rows.filter(o=>o.status==="Entregado").length],
      ["Importe entregado",money(rows.reduce((sum,o)=>sum+(o.status==="Entregado"?o.total:0),0))]
    ]:[
      ["Productos",rows.length],["Visibles",rows.filter(o=>o.active&&+o.price>0).length],
      ["Sin precio",rows.filter(o=>+o.price===0).length],["Sin foto",rows.filter(o=>!o.image).length]
    ];
    $("stats").replaceChildren(...metrics.map(([label,value])=>{
      const card=node("section");card.append(node("span",label),node("strong",value));return card;
    }));
  }
  function render(){
    const orders=tab==="orders",filter=$("filter").value;
    const query=normalize($("query").value.trim());
    const result=rows.filter(o=>{
      if(tab==="inquiries"){
        return (!filter || filter===o.status) && normalize([o.id,o.subject,o.message,o.attachment?.serial,...Object.values(o.client)].join(" ")).includes(query);
      }
      if(orders && filter && filter!==o.status)return false;
      if(!orders && filter && !({"Sin precio":+o.price===0,"Sin foto":!o.image,"Retirados":!o.active,"En oferta":o.discountPct>0})[filter])return false;
      const text=orders?[o.id,...Object.values(o.client),...o.items.map(i=>i.name)]:[o.name,o.code];
      return normalize(text.join(" ")).includes(query);
    });
    const size=16;
    page=Math.min(page,Math.max(0,Math.ceil(result.length/size)-1));
    const start=page*size;
    $("prev").disabled=page===0;
    $("next").disabled=start+size>=result.length;
    $("count").textContent=result.length?`${start+1}–${Math.min(start+size,result.length)} de ${result.length}`:"Sin resultados";
    const list=$("list");list.replaceChildren();
    if(!result.length) {
      const empty=node("div",null,"empty");
      const initial=(orders||tab==="inquiries")&&!rows.length;
      empty.append(node("h2",initial?(orders?"Aún no hay pedidos":"Aún no hay consultas"):"Sin coincidencias"),node("p",initial?(orders?"Los pedidos enviados desde la proforma aparecerán aquí.":"Aquí aparecerán las consultas enviadas desde las cuentas de clientes."):"Prueba otra búsqueda o cambia el filtro."));
      list.append(empty);
    }
    for(const o of result.slice(start,start+size)){
      const btn=node("button",null,"row");
      const title=node("span");
      if(tab==="inquiries"){
        title.append(node("b",o.subject),node("span",o.client.name+" · "+date(o.created)));
        btn.append(title,node("span",o.status,"pill "+(o.answered?"":"fresh")),node("b",o.id),node("span","›"));
        btn.onclick=()=>detail(o);
        list.append(btn);
        continue;
      }
      title.append(node("b",orders?o.client.name:o.name),node("span",orders?o.id+"  ·  "+date(o.created):o.code+"  ·  "+(o.image?"Con foto":"Foto pendiente")));
      const state=orders?o.status:!+o.price?"Sin precio":!o.active?"Retirado":o.discountPct?"−"+o.discountPct+"%":"Visible";
      btn.append(title,node("span",state,"pill "+(state==="Nuevo"?"fresh":"")),
        node("b",money(orders?o.total:Math.round(Math.round(o.price*100)*(100-o.discountPct)/100))),node("span","›"));
      btn.onclick=()=>detail(o);
      list.append(btn);
    }
  }
  let previous="";
  function showConfiguration(client){
    previous=client;
    $("client").value=client;
    $("googleState").textContent=client?"ID CONFIGURADO":"PENDIENTE DE VINCULAR";
    $("googleActions").hidden=!client;
    $("googleMessage").textContent="";
  }
  async function configure(client){
    if(previous && previous!==client && !confirm("El cambio cerrará las sesiones de los clientes. ¿Continuar?"))return;
    $("connectGoogle").disabled=$("disconnect").disabled=true;
    try{
      const result=await api("googleConfigure",{client,previous});
      showConfiguration(result.client);
      $("googleMessage").textContent=client?"ID guardado. Prueba el acceso con tu cuenta de Google.":"Acceso con Google desactivado.";
    }catch(error){$("googleMessage").textContent=error.message}
    finally{$("connectGoogle").disabled=$("disconnect").disabled=false}
  }
  $("googleForm").onsubmit=e=>{e.preventDefault();configure($("client").value.trim())};
  $("disconnect").onclick=()=>configure("");
  $("copyOrigin").onclick=async()=>{
    try{await navigator.clipboard.writeText($("origin").textContent);$("copyOrigin").textContent="Copiado"}
    catch{window.getSelection().selectAllChildren($("origin"))}
  };
  $("googleTab").onclick=()=>refresh("google");
  async function refresh(next=tab){
    const ticket=++version;
    $("message").textContent="Actualizando…";
    try{
      let data;
      if(next==="google")data=await api("googleSettings");
      else if(next==="inquiries")data=(await api("inquiries")).inquiries.map(o=>({...o,status:o.answered?"Respondida":"Recibida"}));
      else if(next==="orders")data=(await api("orders")).orders;
      else{
        const [changes,base]=await Promise.all([api("catalog"),fetch("catalogo_exportado.json").then(r=>r.json())]);
        data=Object.values(base).flatMap(group=>group.items.map(o=>({...o,revision:0,...changes[o.code]})));
      }
      if(ticket!==version)return;
      history.replaceState(null,"",next==="google"?"#google":next==="inquiries"?"#consultas":location.pathname);
      $("setup").hidden=next!=="google";
      $("work").hidden=next==="google";
      $("googleTab").setAttribute("aria-pressed",String(next==="google"));
      if(next==="google"){
        showConfiguration(data.client);
        data=[];
      }else if(next!==tab || !$("filter").length){
        page=0;$("query").value="";
        const orders=next==="orders",inquiries=next==="inquiries";
        $("filter").replaceChildren(new Option(orders||inquiries?"Todos los estados":"Todos los productos",""),
          ...(inquiries?["Recibida","Respondida"]:orders?status:["Sin precio","Sin foto","Retirados","En oferta"]).map(s=>new Option(s,s)));
        $("query").placeholder=inquiries?"Buscar por consulta, cliente o proforma":orders?"Buscar por pedido, cliente, teléfono o producto":"Buscar por producto o código";
      }
      rows=data;tab=next;
      for(const id of ["orders","inquiries","catalog"]) $(id).setAttribute("aria-pressed",String(id===tab));
      $("login").hidden=true;
      $("panel").hidden=$("logout").hidden=false;
      $("message").textContent="";
      if(next!=='google'){stats();render()}
    } catch(err) {
      if(ticket===version){
        $("message").textContent="No se pudo actualizar. "+err.message;
        if($("panel").hidden){login();$("loginError").textContent=err.message;}
      }
    }
  }
  function detail(o){
    selection=o;
    const box=$("fields");
    box.replaceChildren();
    $("feedback").textContent="";
    function field(label,control,id){
      const wrap=node("label",label);
      control.id=id;wrap.append(control);box.append(wrap);
      return control;
    }
    $("save").textContent=tab==="inquiries"?(o.answered?"Actualizar respuesta":"Publicar respuesta"):"Guardar cambios";
    if(tab==="inquiries"){
      $("caption").textContent=o.id;
      box.append(node("h3",o.subject),node("p",date(o.created)),node("b",o.client.name),
        node("p",[o.client.phone,o.client.email].filter(Boolean).join(" · ")),node("p",o.message,"inquiryText"));
      if(o.attachment){
        box.append(node("h3",o.attachment.serial+" · "+money(Math.round(o.attachment.total*100))));
        for(const i of o.attachment.items)box.append(node("p",i.qty+" × "+i.name));
      }
      const reply=field("Respuesta visible en la cuenta del cliente",node("textarea"),"reply");
      Object.assign(reply,{maxLength:2000,required:true,value:o.reply});
      if(o.answered)box.append(node("p","Última respuesta · "+date(o.answered)));
    }else if(tab==="orders"){
      const c=o.client;
      $("caption").textContent=o.id;
      box.append(node("h3",c.name),node("p",[c.ruc&&"RUC "+c.ruc,c.email,c.department,c.district,c.address].filter(Boolean).join(" · ")));
      const tel=node("a",c.phone);tel.href="tel:"+c.phone;
      const wa=node("a","Coordinar por WhatsApp ↗");
      wa.href="https://wa.me/"+(c.phone.length===9?"51":"")+c.phone+"?text="+encodeURIComponent("Hola, te escribimos de Eureka Clean por el pedido "+o.id+".");
      wa.target="_blank";wa.rel="noopener noreferrer";
      box.append(tel,wa);
      for(const item of o.items){
        const line=node("div",null,"item");
        line.append(node("span",item.qty+" × "+item.name),node("b",money(item.cents*item.qty)));box.append(line);
      }
      box.append(node("h3","Total "+money(o.total)));
      for(const [label,time] of o.log) box.append(node("p",date(time)+" · "+label));
      const select=field("Estado del pedido",node("select"),"state");
      for(const s of [o.status,...o.next])select.add(new Option(s,s));
      select.disabled=!o.next.length;
      const notes=field("Notas internas",node("textarea"),"notes");notes.maxLength=800;notes.value=o.notes;
    }else{
      $("caption").textContent=o.code;
      box.append(node("h3",o.name),node("p","Estos cambios se publican en la tienda. El catálogo puede tardar unos segundos en actualizarse."));
      const price=field("Precio base en soles",node("input"),"price");
      Object.assign(price,{type:"number",step:"0.01",min:0,required:true,value:o.price});
      const discount=field("Descuento (%)",node("input"),"discount");
      Object.assign(discount,{type:"number",min:0,max:90,required:true,value:o.discountPct});
      const photo=field("Foto del producto (URL HTTPS)",node("input"),"photo");
      const local=o.image.startsWith("img/productos/");
      Object.assign(photo,{type:"url",maxLength:600,value:local?new URL(o.image,location.href).href:o.image,placeholder:"https://…"});
      const preview=node("img",null,"preview");preview.alt="Vista previa de la foto";
      preview.referrerPolicy="no-referrer";preview.hidden=true;
      preview.onload=()=>preview.hidden=false;
      preview.onerror=()=>preview.hidden=true;
      box.append(preview);
      photo.onchange=()=>{
        preview.hidden=true;
        if(photo.value.startsWith("https://"))preview.src=photo.value;
      };
      photo.onchange();
      const select=field("Publicación",node("select"),"visible");
      select.add(new Option("Visible con precio válido","1"));select.add(new Option("Retirado","0"));
      select.value=o.active?"1":"0";
    }
    $("details").showModal();
  }
  $("edit").onsubmit=async e=>{
    e.preventDefault();
    const o=selection;
    $("save").disabled=true;
    try{
      if(tab==="inquiries"){
        await api("replyInquiry",{id:o.id,revision:o.revision,reply:$("reply").value});
      }else if(tab==="orders"){
        const state=$("state").value;
        if(state!==o.status && ["Cancelado","Entregado"].includes(state) && !confirm("Marcar como "+state+". El estado quedará cerrado. ¿Continuar?"))return;
        await api("update",{id:o.id,revision:o.revision,status:state,notes:$("notes").value});
      }else{
        await api("product",{code:o.code,revision:o.revision,price:+$("price").value,discountPct:+$("discount").value,image:$("photo").value,active:$("visible").value==="1"});
      }
      $("details").close();await refresh();
    }catch(err){$("feedback").textContent=err.message}
    finally{$("save").disabled=false}
  };
  $("close").onclick=()=>$("details").close();
  $("login").onsubmit=async e=>{
    e.preventDefault();
    $("loginError").textContent="";
    try{await api("login",{password:$("key").value});await refresh()}
    catch(err){$("loginError").textContent=err.message}
    finally{$("key").value=""}
  };
  $("logout").onclick=async()=>{
    try{await api("logout");login()}
    catch{$("message").textContent="No se pudo cerrar sesión. Vuelve a intentarlo."}
  };
  $("query").oninput=$("filter").onchange=()=>{page=0;render()};
  $("prev").onclick=()=>{page--;render()};
  $("next").onclick=()=>{page++;render()};
  for(const id of ["orders","inquiries","catalog"])$(id).onclick=()=>refresh(id);
  $("reload").onclick=()=>refresh();
  window.addEventListener("pageshow",e=>{if(e.persisted){login();refresh()}});
  refresh();
})();
