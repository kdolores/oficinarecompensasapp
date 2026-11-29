import { entity, text, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class PirataImagenes extends Source({
  schema: 'dbo',
  table: 'pirata_imagenes',
  primaryKey: [],
}) {
  @text({ optional: true, column: 'pirata_id', max: 8000 })
  pirataId?: string;
  @text({ optional: true, column: 'url_imagen', max: 8000 })
  urlImagen?: string;
  @text({ optional: true, column: 'nombre_en_fuente', max: 8000 })
  nombreEnFuente?: string;
  @text({ optional: true, column: 'id_fuente', max: 8000 })
  idFuente?: string;
  @text({ optional: true, max: 8000 }) fuente?: string;
}
