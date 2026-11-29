import {
  entity,
  boolean,
  date,
  int,
  text,
  role,
} from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class Avistamientos extends Source({
  schema: 'dbo',
  table: 'avistamientos',
  primaryKey: [],
}) {
  @text({ optional: true, column: 'avistamiento_id', max: 8000 })
  avistamientoId?: string;
  @text({ optional: true, column: 'pirata_id', max: 8000 })
  pirataId?: string;
  @int({ optional: true, column: 'arco_id' }) arcoId?: number;
  @date({ optional: true, column: 'fecha_hora' }) fechaHora?: Date;
  @text({ optional: true, column: 'isla', max: 8000 }) isla?: string;
  @text({ optional: true, column: 'mar', max: 8000 }) mar?: string;
  @text({ optional: true, column: 'reportado_por', max: 8000 })
  reportadoPor?: string;
  @text({ optional: true, column: 'confiabilidad', max: 8000 })
  confiabilidad?: string;
  @text({ optional: true, column: 'tipo_incidente', max: 8000 })
  tipoIncidente?: string;
  @int({ optional: true }) gravedad?: number;
  @int({ optional: true, column: 'danios_berries' })
  daniosBerries?: number;
  @text({ optional: true, column: 'descripcion', max: 8000 })
  descripcion?: string;
  @boolean({ optional: true, column: 'es_hecho_canonico' })
  esHechoCanonico?: boolean;
  @text({ optional: true, column: 'estado_reporte', max: 8000 })
  estadoReporte?: string;
}
