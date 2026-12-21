// El editor incluye retirados y revisiones, que no se envían al catálogo público.
(() => {
  const auth = window.EUREKA_AUTH;
  const records = new Map();
  let catalog = {}, loading, saving = false;
  async function load() {
    const [{changes, access}, response] = await Promise.all([
      auth.account("catalog"), fetch("/catalogo_exportado.json", {cache:"no-cache"})
    ]);
    if (!access.admin || !response.ok) throw Error("No se pudo cargar el inventario.");
    const base = await response.json();
    for (const [code, change] of Object.entries(changes)) {
      if (change.categoryKey) base[change.categoryKey].items.push({code});
    }
    for (const group of Object.values(base)) {
      for (const item of group.items) {
        Object.assign(item, {revision:0,stock:null}, changes[item.code], {isCustom:false});
        records.set(item.code, item);
      }
    }
    catalog = base;
  }
  function getCatalogWithConfig() {
    const copy = structuredClone(catalog);
    for (const group of Object.values(copy)) for (const item of group.items) {
      item.originalPrice = item.price;
      item.price = (Math.round(Math.round(+item.price*100)*(100-item.discountPct)/100)/100).toFixed(2);
    }
    return copy;
  }
  function product(patch) {
    const prior = records.get(patch.code);
    if (patch.create && prior) throw Error("Ese código ya existe. Actualiza el inventario.");
    if (!prior && !patch.create) throw Error("El producto no existe en el inventario.");
    const row = {...prior,...patch};
    const {code,name,price,discountPct,image,active,description,stock,categoryKey,revision} = row;
    if (active && stock===0 && prior?.stock===0) throw Error(code+" · Repón el stock antes de reactivar.");
    return {code,name:name.trim().replace(/\s+/g," "),price:+price,discountPct:+discountPct,
      image,active:active && +price>0 && stock!==0,description,stock,categoryKey,
      revision:revision??0,create:!prior};
  }
  async function save(patches, progress) {
    if (saving) return {ok:false,error:"Espera a que termine el guardado actual."};
    saving = true;
    let count=0;
    try {
      const rows=patches.map(product);
      while (count<rows.length) {
        const batch=rows.slice(count,count+50);
        for(const row of batch){
          if(row.image?.startsWith("data:"))row.image=(await auth.account("savePhoto",{image:row.image})).url;
        }
        const {changes}=await auth.account("editProducts",{rows:batch});
        for(const {code} of batch){
          const change=changes[code];
          let item=records.get(code);
          if(!item){
            item={code,isCustom:false};
            catalog[change.categoryKey].items.push(item);
            records.set(code,item);
          }
          Object.assign(item,change,{stock:change.stock??null});
        }
        count+=batch.length;
        progress?.(count,rows.length);
      }
      return {ok:true,count};
    } catch(error) {
      return {ok:false,count,error:(count?"Se guardaron "+count+" de "+patches.length+" productos. ":"")+error.message};
    } finally {
      saving=false;
      if(count)try{localStorage.setItem("eurekaclean_catalog_sync_v2",String(Date.now()))}catch{}
    }
  }
  window.EUREKA_CATALOG = {
    refreshBackendCatalog:()=>loading ||= load(),
    getCatalogData:()=>catalog, getCatalogWithConfig,
    clampDiscount:value=>Math.max(0,Math.min(90,Number((Number(value)||0).toFixed(2)))),
    setProductConfig:(code,values)=>save([{...values,code}]),save,
  };
})();
