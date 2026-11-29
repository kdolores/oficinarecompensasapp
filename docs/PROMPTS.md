# Prompts usados, en orden

La app se construyó en **Fabricator** con el Lakehouse `LH_Marina_Recompensas` adjunto (**+ → Datos de Fabric**) y el modelo en **Automático · Standard**. Cada prompt se lanzó en el mismo chat, solo cuando el anterior funcionaba en la vista previa.

> Los prompts que mencionan fotos (`keyla-dolores.jpg`, `jorge-muchaypina.jpg`) se enviaron con la imagen adjunta (**+ → Imagen**). Cambia los nombres por los tuyos.

---

## 1. Base, estilo y la cola de avistamientos

```
Crea una app «Oficina de Recompensas» de una sola página para el Cuartel General de la Marina, usando el Lakehouse LH_Marina_Recompensas adjunto (solo lectura).

Diseño: fondo azul marino profundo (#0A1424) con paneles #10203A, bordes #24406A y acentos dorados (#E0B354). Títulos en Cinzel, datos e IDs en IBM Plex Mono. Banner superior con un ancla dorada, la línea «>_ CUARTEL GENERAL DE LA MARINA · DIVISIÓN DE RECOMPENSAS», el título «OFICINA DE RECOMPENSAS», el subtítulo «Justicia absoluta. Papeleo absoluto.» y un indicador verde «● Den Den Mushi en línea». Textos en español con humor de la Marina. No uses personajes, logos ni ilustraciones oficiales.

Debajo del banner, 4 indicadores: «Por verificar» (avistamientos pendientes), «Amenazas activas» (piratas de nivel_amenaza 4 o 5 con avistamientos pendientes), «Daños pendientes» (suma de danios_berries de los pendientes, en formato ฿ 5,6B) y «Verificados hoy».

Sección «Avistamientos por verificar»: avistamientos con estado_reporte = 'Pendiente de verificación' que aún no tengan verificación en la app, unidos con piratas por pirata_id. Cada fila muestra las iniciales del pirata en un cuadrado color papel (#EADBB8), el nombre y el alias, la descripción, el ID, la fuente, la confiabilidad, hace cuánto ocurrió y la gravedad como barras ▮▮▮▯▯. Ordena por gravedad y luego por fecha, la más reciente primero. Agrega filtros en chips por gravedad (Todas, Grave 4–5, Media 2–3, Leve 1) y por reportado_por. Cada fila lleva dos botones: «Verificar» (verde) y «Falso aviso».

Guarda las acciones solo en una tabla propia de la app, nunca en el Lakehouse: verificaciones (avistamiento_id, pirata_id, oficial, resultado, fecha). Lo verificado desaparece de la cola y los indicadores se actualizan.
Pie de página en mono: «Lakehouse: solo lectura · Verificaciones y propuestas: base de datos de la app».

Configura Vite para transformar los decoradores del esquema, para que la vista previa no salga en blanco.
Sin funciones, ni tests ni documentación. Antes de terminar, comprueba que la vista previa carga sin errores.
```

## 2. Carteles «SE BUSCA» con foto, expediente y propuestas

```
Añade debajo de la cola la sección «Carteles vigentes», siempre visible: una grilla de carteles para los piratas con estado distinto de 'Fallecido', ordenados de mayor a menor recompensa_actual.
Cada cartel es un marco de papel envejecido (#EADBB8, borde café #6B4F2A, sombra, ligeramente ladeado) armado en la interfaz: arriba «SE BUSCA» en tipografía Rye; en el centro, la foto del pirata (une piratas con pirata_imagenes por pirata_id, usa url_imagen y recórtala con object-fit: cover); debajo, la condicion_cartel, el nombre en mayúsculas, la recompensa en formato ฿ 3.000.000.000 y la palabra «MARINA». Si no hay url_imagen o la imagen no carga, muestra en el recuadro las iniciales del pirata y la leyenda «SIN FOTOGRAFÍA CONFIRMADA».
Al hacer clic en un cartel se abre un panel con un gráfico de línea de historial_recompensas, la tripulación, el último lugar visto y la «Recompensa sugerida» = recompensa_actual + suma de (danios_berries × gravedad / 5) de sus avistamientos marcados como «Verificado» en la app, redondeada al millón. Incluye el botón «Proponer nueva recompensa», con el monto sugerido precargado y editable.
Guarda las propuestas en una tabla propia de la app: propuestas_recompensa (pirata_id, recompensa_anterior, recompensa_propuesta, oficial, fecha). Si un pirata tiene una propuesta, su cartel muestra encima un sello rojo rotado «PROPUESTA ฿ …».
Antes de terminar, comprueba que la vista previa carga sin errores.
```

## 3. Fotos en la cola, paginación y carteles compactos

```
Tres ajustes:
1) En cada tarjeta de la cola de avistamientos, reemplaza el cuadrado con iniciales por la foto del pirata (une con pirata_imagenes por pirata_id y usa url_imagen), en miniatura cuadrada de 56 px con borde color papel (#EADBB8) y recortada con object-fit: cover. Si no hay foto o no carga, deja las iniciales como ahora.
2) Pagina la cola: 6 avistamientos por página, con controles «‹ Anterior · Página X de Y · Siguiente ›» y el total de reportes. Los filtros reinician a la página 1.
3) Haz los carteles más compactos: entre 4 y 5 por fila en escritorio y 2 en celular, con la foto más pequeña, manteniendo el estilo.
Antes de terminar, comprueba en la vista previa que la cola muestra fotos y que los carteles se ven sin tener que bajar mucho.
```

## 4. Tres pestañas y encuadre de las fotos

```
Reorganiza la app en tres secciones con una barra de navegación superior bajo el banner (pestañas «Inicio», «Avistamientos» y «Expedientes», con la activa resaltada en dorado):
1) Inicio: los 4 indicadores, el top 5 de piratas libres por recompensa_actual (con miniatura) y los últimos 5 avistamientos pendientes en formato compacto, con un enlace «Ver todos» que lleva a Avistamientos.
2) Avistamientos: la cola actual con filtros y paginación, sin cambios.
3) Expedientes: la grilla de carteles «SE BUSCA», más grandes (3 por fila en escritorio, 1 en celular). Al hacer clic se abre el expediente actual.

Corrige el encuadre de las fotos, que son de cuerpo entero y verticales:
- En las miniaturas (cola, Inicio y top 5), muestra la cara: contenedor cuadrado con overflow hidden y la imagen con object-fit: cover, object-position: center top y transform: scale(1.8) con transform-origin: top center.
- En los carteles, muestra cabeza y hombros: object-fit: cover y object-position: center 12%.

En el expediente, cambia el gráfico de historial_recompensas a un gráfico escalonado (los saltos son instantáneos), con un punto en cada actualización y un tooltip con la fecha, el monto y el motivo.
Antes de terminar, comprueba en la vista previa que las tres pestañas funcionan y que las miniaturas muestran caras.
```

## 5. La pirata invitada, el oficial y el buscador

```
Guarda la imagen adjunta en public/carteles/keyla-dolores.jpg. Esa es la url_imagen de la pirata PI-051 en pirata_imagenes.
Las fotos cuya url_imagen empieza con /carteles/ ya son retratos: muéstralas sin zoom (object-fit: cover, object-position: center 20%, sin transform).

El oficial de la Marina que usa la app es «Vicealmirante Jorge Muchaypiña»: úsalo como nombre del oficial en verificaciones y propuestas_recompensa, y muéstralo en Inicio en una tarjeta «SOY_» con su rango según la cantidad de verificaciones (0–9 Marinero, 10–19 Sargento, 20–29 Capitán, 30 o más Vicealmirante), una barra dorada de «Nivel de justicia» y el texto «Faltan N verificaciones para ser <siguiente rango>».

Agrega un buscador en las pestañas Avistamientos y Expedientes: un campo «Buscar por nombre, alias o ID…» que filtre al escribir (sin distinguir mayúsculas ni tildes) por nombre, alias, pirata_id y avistamiento_id, y que se combine con los filtros existentes. Si no hay resultados, muestra «Ningún pirata con ese nombre en los archivos del cuartel».

Agrega al pie el consejo: «Consejo del cuartel: un Den Den Mushi anónimo no es una fuente.»
Antes de terminar, comprueba en la vista previa que la pirata Keyla Dolores aparece con su foto en la cola y en Expedientes, y que el buscador funciona.
```

## 6. El Reglamento del Cuartel

```
Agrega en el banner, junto al indicador «Den Den Mushi en línea», un botón «📜 Reglamento del Cuartel» (y el atajo de teclado ?) que abra una ventana modal con el mismo estilo de la app: encabezado dorado con «CUARTEL GENERAL · DIVISIÓN DE RECOMPENSAS · USO INTERNO», el título «Reglamento del Cuartel» en Cinzel y el subtítulo «Edición 1.0 · Prohibido sacarlo del cuartel · Si lo encuentras, devuélvelo a un oficial». El contenido va con scroll y botón de cerrar (también se cierra con Esc).

§1 Cómo verificar un avistamiento (pasos numerados):
1. Lee el reporte completo antes de juzgar.
2. Revisa la fuente: un Den Den Mushi anónimo no es una fuente.
3. Si la confiabilidad es baja, sospecha. Si es alta, sospecha un poco menos.
4. Si cuadra con el último lugar visto, pulsa «Verificar».
5. Si el pirata estaba en otra isla, pulsa «Falso aviso».
Debajo, una nota tipo papel pegado (fondo #EADBB8, letra manuscrita, ligeramente rotada): «Nunca escribas "se me escapó" en un informe. Aunque se te haya escapado.»

§2 Escalas del cuartel: una tabla corta con la gravedad (▮ a ▮▮▮▮▮: de «Avistamiento» a «Alerta máxima») y los niveles de amenaza (1 «Molestia portuaria» a 5 «Avisar al Almirantazgo»).

§3 Quién es quién, en dos columnas:
- «Oficiales del cuartel»: Vicealmirante Jorge Muchaypiña (División de Recompensas · Más café que justicia).
- «Más buscada del día»: Keyla Dolores «Miss Pain» (Piratas del Fabric User Group · No intentar capturar sin refuerzos), con su miniatura.

§4 Atajos para marines que no usan ratón (en dos columnas, con teclas estilo tecla): J / K siguiente / anterior avistamiento · V verificar · F falso aviso · / buscar · 1 2 3 cambiar de pestaña · ? abrir el reglamento · Esc cerrar. Implementa esos atajos en la app (sin que interfieran al escribir en el buscador).
Antes de terminar, comprueba que la vista previa carga sin errores y que el reglamento abre y cierra.
```

## 7. Foto del oficial

```
Guarda la imagen adjunta en public/carteles/jorge-muchaypina.jpg. Es la foto del Vicealmirante Jorge Muchaypiña: muéstrala como miniatura junto a su nombre en el Reglamento del Cuartel (§3 Quién es quién), con el mismo estilo y tamaño que la miniatura de Keyla, y también en la tarjeta «SOY_» de Inicio. Es un retrato: sin zoom (object-fit: cover, object-position: center 20%).
Antes de terminar, comprueba que la foto se ve en ambos lugares.
```

## 8. Escalafón de rangos

```
Corrige la identidad y los rangos del oficial:
- El nombre del oficial es solo «Jorge Muchaypiña», sin rango, en la tarjeta «SOY_», en el Reglamento y en el campo oficial de verificaciones y propuestas_recompensa. El rango se muestra aparte, en la línea «Rango: …» y en la insignia junto a la navegación.
- Escala de rangos según la cantidad de verificaciones hechas en la app: 0–9 Comandante, 10–19 Capitán, 20–29 Comodoro, 30–39 Contraalmirante, 40–49 Vicealmirante, 50–59 Almirante, 60 o más Almirante de Flota.
- La barra «Nivel de justicia» muestra el avance hacia el siguiente rango, y el texto dice «Faltan N verificaciones para ser <siguiente rango>». En Almirante de Flota: «Rango máximo alcanzado. El Gobierno Mundial te observa.»
- Cada vez que sube de rango, muestra un aviso breve: «¡Ascenso! Ahora eres <rango>».
- En el Reglamento (§3 Quién es quién), muestra «Jorge Muchaypiña» con su rango actual debajo, y agrega en §2 una tabla «Escalafón del cuartel» con la escala de rangos de arriba.
Antes de terminar, comprueba que la vista previa carga sin errores.
```

## 9. Tablón de propuestas

```
En la pestaña Inicio, agrega la tarjeta «TABLÓN DE PROPUESTAS» con las últimas 5 propuestas de recompensa (miniatura, pirata, de ฿ anterior a ฿ propuesta, oficial y hace cuánto). Si una propuesta duplica o más la recompensa actual, resáltala con la etiqueta dorada «¡AMENAZA EN ASCENSO!».
Antes de terminar, comprueba que la vista previa carga sin errores.
```

## 10. Aprobación de propuestas (solo Capitán o superior)

```
Agrega aprobación de propuestas:
- En el Tablón de propuestas, cada propuesta pendiente tiene los botones «Aprobar» y «Rechazar», con la leyenda «Requiere rango Capitán o superior».
- Solo un oficial con rango Capitán o superior puede aprobar o rechazar. Si el oficial tiene un rango menor, los botones se ven desactivados con el texto «🔒 Requiere rango Capitán · Te faltan N verificaciones». En cuanto asciende a Capitán, se activan y aparece el aviso «🔓 Nuevo poder desbloqueado: aprobar recompensas».
- Guarda el estado en propuestas_recompensa (agrega las columnas estado: Pendiente / Aprobada / Rechazada, aprobada_por, rango_al_aprobar y fecha_decision). Nunca escribas en el Lakehouse.
- Si una propuesta se aprueba, la recompensa vigente del pirata en toda la app (carteles, expediente, top 5 y ranking) pasa a ser la aprobada. En su expediente, el gráfico agrega ese salto como un nuevo punto con el motivo «Aprobada por el Capitán <nombre>». El sello rojo «PROPUESTA» del cartel cambia a un sello dorado «RECOMPENSA ACTUALIZADA», y aparece el aviso «📢 ¡Nueva recompensa! <pirata>: ฿ …».
- Si se rechaza, la propuesta queda tachada en el tablón con «Rechazada» y el sello desaparece del cartel.
- En el Reglamento del Cuartel, agrega en §2 la regla: «Solo un Capitán o superior puede aprobar recompensas».
Antes de terminar, comprueba que la vista previa carga sin errores.
```

> Fabricator preguntó si validar el rango con una función de servidor. Para la demo se eligió **«Mantener la prohibición de funciones y limitar la aprobación a la interfaz»**. En producción, esta regla debería ir en el servidor.

## 11. Reportes de campo

```
Agrega el registro de avistamientos de campo:
- Un botón dorado «+ Reportar avistamiento» en la pestaña Avistamientos (y el atajo de teclado N) que abra un formulario modal con el estilo de la app:
  · Pirata: un buscador sobre los piratas existentes, con la opción «Pirata no registrado» que muestra los campos nombre, alias, tripulación y nivel de amenaza (1–5).
  · Lugar (texto), tipo de incidente (lista con los tipos existentes), gravedad (1–5 con las barras ▮), daños en berries y descripción.
  · La fuente es «Reporte de campo», la confiabilidad «Alta», el oficial el usuario actual y la fecha la de ahora.
- Guarda los reportes en una tabla propia de la app, avistamientos_campo, y los piratas nuevos en piratas_campo (con un id tipo PC-001, recompensa inicial 0 y sin foto). Nunca escribas en el Lakehouse.
- Los reportes de campo aparecen en la cola junto con los del Lakehouse, con una etiqueta «📡 REPORTE DE CAMPO», y se pueden verificar igual. Los piratas nuevos aparecen en Expedientes con su cartel «SIN FOTOGRAFÍA CONFIRMADA», con la etiqueta «NUEVO EN LOS ARCHIVOS», y se les puede proponer una recompensa.
- Al guardar, muestra el aviso «📡 Avistamiento registrado. El Den Den Mushi está transmitiendo.»
- En el Reglamento, agrega en §4 el atajo N para reportar un avistamiento.
Antes de terminar, comprueba que se puede registrar un avistamiento de un pirata nuevo y que aparece en la cola y en Expedientes.
```
