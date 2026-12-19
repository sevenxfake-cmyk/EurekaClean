// PDF A4 creado localmente a partir del pedido recibido. Sin datos del equipo ni notas internas.
(() => {
  const ink="0.06 0.19 0.17",green="0.00 0.40 0.30",muted="0.32 0.41 0.39";
  const amount=cents=>"S/ "+(cents/100).toLocaleString("es-PE",{minimumFractionDigits:2,maximumFractionDigits:2});
  // Las cadenas se escriben como hexadecimales para separar texto de operadores de PDF.
  const plain=value=>String(value).normalize("NFC").replace(/\s+/g," ").replace(/[–—]/g,"-")
    .replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[^\x20-\x7e\xa0-\xff]/gu,"?");
  const hex=value=>Array.from(plain(value),c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("");
  const ctx=document.createElement("canvas").getContext("2d");
  function width(value,size,bold){
    ctx.font=(bold?"bold ":"")+size+"px Arial, sans-serif";
    return ctx.measureText(plain(value)).width;
  }
  function wrap(value,max,size){
    const result=[];
    let line="";
    for(let word of plain(value).trim().split(" ")){
      if(line && width(line+" "+word,size)>max){result.push(line);line=""}
      while(width(word,size)>max){
        let n=word.length-1;
        while(n>1 && width(word.slice(0,n),size)>max)n--;
        result.push(word.slice(0,n));word=word.slice(n);
      }
      line+=(line?" ":"")+word;
    }
    if(line)result.push(line);
    return result;
  }
  function serialize(pages){
    // Solo ASCII en los flujos, así los desplazamientos coinciden con los bytes del archivo.
    const objects=["<< /Type /Catalog /Pages 2 0 R >>",
      `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>5+2*i+" 0 R").join(" ")}] >>`,
      ...["Helvetica","Helvetica-Bold"].map(name=>`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`)];
    for(const stream of pages){
      objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objects.length+2} 0 R >>`,
        `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    }
    let pdf="%PDF-1.4\n",index="0000000000 65535 f \n";
    objects.forEach((obj,i)=>{
      index+=String(pdf.length).padStart(10,"0")+" 00000 n \n";
      pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;
    });
    const start=pdf.length;
    pdf+=`xref\n0 ${objects.length+1}\n${index}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
    return new Blob([pdf],{type:"application/pdf"});
  }
  window.downloadOrderPdf=o=>{
    let stream="",y=0;
    const pages=[];
    function text(x,top,value,size=10,bold=false,color=ink,right=false,max=520){
      const w=width(value,size,bold);
      if(w>max)size*=max/w;
      if(right)x-=width(value,size,bold);
      stream+=`BT /F${bold?2:1} ${size.toFixed(2)} Tf ${color} rg ${x.toFixed(2)} ${842-top} Td <${hex(value)}> Tj ET\n`;
    }
    function rect(x,top,w,h,color){
      stream+=`${color} rg ${x} ${842-top-h} ${w} ${h} re f\n`;
    }
    const c=o.client;
    function header(){
      stream="";
      rect(0,0,595,6,green);
      text(36,49,"EurekaClean",23,true,green);
      text(36,69,"EUREKACLEAN S.A.C.   ·   RUC 20614833140",9,true);
      text(36,85,"Lima, Perú   ·   +51 981 292 376   ·   eurekaverdeweb@gmail.com",9,false,muted);
      text(559,34,"PROFORMA",10,true,green,true);
      text(559,55,o.serial,17,true,ink,true);
      text(559,72,"Pedido "+o.id,9,true,ink,true);
      text(559,86,new Date(o.issued).toLocaleString("es-PE",{timeZone:"America/Lima"}),9,false,muted,true);
      y=115;
      if(!pages.length){
        text(36,y,"CLIENTE",9,true,green);y+=18;
        for(const value of [c.name,[c.ruc&&"RUC "+c.ruc,c.phone,c.email].filter(Boolean).join("  ·  "),
          [c.address,c.district,c.department].filter(Boolean).join(", ")]){
          for(const line of wrap(value,503,10)){text(36,y,line);y+=14}
        }
        y+=6;
      }
      rect(36,y,523,26,green);
      for(const [x,label] of [[45,"Descripción"],[339,"Cant."],[439,"P. unitario"],[550,"Importe"]])
        text(x,y+17,label,9,true,"1 1 1",x!==45);
      y+=46;
    }
    function finish(){
      rect(36,781,523,1,"0.82 0.88 0.86");
      text(36,801,"Proforma referencial. No constituye comprobante de pago.",9,false,muted);
      text(559,801,"Página "+(pages.length+1),9,true,green,true);
      pages.push(stream);
    }
    header();
    for(const item of o.items){
      const lines=wrap(item.name,244,9);
      const height=lines.length*13+15;
      if(y+height>766){finish();header()}
      lines.forEach((line,i)=>text(45,y+i*13,line,9));
      text(339,y,item.qty,9,false,ink,true);
      text(439,y,amount(item.cents),9,false,ink,true,88);
      text(550,y,amount(item.qty*item.cents),9,true,ink,true,103);
      y+=height;
      rect(36,y-17,523,0.6,"0.86 0.9 0.89");
    }
    if(y+82>768){finish();header()}
    const base=Math.round(o.total/1.18);
    text(355,y,"Op. gravada",10,false,muted);text(550,y,amount(base),10,false,ink,true);
    text(355,y+20,"IGV (18 %)",10,false,muted);text(550,y+20,amount(o.total-base),10,false,ink,true);
    rect(342,y+33,217,34,"0.89 0.97 0.93");
    text(355,y+55,"Total",13,true,green);text(550,y+55,amount(o.total),13,true,green,true,148);
    finish();
    const link=document.createElement("a");
    link.href=URL.createObjectURL(serialize(pages));
    link.download="Proforma-"+o.serial+(o.serial!==o.id?"-"+o.id:"")+".pdf";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
})();
