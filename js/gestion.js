(() => {
  const $=id=>document.getElementById(id);
  const money=n=>"S/ "+(n/100).toLocaleString("es-PE",{minimumFractionDigits:2,maximumFractionDigits:2});
  const date=n=>new Date(n).toLocaleString("es-PE",{timeZone:"America/Lima",dateStyle:"medium",timeStyle:"short"});
  const normalize=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const status=["Nuevo","Atendido","En preparación","Enviado","Entregado","Cancelado","Confirmado","En reparto"];
  let access={admin:false,name:""};
  const latest=o=>o.log.filter(entry=>entry[2]).at(-1)?.[2]||"";
  let tab=location.hash==="#equipo"?"team":location.hash==="#google"?"google":location.hash==="#consultas"?"inquiries":"orders",rows=[],page=0,selection=null,version=0;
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
    $("loginError").textContent="";
    $("privateEntry").open=["google","team","catalog"].includes(tab);
    $("roster").replaceChildren();
    $("teamForm").reset();
    $("teamFeedback").textContent="";
    $("key").value="";
    $("sessionLabel").textContent="";
    access={admin:false,name:""};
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
      ["Atendidos",rows.filter(o=>["Atendido","Confirmado","En preparación"].includes(o.status)).length],
      ["Enviados",rows.filter(o=>["Enviado","En reparto"].includes(o.status)).length],
      ["Entregados",rows.filter(o=>o.status==="Entregado").length]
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
      const text=orders?[o.id,o.serial,...Object.values(o.client),...o.log.map(i=>i[2]),...o.items.map(i=>i.name+" "+i.code)]:[o.name,o.code];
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
      if(orders){
        btn.classList.add("orderRow");
        title.append(node("b",o.client.name),node("span",o.id+" · "+date(o.created)));
        const summary=node("span",null,"summary"),state=node("span");
        const style=o.status==="Nuevo"?"fresh":o.status==="Cancelado"?"canceled":["Enviado","En reparto"].includes(o.status)?"shipped":"";
        const units=o.items.reduce((n,i)=>n+i.qty,0);
        summary.append(node("b",o.items[0].name),node("span",(o.items.length>1?"y "+(o.items.length-1)+" más · ":"")+units+" unid. · "+o.serial));
        state.append(node("span",o.status,"pill "+style),node("span",latest(o)||(o.status==="Nuevo"?"Sin atender":"")));
        btn.append(title,summary,state,node("b",money(o.total)),node("span","›"));
      }else{
        title.append(node("b",o.name),node("span",o.code+"  ·  "+(o.image?"Con foto":"Foto pendiente")));
        const state=!+o.price?"Sin precio":!o.active?"Retirado":o.discountPct?"−"+o.discountPct+"%":"Visible";
        btn.append(title,node("span",state,"pill"),node("b",money(Math.round(Math.round(o.price*100)*(100-o.discountPct)/100))),node("span","›"));
      }
      btn.onclick=()=>detail(o);
      list.append(btn);
    }
  }
  function roster(team){
    const list=$("roster");
    list.replaceChildren();
    if(!team.length)list.append(node("p","Aún no has autorizado a nadie."));
    for(const person of team){
      const row=node("div",null,"item"),info=node("div"),remove=node("button","Retirar acceso");
      info.append(node("b",person.name),node("p",person.email));
      remove.onclick=async()=>{
        if(!confirm("¿Retirar el acceso a "+person.email+"?"))return;
        try{
          roster((await api("removeAccess",{customer:person.customer})).team);
          $("teamFeedback").textContent="Acceso retirado.";
        }catch(err){$("teamFeedback").textContent=err.message}
      };
      row.append(info,remove);list.append(row);
    }
  }
  $("teamForm").onsubmit=async e=>{
    e.preventDefault();
    const email=$("agentEmail").value.trim(),name=$("agentName").value.trim();
    if(!confirm("¿Autorizar a "+name+" ("+email+") a ver y gestionar pedidos y consultas?"))return;
    try{
      roster((await api("grantAccess",{name,email})).team);
      $("teamFeedback").textContent="Acceso autorizado. Ya puede ingresar con Google.";
      $("teamForm").reset();
    }catch(err){$("teamFeedback").textContent=err.message}
  };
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
      let data,rights={admin:true,name:access.name};
      if(next==="google")data=await api("googleSettings");
      else if(next==="team")data=(await api("team")).team;
      else if(next==="inquiries"||next==="orders"){
        const result=await api(next);
        rights=result.access;
        data=next==="orders"?result.orders:result.inquiries.map(o=>({...o,status:o.answered?"Respondida":"Recibida"}));
      }else{
        const [changes,base]=await Promise.all([api("catalog"),fetch("catalogo_exportado.json").then(r=>r.json())]);
        data=Object.values(base).flatMap(group=>group.items.map(o=>({...o,revision:0,...changes[o.code]})));
      }
      if(ticket!==version)return;
      access=rights;
      $("sessionLabel").textContent=(access.admin?"ADMINISTRACIÓN":"EQUIPO COMERCIAL")+(access.name?" · "+access.name:"");
      for(const id of ["googleTab","catalog","team"])$(id).hidden=!access.admin;
      history.replaceState(null,"",next==="team"?"#equipo":next==="google"?"#google":next==="inquiries"?"#consultas":location.pathname);
      $("setup").hidden=next!=="google";
      $("members").hidden=next!=="team";
      $("work").hidden=next==="google"||next==="team";
      $("googleTab").setAttribute("aria-pressed",String(next==="google"));
      if(next==="team"){
        roster(data);
        data=[];
      }else if(next==="google"){
        showConfiguration(data.client);
        data=[];
      }else if(next!==tab || !$("filter").length){
        page=0;$("query").value="";
        const orders=next==="orders",inquiries=next==="inquiries";
        $("filter").replaceChildren(new Option(orders||inquiries?"Todos los estados":"Todos los productos",""),
          ...(inquiries?["Recibida","Respondida"]:orders?status:["Sin precio","Sin foto","Retirados","En oferta"]).map(s=>new Option(s,s)));
        $("query").placeholder=inquiries?"Buscar por consulta, cliente o proforma":orders?"Buscar pedido, proforma, cliente, producto o responsable":"Buscar por producto o código";
      }
      rows=data;tab=next;
      for(const id of ["orders","inquiries","catalog","team"]) $(id).setAttribute("aria-pressed",String(id===tab));
      $("login").hidden=true;
      $("panel").hidden=$("logout").hidden=false;
      $("message").textContent="";
      if(!$('work').hidden){stats();render()}
    } catch(err) {
      if(ticket===version){
        $("message").textContent="No se pudo actualizar. "+err.message;
        if($("panel").hidden){login();$("loginError").textContent=err.message;}
      }
    }
  }
  function detail(o){
    selection=o;
    $("details").classList.toggle("orderDetail",tab==="orders");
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
      const head=node("section",null,"orderHead"),top=node("div",null,"line");
      const pdf=node("button","Descargar proforma PDF");
      pdf.type="button";
      pdf.onclick=()=>{
        try{window.downloadOrderPdf(o)}
        catch{$("feedback").textContent="No se pudo generar el PDF. Vuelve a intentarlo."}
      };
      top.append(node("h3",c.name),pdf);
      head.append(top,node("p","Proforma "+o.serial+" · "+date(o.issued)),
        node("p",[c.ruc&&"RUC "+c.ruc,c.email,c.department,c.district,c.address].filter(Boolean).join(" · ")));
      const tel=node("a",c.phone);tel.href="tel:"+c.phone;
      const wa=node("a","Coordinar por WhatsApp ↗");
      wa.href="https://wa.me/"+(c.phone.length===9?"51":"")+c.phone+"?text="+encodeURIComponent("Hola, te escribimos de Eureka Clean por el pedido "+o.id+".");
      wa.target="_blank";wa.rel="noopener noreferrer";
      head.append(tel,wa);
      const sheet=node("section",null,"orderSheet");
      sheet.append(node("h3","Productos seleccionados"));
      for(const item of o.items){
        const line=node("div",null,"item"),product=node("span");
        product.append(node("strong",item.name),node("p",item.code+" · "+item.qty+" × "+money(item.cents)));
        line.append(product,node("b",money(item.cents*item.qty)));sheet.append(line);
      }
      const sum=node("div",null,"line");
      sum.append(node("strong","Total del pedido"),node("b",money(o.total)));sheet.append(sum);
      const handling=node("section",null,"handling");
      handling.append(node("h3","Seguimiento"));
      for(const [label,time,who,account] of o.log){
        const event=node("div",null,"event");
        event.append(node("b",label+(who?" · "+who:"")),node("p",date(time)+(who?(account?" · Equipo":" · Registro manual"):"")));
        handling.append(event);
      }
      box.append(head,sheet,handling);
      const select=field("Estado del pedido",node("select"),"state");
      handling.append(select.parentElement);
      for(const s of [o.status,...o.next])select.add(new Option(s,s));
      select.disabled=!o.next.length;
      const who=field("Responsable del cambio",node("input"),"operator");
      Object.assign(who,{value:access.name,maxLength:70,minLength:2,readOnly:!!access.name,placeholder:"Nombre y apellido"});
      handling.append(who.parentElement);
      const quick=node("div",null,"line");
      for(const target of ["Atendido","Enviado","Entregado"].filter(s=>o.next.includes(s))){
        const choice=node("button","Marcar como "+target.toLowerCase());
        choice.type="button";
        choice.onclick=()=>{
          select.value=target;select.onchange();
          if(!who.value)who.focus();
          else $("save").focus();
        };
        quick.append(choice);
      }
      if(quick.childElementCount)handling.insertBefore(quick,select.parentElement);
      select.onchange=()=>{
        for(const choice of quick.children)choice.setAttribute("aria-pressed",String(choice.textContent==="Marcar como "+select.value.toLowerCase()));
        who.parentElement.hidden=select.value===o.status;
        who.required=!who.parentElement.hidden;
        $("save").textContent=select.value===o.status?"Guardar notas":"Guardar estado · "+select.value;
      };
      select.onchange();
      const notes=field("Notas internas",node("textarea"),"notes");notes.maxLength=800;notes.value=o.notes;
      handling.append(notes.parentElement);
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
    $("details").scrollTop=0;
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
        await api("update",{id:o.id,revision:o.revision,status:state,operator:$("operator").value.trim(),notes:$("notes").value});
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
    catch(err){$("privateEntry").open=true;$("loginError").textContent=err.message}
    finally{$("key").value=""}
  };
  $("logout").onclick=async()=>{
    try{
      if(access.name){
        await api("customerExit");
        try{localStorage.setItem("ec.accountChange",String(Date.now()))}catch{}
      }
      await api("logout");login();
    }
    catch{$("message").textContent="No se pudo cerrar sesión. Vuelve a intentarlo."}
  };
  $("query").oninput=$("filter").onchange=()=>{page=0;render()};
  $("prev").onclick=()=>{page--;render()};
  $("next").onclick=()=>{page++;render()};
  for(const id of ["orders","inquiries","catalog","team"])$(id).onclick=()=>refresh(id);
  $("reload").onclick=()=>refresh();
  window.addEventListener("pageshow",e=>{if(e.persisted){login();refresh()}});
  refresh();
})();
