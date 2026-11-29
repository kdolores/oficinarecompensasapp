import { entity, text, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class Tripulaciones extends Source({
  schema: 'dbo',
  table: 'tripulaciones',
  primaryKey: [],
}) {
  @text({ optional: true, column: 'tripulacion_id', max: 8000 })
  tripulacionId?: string;
  @text({ optional: true, max: 8000 }) nombre?: string;
}
