# 🏴‍☠️ Oficina de Recompensas de la Marina

**Una app de Microsoft Fabric construida con prompts, sobre un Lakehouse de solo lectura.**

Demo creada por **Keyla Dolores** para la sesión **«Gomu Gomu no Apps: estirando Microsoft Fabric más allá del dashboard»**.

> *Justicia absoluta. Papeleo absoluto.*

![Inicio de la Oficina de Recompensas](docs/img/inicio.png)

---

## ¿Qué es?

Eres un oficial de la Marina. Te llegan reportes de avistamientos de piratas por Den Den Mushi y tu trabajo es:

1. **Verificar** cada avistamiento, o marcarlo como falso aviso.
2. **Reportar** avistamientos nuevos desde el campo, incluso de piratas que no están en los archivos.
3. **Revisar el expediente** de cada pirata: su tripulación, dónde fue visto y cómo creció su recompensa.
4. **Proponer** una nueva recompensa y, si tienes el rango suficiente, **aprobarla**.

Cada verificación suma: el oficial sube de rango (Comandante → Capitán → … → Almirante de Flota) y, al llegar a Capitán, desbloquea el poder de aprobar recompensas.

### Así se ve

**Avistamientos:** la cola por verificar, con buscador, filtros y reportes de campo.

![Pestaña Avistamientos](docs/img/avistamientos.png)

**Expedientes:** los carteles «SE BUSCA». Cada uno abre el expediente del pirata, con su historial de recompensas.

![Pestaña Expedientes](docs/img/expedientes.png)

## La idea detrás

Un dashboard **muestra** datos. Esta app **actúa** sobre ellos:

- El **Lakehouse** es de **solo lectura**: la app nunca lo modifica.
- Las **decisiones** (verificaciones, reportes de campo, propuestas y aprobaciones) se guardan en la **base de datos propia de la app**, que Fabric crea al publicarla.
- La app se construyó **conversando con un agente**, por partes, sin escribir el código a mano.

## Arquitectura

```mermaid
flowchart LR
    API["API de fans<br/>(personajes e imágenes)"] --> NB["Notebook<br/>NB_Marina_Recompensas"]
    NB --> LH[("Lakehouse<br/>LH_Marina_Recompensas<br/>solo lectura")]
    LH --> APP["App<br/>Oficina de Recompensas"]
    APP <--> DB[("SQL database de la app<br/>verificaciones · reportes de campo<br/>propuestas · aprobaciones")]
    APP -.-> GQL["API for GraphQL"]
```

Todo vive en un mismo workspace de Fabric. Así se ve después de publicar la app:

![Ítems en el workspace de Fabric](docs/img/workspace.png)

| Ítem | Tipo | Para qué |
|---|---|---|
| `LH_Marina_Recompensas` | Lakehouse | Los datos de piratas, arcos y avistamientos (solo lectura) |
| `NB_Marina_Recompensas` | Notebook | Crea el Lakehouse y genera los datos |
| `oficinarecompensasapp` | App | La aplicación |
| ↳ SQL database | Base de datos | Lo que la app escribe |
| ↳ SQL analytics endpoint | Endpoint | Consultar con SQL lo que la app escribió |
| ↳ API for GraphQL | API | Cómo la app lee y escribe |

## Los datos

El notebook [`data/NB_Marina_Recompensas.ipynb`](data/NB_Marina_Recompensas.ipynb) crea estas tablas:

| Tabla | Contenido |
|---|---|
| `arcos` | 33 arcos del anime, de Romance Dawn a Elbaph, con sus fechas de emisión |
| `tripulaciones` | Tripulaciones con barco, estado y recompensa total |
| `piratas` | Unos 50 piratas con su alias, fruta, estado, nivel de amenaza y recompensa actual |
| `historial_recompensas` | Cada salto de recompensa, con su motivo |
| `avistamientos` | Unos 12.000 avistamientos sintéticos |
| `pirata_imagenes` | La URL de la foto de cada pirata |
| `api_*_raw` | Catálogo crudo de una API de fans (opcional, capa bronze) |

### ¿De dónde sale cada dato?

| Dato | Origen | Cómo se obtiene |
|---|---|---|
| Arcos y sus fechas | Emisión del anime en Japón | Curado a mano en el notebook. Las fechas son aproximadas y se omiten los arcos de relleno. |
| Piratas, alias, frutas, tripulaciones y estado | Canon del anime y el manga | Curado a mano en el notebook. |
| Recompensas e historial | Canon del anime y el manga | Curado a mano: cada salto se fecha al cierre del arco en que se reveló. |
| Quién estuvo en qué arco | Canon del anime y el manga | Curado a mano (tabla de presencias en el notebook). |
| Hechos canónicos (unos 90) | Canon del anime y el manga | Escritos a mano. Se marcan con `es_hecho_canonico = True`. |
| Avistamientos rutinarios | **Sintéticos** | Generados con una semilla fija a partir de las presencias por arco, con daños proporcionales a la recompensa vigente. |
| Fotos de los piratas | [onepieceapi.com](https://www.onepieceapi.com) (API de fans, sin clave) | Se buscan por nombre y se guardan en `pirata_imagenes`. |
| Catálogo crudo `api_*_raw` | [api-onepiece.com](https://api-onepiece.com) (API de fans) | Se descarga tal cual como capa bronze. Opcional: la app no lo usa. |
| La pirata invitada (Miss Pain) y su historial | Inventados para la demo | Insertados por las celdas finales del notebook. |
| Verificaciones, reportes de campo, propuestas y aprobaciones | La propia app | Se guardan en la SQL database de la app. Nunca en el Lakehouse. |

> Los datos curados a mano se basan en el canon hasta el arco de Egghead y pueden tener errores o quedar desactualizados con nuevos capítulos. Si encuentras uno, abre un issue.

**Los avistamientos son sintéticos pero coherentes con el canon.** Un pirata solo aparece en los arcos donde realmente estuvo y dentro de las fechas de emisión de ese arco. Nadie reaparece después de caer o de ser capturado, y la tripulación separada no se ve durante los dos años del salto temporal. El notebook valida todo esto antes de escribir: si una regla falla, no escribe nada.

## Requisitos

- Un **workspace de Microsoft Fabric con capacidad**, donde puedas crear Lakehouses, notebooks y apps. Para **construir** la app no hace falta capacidad, pero para **publicarla** el workspace debe estar en una capacidad **Fabric (F-SKU)** o **Power BI Premium (P-SKU)**. Si no tienes una, al publicar Fabricator te ofrece iniciar una prueba gratuita o comprar una capacidad. Más detalles en la [guía de publicación de Fabricator](https://spatney.github.io/rayfin-fabricator/docs/ship/deploy).
- **[Fabricator](https://spatney.github.io/rayfin-fabricator)**, la app de escritorio con la que se construyó.
- Una **cuenta de GitHub con Copilot**: Fabricator la usa para escribir el código.
- **Node.js 22.12 o superior, npm y Git.** El asistente de configuración de Fabricator los instala si faltan.
- **Sesión iniciada en Azure CLI** con tu cuenta del tenant de Fabric (desde **Cuentas** en Fabricator). Sin ella, la app no puede leer el Lakehouse mientras la construyes.
- Opcional: **GitHub CLI**, para clonar o subir el repo desde Fabricator.

## Cómo replicarla

1. **Los datos.** Importa `data/NB_Marina_Recompensas.ipynb` en tu workspace y dale **Run all**. Crea el Lakehouse `LH_Marina_Recompensas` con todas las tablas. Las celdas del final (las fotos, la pirata invitada y su historial) son opcionales.
2. **La app.** Clona este repo, ábrelo en Fabricator (**Open existing**) y adjunta **tu** Lakehouse desde **+ → Datos de Fabric**. El conector del repo apunta al Lakehouse original, así que pídele a Fabricator en el chat que lo conecte al tuyo.
3. **Probar.** Revisa la vista previa: deberías ver los indicadores, la cola y los carteles.
4. **Publicar.** Dale **Publicar** y elige tu workspace. La app publicada empieza sin verificaciones ni propuestas: esas viven en su propia base de datos.

> ⚠️ No clones ni crees el proyecto dentro de una carpeta que ya sea un repositorio de Git (por ejemplo, tu carpeta de usuario). Git usaría ese repositorio y podría intentar subir archivos personales.

Si prefieres construirla desde cero, como en la sesión, los prompts que se usaron, en orden, están en [`docs/PROMPTS.md`](docs/PROMPTS.md).

## Lo que aprendimos en el camino

- **Construir por partes funciona mejor que todo de golpe.** Si algo falla, sabes qué fue.
- **El agente también piensa en seguridad.** Cuando se pidió que solo un Capitán pudiera aprobar, Fabricator advirtió que validarlo solo en la interfaz no es seguro y propuso una función de servidor. En la demo se dejó en la interfaz. En producción, esa regla va en el servidor.
- **Las fechas importan.** Un avistamiento con fecha futura no aparece en la app. (Le pasó a la pirata invitada el día del evento 😅).

## Créditos

- **Keyla Dolores**: idea, datos, app y demo.
- **Jorge Muchaypiña**: co-presentador de la sesión «Gomu Gomu no Apps».

## Licencia y uso

Material creado por **[Keyla Dolores](https://www.linkedin.com/in/keyladolores)**: uso libre con fines formativos, citando la fuente.

## Aviso

Proyecto de comunidad, sin fines de lucro y con fines educativos. *One Piece* y sus personajes son propiedad de Eiichiro Oda, Shueisha y Toei Animation. Este proyecto no está afiliado a ellos ni a Microsoft. Los datos de personajes y las imágenes provienen de APIs hechas por fans, y los avistamientos son ficticios.
