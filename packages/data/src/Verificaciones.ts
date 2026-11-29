import {
  authenticated,
  date,
  entity,
  text,
  uuid,
} from '@microsoft/rayfin-core';

@entity()
@authenticated(['read', 'create'])
export class Verificaciones {
  @uuid() id!: string;
  @text({ max: 100, unique: true }) avistamiento_id!: string;
  @text({ max: 100 }) pirata_id!: string;
  @text({ max: 320 }) oficial!: string;
  @text({ max: 40 }) resultado!: 'Verificado' | 'Falso aviso';
  @date() fecha!: Date;
}
