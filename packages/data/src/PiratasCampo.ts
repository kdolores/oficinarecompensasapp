import {
  authenticated,
  date,
  decimal,
  entity,
  int,
  text,
  uuid,
} from '@microsoft/rayfin-core';

@entity()
@authenticated(['read', 'create'])
export class PiratasCampo {
  @uuid() id!: string;
  @text({ max: 20, unique: true }) pirata_id!: string;
  @text({ max: 200 }) nombre!: string;
  @text({ max: 200, optional: true }) alias?: string;
  @text({ max: 200, optional: true }) tripulacion?: string;
  @int() nivel_amenaza!: number;
  @decimal({ precision: 19, scale: 0, default: 0 }) recompensa_actual!: number;
  @text({ max: 40, default: 'Libre' }) estado!: string;
  @date() fecha_creacion!: Date;
  @text({ max: 320 }) oficial!: string;
}
