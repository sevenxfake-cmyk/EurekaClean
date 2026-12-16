(() => {
  const brands = window.EUREKA_BRANDS;
  // Los textos del editor tienen prioridad. Estas frases describen el tipo de artículo,
  // sin atribuir certificaciones, rendimientos o compatibilidades a una presentación.
  const descriptions = [
    [/^pastilla insecticida/, "Recambio para dispositivos eléctricos de control de insectos compatibles."],
    [/^pastilla (perfumador|ambientador)/, "Pastilla aromática para perfumar espacios interiores."],
    [/^jab(?:on|ones) (corporal|hotelero)|^gel de ducha/, "Producto de aseo personal para baños y duchas."],
    [/^jabon en spray/, "Jabón con dosificación en spray para puntos de lavado de manos."],
    [/^jabon (carbolico|rosado)/, "Jabón de uso cotidiano. Consulta los usos previstos en el envase."],
    [/^quita grasa/, "Para desprender residuos de grasa de las superficies de cocina compatibles."],
    [/^(removedor de|saca) sarro/, "Limpiador para retirar depósitos de sarro en superficies compatibles."],
    [/^removedor de oxido/, "Producto para retirar restos de óxido de superficies compatibles."],
    [/^quita pelusa/, "Accesorio para recoger fibras sueltas y pelusas de la ropa."],
    [/^piso laminado/, "Limpiador para el mantenimiento habitual de pisos laminados."],
    [/^desatorador .*?(jebe|zopapo)/, "Desatorador manual de ventosa para desagües."],
    [/^desatorador/, "Producto para desagües obstruidos. Revisa el tipo de tubería indicado en la etiqueta."],
    [/^cera (limpiadora|con aplicador)/, "Cera para limpiar y dar brillo a superficies compatibles con el producto."],
    [/^shampoo (con cera|neutro|para autos|vistony)/, "Champú para retirar suciedad de la carrocería durante el lavado del vehículo."],
    [/^(shampoo \d|acondicionador)/, "Producto de cuidado capilar para la rutina de lavado del cabello."],
    [/^cinta pega mosca|^pega |^trampa/, "Artículo para la captura de plagas. Comprueba la especie indicada en la etiqueta."],
    [/^cinta (de aluminio|ductape)/, "Cinta adhesiva para uniones y reparaciones de mantenimiento."],
    [/^cilindro metalico/, "Recipiente metálico de gran capacidad. El color facilita la identificación por área o uso."],
    [/^(botella|galonera|bidon|frasco)\b/, "Envase para almacenar o trasladar líquidos compatibles con el recipiente."],
    [/^tapa /, "Cierre para envases. Confirma la medida de la boca del recipiente."],
    [/^pulverizador|^aspersor/, "Permite distribuir líquidos en forma de rocío sobre una superficie."],
    [/^escalera|^banco de dos/, "Equipo con peldaños para acceder a estantes y puntos elevados."],
    [/^cono |^letrero/, "Señalización móvil para delimitar zonas de trabajo y advertir a los peatones."],
    [/^pila |^baterias? /, "Fuente de energía para dispositivos portátiles. Comprueba el formato y voltaje."],
    [/^(vaso|copa) /, "Recipiente para servir bebidas en reuniones y eventos."],
    [/^embudo/, "Facilita el trasvase de líquidos a recipientes de boca estrecha."],
    [/^jarra/, "Recipiente con asa para medir y verter líquidos."],
    [/^servilletas/, "Servilletas para el servicio de mesa en comedores y cafeterías."],
    [/^manguera/, "Para la conducción de agua en tareas de riego o lavado."],
    [/^acople|^juego de acoples/, "Conector para unir piezas compatibles. Comprueba el tipo de encaje."],
    [/^carretilla/, "Para trasladar materiales y herramientas en labores de mantenimiento."],
    [/^cepillo dental|^crema dental/, "Artículo de higiene bucal para el cepillado diario."],
    [/^cepillo |^viruta/, "Accesorio para frotar y desprender residuos de superficies resistentes."],
    [/^(protector de tela)/, "Producto para el tratamiento de telas frente a la humedad."],
    [/^mascarilla|^respirador|^mascara /, "Equipo de uso personal. Comprueba el ajuste y la clasificación que exige tu tarea."],
    [/^cubrezapatos/, "Cubierta para llevar sobre el calzado en zonas con control de acceso."],
    [/^botas|^zapatos/, "Calzado de trabajo. Verifica la talla y las características de la suela."],
    [/^(lentes|careta)/, "Accesorio de protección personal para la zona del rostro. Revisa las especificaciones del modelo."],
    [/^(mandil|mangas|pantalon|polo|poncho|chaleco|capucha|tocas)/, "Prenda para complementar la indumentaria de trabajo."],
    [/^(casco|barbiquejo|juego de arnes|faja|tapon)/, "Equipo de uso individual. Confirma el ajuste y las especificaciones requeridas para tu puesto."],
    [/^(botiquin|lavaojos|extintor)/, "Equipo para estaciones de atención de emergencias. Consulta la presentación y los elementos incluidos."],
    [/^aflojatodo/, "Producto para el mantenimiento de piezas y uniones metálicas."],
    [/^pegamento pvc/, "Adhesivo para unir piezas de PVC compatibles."],
    [/^cola (clasica|extra)/, "Cola sintética para trabajos de encolado y ensamble."],
    [/^(adhesivo|pegamento|super glue|pack soudal|terokal|triz|soldadura al frio|sikadur)/, "Producto para unir materiales. Verifica las superficies compatibles antes de elegir."],
    [/^espuma expansiva|^sikaboom/, "Espuma de relleno para huecos y espacios entre materiales compatibles."],
    [/^(grasa |lubricante)/, "Lubricante para piezas móviles durante el mantenimiento de equipos."],
    [/^(thinner|aguarras|varsol|disolvente|bencina)/, "Disolvente para trabajos de mantenimiento. Verifica la compatibilidad con el acabado."],
    [/^acido /, "Producto ácido de limpieza. Verifica los materiales y las restricciones que figuran en la etiqueta."],
    [/^(hipoclorito|cloro |soda |agua oxigenada|bicarbonato|vaselina|vinagre|puliton|chema remove|terochap)/, "Insumo de mantenimiento. Comprueba la formulación y los usos previstos en la ficha del fabricante."],
    [/^(brill |broncex|abrillanta plata|pasta pulidora)/, "Producto para el pulido y cuidado del acabado de superficies compatibles."],
    [/^masilla/, "Pasta de relleno para corregir pequeñas irregularidades antes del acabado."],
    [/^aire comprimido/, "Aerosol para retirar polvo de zonas de difícil acceso."],
    [/^(aceite de dos|auxiliar de arranque|renovador kit)/, "Producto de mantenimiento automotriz. Revisa la aplicación indicada por el fabricante."],
    [/^galvanizado/, "Recubrimiento en aerosol para acabados metálicos."],
    [/^formador de empaquetaduras/, "Producto para formar juntas en piezas mecánicas compatibles."],
    [/^antihongos|^fungicida/, "Producto para el control de hongos. Comprueba el ámbito de uso indicado en la etiqueta."],
    [/^mata moscas manual/, "Paleta manual para el control de moscas."],
    [/^(mata |insecticida|repelente)/, "Producto para el control de plagas. La etiqueta especifica las especies y ambientes de uso."],
    [/^(diclorat|klerat|raticida|espanta)/, "Producto para el control de plagas. Consulta las indicaciones del fabricante para esta presentación."],
    [/^(abono|nitrafosca)/, "Insumo para la nutrición de plantas y el mantenimiento de áreas verdes."],
    [/^(papel aluminio|plastico |vinifan|carton)/, "Material para envolver o cubrir artículos según la presentación."],
    [/^(saco |sacos )/, "Saco para reunir y trasladar materiales."],
    [/^(felpudo|tapete)/, "Para retener suciedad del calzado en zonas de ingreso."],
    [/^plumero/, "Para recoger polvo sobre muebles, repisas y adornos."],
    [/^tina|^cesta /, "Recipiente de uso doméstico para organizar las labores de lavado."],
    [/^secador/, "Paño de tela para el secado manual."],
    [/^bloqueador/, "Producto de cuidado personal para jornadas de exposición al sol."],
    [/^panitos /, "Paños húmedos para la higiene personal."],
    [/^(etiquetas|stickers? )/, "Etiquetas para identificar y organizar artículos."],
    [/^(archivador|folder|sobre )/, "Para organizar y conservar documentos de oficina."],
    [/^(hojas? bond|cartulina|cuaderno)/, "Material de papelería para tareas escolares y de oficina."],
    [/^(boligrafo|lapiz|plumon|resaltador|tiza|borrador|regla|pizarra|tablero )/, "Útil de escritorio para trabajos de escritura, dibujo y estudio."],
    [/^(clips|engrapador|grapas|perforador|goma |tijera)/, "Accesorio de escritorio para preparar y organizar documentos."],
    [/^(contometros|tinta )/, "Consumible para equipos de impresión. Verifica el formato compatible con tu equipo."],
    [/^(plato|cucharitas|tenedor|sorbete|manteles|piso para torta|mondadientes|palitos|sombrilla|bandeja)/, "Accesorio para la presentación y el servicio de alimentos o bebidas."],
    [/^(mesa |silla )/, "Mueble para equipar espacios de uso compartido."],
    [/^(foco|linterna|luces)/, "Artículo de iluminación para espacios de trabajo."],
    [/^(interruptor|tomacorriente|enchufe|llave termica|rollos de cable)/, "Componente para instalaciones eléctricas. Verifica la compatibilidad con tu instalación."],
    [/^(tubo|valvula|conexion|llave triple|bomba de agua)/, "Componente para conducción de líquidos. Verifica las conexiones requeridas."],
    [/^(mochila|boquilla)/, "Equipo o accesorio de aspersión. Confirma el formato y el encaje del sistema."],
    [/^(lampa|rastrillo|trinche|pala|pico )/, "Herramienta manual para labores de jardinería y mantenimiento de exteriores."],
    [/^(soga|rafia|rollo de driza|alambre)/, "Material para amarrar o agrupar objetos."],
    [/^(desarmador|llave stilson)/, "Herramienta manual para ajustar y aflojar uniones."],
    [/^wincha/, "Cinta de medición para tomar distancias y dimensiones."],
    [/^(arco |barreta|cincel|comba|inflador|remachadora|carda|juego de .*broca|clavo|cuchilla|pistola de pintar|pistola para silicona|tablas de madera)/, "Artículo de ferretería para trabajos de taller y mantenimiento."],
    [/^silvato/, "Accesorio de señalización sonora."],
    [/^detector de humo smoke test/, "Aerosol de prueba para detectores de humo."],
    [/^encendedor/, "Accesorio portátil de encendido."],
    [/^limpiador de acero inoxidable .*3m\b/, "Limpiador y abrillantador en aerosol para acero inoxidable. Ayuda a retirar huellas y marcas de puertas, ascensores y equipos de cocina."],
    [/^limpiador de acero inoxidable/, "Para retirar huellas y suciedad de superficies de acero inoxidable, como frentes de equipos y puertas."],
    [/^limpiador de acero y cromos/, "Limpieza de piezas de acero y acabados cromados, como griferías y accesorios."],
    [/^limpia (todo|pisos)|^limpiador multiuso/, "Para la limpieza habitual de superficies lavables en oficinas, comercios y zonas comunes."],
    [/^limpia (porcelanato|mayolica)/, "Limpiador para retirar las marcas de uso diario de revestimientos cerámicos compatibles."],
    [/^limpiador .*laminado/, "Para el mantenimiento de pisos laminados y la limpieza de marcas de tránsito."],
    [/^limpia (monitor|pantalla)|^limpiador de pantalla/, "Para retirar huellas y polvo de pantallas compatibles con el producto."],
    [/^limpia (tapiz|alfombra)|^(limpiador|shampoo) .*alfombra/, "Limpieza de fibras textiles para retirar suciedad acumulada en alfombras o tapizados compatibles."],
    [/^limpia inodoro|^limpiador .*inodoro|^hisopo /, "Para la limpieza interior de la taza del inodoro."],
    [/^limpia lunas|^limpiador de vidrio/, "Accesorio para limpiar cristales y ventanas."],
    [/^(limpia (mueble|melamine)|brilla muebles|lustramueble|renovador de madera)/, "Para el cuidado y la limpieza de superficies de muebles con acabado compatible."],
    [/^limpia contacto/, "Limpiador para el mantenimiento de contactos eléctricos y electrónicos compatibles."],
    [/^limpia carburador/, "Limpiador para retirar depósitos y suciedad del carburador."],
    [/^(abrillantador|renovador|limpiador) .*llanta/, "Producto para el cuidado del acabado exterior de las llantas."],
    [/^limpiador .*cadena/, "Para retirar grasa y suciedad acumuladas en cadenas."],
    [/^limpiador ultra brillo|^crema limpiadora|^pulidor limpiador/, "Para retirar suciedad adherida a superficies que admiten este tipo de limpiador."],
    [/^(desinfectante|pino |kresso|amonio cuaternario)/, "Producto para la desinfección de superficies. La etiqueta indica la dilución y el tiempo de contacto."],
    [/^lejia\b/, "Lejía para tareas de limpieza y desinfección. Revisa la concentración indicada en el envase."],
    [/^alcohol en gel/, "Gel de higiene de manos para puntos de atención y zonas de uso compartido."],
    [/^alcohol isopropilico/, "Alcohol isopropílico para limpieza técnica. Comprueba la concentración requerida para tu equipo."],
    [/^alcohol /, "Alcohol en presentación líquida. Comprueba en la etiqueta la concentración y los usos previstos."],
    [/^jabon .*dispensador|^jabon espuma/, "Jabón para reponer en dispensadores compatibles. Comprueba el tipo de dosificador."],
    [/^jabon liquido/, "Jabón líquido para el lavado de manos en baños y lavamanos de uso frecuente."],
    [/^jabon en barra/, "Jabón en barra de uso individual para el aseo diario."],
    [/^dispensador .*papel/, "Mantiene el papel ordenado y al alcance del usuario. Verifica el formato de la recarga."],
    [/^dispensador .*silicona/, "Aplicador para dosificar silicona en trabajos de sellado."],
    [/^crema lavavajilla/, "Lavavajilla en crema para retirar grasa y restos de alimentos de platos y utensilios."],
    [/^suavizante/, "Producto para el acabado de la ropa después del lavado."],
    [/^quita sarro|^acido quita sarro/, "Para remover depósitos minerales en superficies compatibles con el producto."],
    [/^saca oxido/, "Producto para remover manchas de óxido en materiales compatibles."],
    [/^saca grasa/, "Desengrasante para retirar residuos grasos de las superficies de trabajo."],
    [/^removedor de cera/, "Para retirar capas anteriores de cera durante el mantenimiento de pisos."],
    [/^cera en pasta/, "Cera en pasta para dar brillo a pisos que admiten encerado."],
    [/^cera (al agua|con ocre|autobrillante|acrilica|siliconada|liquida)|^mantenedor de piso|^encerador/, "Para mantener el acabado y el brillo de pisos compatibles con el producto."],
    [/^silicona para cueros|^crema cuero/, "Producto para el cuidado de superficies de cuero y acabados compatibles del interior del vehículo."],
    [/^silicona .*temperatura|^silicona .*antihongo|^silicona .*acetic|^sellador|^sikaflex|^soudaflex|^unipega/, "Sellador para juntas y uniones. Comprueba la compatibilidad con el material y el acabado."],
    [/^silicona en spray/, "Silicona en aerosol para distribuir el producto sobre superficies compatibles."],
    [/^silicona /, "Silicona para mantenimiento. Elige la formulación indicada para el material que vas a tratar."],
    [/^pintura en spray/, "Pintura en aerosol para cubrir superficies y hacer retoques de color."],
    [/^pintura|^barniz|^ocre |^preservante de madera/, "Producto para trabajos de acabado y renovación de superficies compatibles."],
    [/^rep(uesto)? .*ambientador automatico/, "Recarga de fragancia para dispensadores automáticos de ambiente compatibles."],
    [/^rep(uesto)? .*aceite electrico/, "Recarga de aceite aromático para difusores eléctricos compatibles."],
    [/^rep(uesto)? .*aromatizante|^pastilla .*aromatizante/, "Recambio de fragancia para aromatizar espacios interiores."],
    [/^ambientador en spray/, "Aromatizante en aerosol para perfumar salas, oficinas y ambientes de uso compartido."],
    [/^ambientador en (cubo|gel)/, "Ambientador de sobremesa para perfumar espacios sin pulverizador."],
    [/^eliminador de olores|^fraganti/, "Para refrescar el ambiente y reducir la presencia de olores."],
    [/^(rep(uesto)? )?disco activo|^pastilla|^canastilla|^rejilla para urinario/, "Para el mantenimiento de servicios higiénicos en baños de uso frecuente."],
    [/^guante de jebe/, "Guantes de jebe para labores de limpieza. Elige la talla adecuada para sujetar los utensilios con comodidad."],
    [/^guante de (nitrilo|vinilo|latex)/, "Guantes para cubrir las manos durante el trabajo. Elige según el material y la talla que necesitas."],
    [/^tacho con pedal/, "Recipiente para residuos con apertura mediante pedal, sin tener que levantar la tapa con la mano."],
    [/^tacho .*vaiven/, "Tacho con tapa basculante para depositar residuos en zonas de paso."],
    [/^tacho .*rueda/, "Recipiente con ruedas para trasladar residuos hasta el punto de recolección."],
    [/^bolsa \d+lt/, "Bolsas para la recolección de residuos. La capacidad en litros te ayuda a elegir el tamaño para tu tacho."],
    [/^bolsa con asa/, "Bolsas con asas para sujetar y transportar el contenido."],
    [/^rep(uesto)? .*mopa|^mechon/, "Recambio textil para la limpieza de pisos. Comprueba que coincida con la base o el sujetador."],
    [/^base .*mopa|^base .*trapeador|^base .*mechon/, "Soporte para fijar el recambio de limpieza al mango del equipo."],
    [/^mopa microfibra/, "Mopa de microfibra para recoger polvo y suciedad al recorrer superficies amplias."],
    [/^pano microfibra/, "Paño de microfibra para recoger polvo y limpiar superficies de uso frecuente."],
    [/^(palo |mango )/, "Mango para herramientas de limpieza. Revisa la longitud y el tipo de conexión del cabezal."],
    [/^trapeador|^baldeador/, "Utensilio para el lavado y mantenimiento de pisos."],
    [/^espatula/, "Herramienta de hoja plana para extender materiales o retirar residuos adheridos."],
    [/^carrito/, "Carrito para organizar y trasladar insumos durante las rondas de limpieza."],
    [/^papelera/, "Recipiente para recoger residuos en oficinas, baños y zonas de atención."],
    [/^escobilla|^escobaltin/, "Cepillo para frotar y retirar suciedad en zonas de difícil acceso."],
    [/^relima/, "Artículo nacional de la línea Relima. Comprueba la medida al reponer tus implementos de limpieza."],
    [/^(trapo|franela|waype|tocuyo|maxwipe|wypall)/, "Material para retirar polvo y residuos durante las tareas de limpieza y mantenimiento."],
    [/^lavatodo/, "Implemento para tareas de lavado y limpieza manual."],
    [/^papel toalla interfoliado/, "Hojas intercaladas para el secado de manos en dispensadores de papel interfoliado."],
    [/^cinta masking/, "Cinta de enmascarar para delimitar bordes y cubrir zonas durante trabajos de pintura."],
    [/^cinta (peligro|de senalizacion|delim|reflectiva)/, "Cinta de señalización para delimitar y destacar zonas de trabajo."],
    [/^cinta aislante/, "Cinta para aislamiento eléctrico. Verifica las especificaciones del fabricante para tu instalación."],
    [/^cinta de embalaje/, "Cinta adhesiva para cerrar cajas y preparar paquetes para el despacho."],
    [/^cinta doble/, "Cinta con adhesivo en ambas caras para unir superficies compatibles."],
    [/^cinta teflon/, "Cinta para el sellado de conexiones roscadas compatibles."],
    [/^cinta antideslizante/, "Cinta con textura para superficies de tránsito, como peldaños y rampas."],
    [/^cintillo|^precinto/, "Elemento de sujeción para agrupar y ordenar materiales o cables."],
    [/^disco de lija|^disco (abrasivo|flap|laminado|de desbaste)/, "Accesorio abrasivo para preparar superficies. Verifica el diámetro y el tipo de grano."],
    [/^disco /, "Disco para herramientas compatibles. Comprueba el diámetro, el material y el tipo de trabajo."],
    [/^detector de metal/, "Dispositivo para la detección de objetos metálicos."],
    [/^hoja de sierra/, "Hoja de recambio para sierras compatibles."],
    [/^hoja opalina/, "Papel opalina para tarjetas, portadas e impresos."],
    [/^aceite lubricante/, "Aceite para la lubricación de piezas móviles y mecanismos."],
    [/^(aceite|crema) lustramueble/, "Producto para el cuidado y el brillo de los muebles."],
    [/^porta rollo/, "Soporte para tener el papel higiénico al alcance de la mano. Incluye papel."],
    [/^pistola de gravedad/, "Aplicador por gravedad para trabajos de pintura."],
    [/^rollo de burbupack/, "Envoltura de burbujas para amortiguar el contacto entre artículos durante el transporte."],

    [/^traje .*mameluco/, "Mameluco descartable de una sola pieza para llevar sobre la ropa de trabajo."],
    [/^traje\b/, "Prenda de cuerpo entero para cubrir la ropa durante la jornada de trabajo."],
    [/^guante.*corrugado/, "Guantes con textura corrugada en la superficie de agarre."],
    [/^guante.*descartable/, "Guantes de un solo uso. Elige la talla que se ajuste a tu mano."],
    [/^guantes?\b/, "Guantes de trabajo para cubrir las manos. Revisa la talla y el material antes de elegir."],
    [/^balde.*escurridor/, "Balde con escurridor integrado para retirar el exceso de agua de la mopa al limpiar pisos."],
    [/^balde\b/, "Recipiente para transportar agua durante las tareas de limpieza."],
    [/^(tacho|contenedor)\b/, "Recipiente para la recolección de residuos. Elige la capacidad según el espacio y la frecuencia de vaciado."],
    [/^bolsa .*?(basura|residuo|tacho|relima)/, "Bolsa para recoger residuos. Comprueba que las medidas se ajusten a tu tacho."],
    [/^bolsa\b/, "Bolsa para contener y trasladar materiales. Revisa las medidas y la presentación al elegir."],
    [/^papel higienico/, "Papel higiénico en rollo para el abastecimiento de baños."],
    [/^papel (toalla|interfoliado)/, "Papel absorbente para el secado de manos y la limpieza diaria."],
    [/^dispensador.*(jabon|alcohol)/, "Dispensador para dosificar el producto en puntos de higiene de manos."],
    [/^dispensador/, "Dispensador para mantener los insumos a mano. Verifica el formato de la recarga."],
    [/^rep(uesto)?\b/, "Recambio para reponer la pieza o el consumible original. Revisa el modelo antes de elegir."],
    [/^(ambientador|perfumador|aromatiz)/, "Fragancia para perfumar ambientes como salas, oficinas y zonas comunes."],
    [/^escoba\b|^escobillon\b/, "Utensilio para barrer y reunir el polvo y los residuos sueltos del piso."],
    [/^recogedor/, "Para recoger los residuos después de barrer y trasladarlos al tacho."],
    [/^mopa/, "Mopa para la limpieza de pisos en áreas de paso y espacios amplios."],
    [/^pano/, "Paño para retirar polvo y suciedad de las superficies de uso diario."],
    [/^esponja/, "Esponja para frotar y retirar suciedad. Elige el tipo de fibra según la superficie."],
    [/^jalador/, "Herramienta para arrastrar el exceso de agua de superficies lisas."],
    [/^pad\b/, "Disco para mantenimiento de pisos. Verifica el diámetro y el tipo de acabado que necesitas."],
    [/^cera\b.*(sonax|simoniz)\b/, "Cera para realzar el brillo del acabado exterior del vehículo."],
    [/^jabon .*?(mano|tocador)/, "Jabón para el lavado habitual de las manos."],
    [/^lavavajilla/, "Producto para quitar grasa y restos de comida de la vajilla."],
    [/^detergente/, "Detergente para desprender suciedad durante el lavado. Consulta la dosificación en el envase."],
    [/^desengrasante/, "Producto para remover residuos de grasa de superficies compatibles."],
    [/^limpia\s*vidrio/, "Limpiador para retirar huellas y manchas de vidrios y espejos."],
    [/^cera.*(piso|parquet)/, "Cera para dar brillo y mantener el acabado de los pisos."],
    [/^stretch/, "Película extensible para agrupar y envolver productos durante el transporte."],
    [/^lija\b/, "Abrasivo para preparar superficies antes del acabado."],
    [/^(brocha|rodillo)\b/, "Herramienta para extender pintura sobre la superficie de trabajo."],
    [/^flete/, "Servicio de traslado de tu pedido. La tarifa se confirma según el destino."]
  ];
  function describe(item,category) {
    const name = brands.normalize(item.name).trim();
    const phrase = descriptions.find(([pattern]) => pattern.test(name))?.[1];
    if (phrase) return phrase;
    const title = String(item.name || category || "Producto").trim().replace(/\s+(UND|GLN)$/i,"").toLocaleLowerCase("es");
    const label = title.charAt(0).toUpperCase()+title.slice(1);
    const sale = /\bgln$/.test(name) ? "por galón" : "por unidad";
    return label + ". Disponible para cotizar " + sale + ".";
  }

  function specs(name, unit, group) {
    const text = brands.normalize(name);
    const fields = group?.current.fields || window.EUREKA_VARIANTS.parse({name}).fields;
    const values = Object.entries(fields).filter(([field]) => !group?.axes.includes(field));
    const sale = brands.normalize(unit || text.match(/\b(und|gln|rollo)$/)?.[1]);
    const label = {und:"Unidad",gln:"Galón",rollo:"Rollo"}[sale] || unit;
    if (label && !fields.Paquete && !group?.axes.includes("Contenido") && fields.Contenido!=="Galón") values.push(["Venta por", label]);
    if (brands.isRelima({name}) || /\bnacional\b/.test(text)) values.push(["Origen","Nacional"]);
    else if (/\bimportado\b/.test(text)) values.push(["Origen","Importado"]);
    return values;
  }

  function render({name, unit, discount, group}) {
    const get = id => document.getElementById(id);
    const key = brands.identify({name});
    const brand = get("detailBrand");
    const logo = get("detailLogo");
    const src = brands.logoUrl(key);
    brand.hidden = !key;
    brand.removeAttribute("href");
    if (key) brand.href = "tienda.html?marca=" + encodeURIComponent(key);
    get("detailLabel").textContent = brands.labels.get(key) || "";
    logo.hidden = !src;
    logo.onerror = () => { logo.hidden = true; };
    if (src) logo.src = src;
    else logo.removeAttribute("src");
    const saving = get("detailSaving");
    saving.hidden = !discount;
    saving.textContent = discount ? "−" + discount + "%" : "";
    const list = get("detailSpecs");
    list.replaceChildren(...specs(name,unit,group).map(([term,value]) => {
      const pair = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = term;
      dd.textContent = value;
      pair.append(dt,dd);
      return pair;
    }));
    list.hidden = !list.children.length;
  }
  window.EUREKA_DETAIL = { describe, render };
})();
