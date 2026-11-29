import { entity, date, int, text, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class Piratas extends Source({
  schema: 'dbo',
  table: 'piratas',
  primaryKey: [],
}) {
  @text({ optional: true, column: 'pirata_id', max: 8000 })
  pirataId?: string;
  @text({ optional: true, column: 'nombre', max: 8000 })
  nombre?: string;
  @text({ optional: true, column: 'alias', max: 8000 })
  alias?: string;
  @text({ optional: true, column: 'tripulacion_id', max: 8000 })
  tripulacionId?: string;
  @text({ optional: true, column: 'rol', max: 8000 }) rol?: string;
  @text({ optional: true, column: 'fruta_del_diablo', max: 8000 })
  frutaDelDiablo?: string;
  @text({ optional: true, column: 'tipo_fruta', max: 8000 })
  tipoFruta?: string;
  @text({ optional: true, column: 'estado', max: 8000 })
  estado?: string;
  @int({ optional: true, column: 'recompensa_actual' })
  recompensaActual?: number;
  @int({ optional: true, column: 'nivel_amenaza' })
  nivelAmenaza?: number;
  @text({ optional: true, column: 'condicion_cartel', max: 8000 })
  condicionCartel?: string;
  @int({ optional: true, column: 'primer_arco_id' })
  primerArcoId?: number;
  @text({ optional: true, column: 'ultima_isla_vista', max: 8000 })
  ultimaIslaVista?: string;
  @text({ optional: true, column: 'ultimo_mar_visto', max: 8000 })
  ultimoMarVisto?: string;
  @date({ optional: true, column: 'fecha_ultimo_avistamiento' })
  fechaUltimoAvistamiento?: Date;
  @int({ optional: true, column: 'ultimo_arco_id' })
  ultimoArcoId?: number;
}
