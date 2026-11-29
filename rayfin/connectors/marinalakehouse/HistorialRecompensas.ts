import { entity, date, int, text, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class HistorialRecompensas extends Source({
  schema: 'dbo',
  table: 'historial_recompensas',
  primaryKey: [],
}) {
  @text({ optional: true, column: 'historial_id', max: 8000 })
  historialId?: string;
  @text({ optional: true, column: 'pirata_id', max: 8000 })
  pirataId?: string;
  @date({ optional: true }) fecha?: Date;
  @int({ optional: true, column: 'arco_id' }) arcoId?: number;
  @int({ optional: true }) recompensa?: number;
  @int({ optional: true, column: 'recompensa_anterior' })
  recompensaAnterior?: number;
  @int({ optional: true }) incremento?: number;
  @text({ optional: true, max: 8000 }) motivo?: string;
}
