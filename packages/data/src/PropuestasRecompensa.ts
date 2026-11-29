import {
  authenticated,
  date,
  decimal,
  entity,
  text,
  uuid,
} from '@microsoft/rayfin-core';

@entity()
@authenticated(['read', 'create'])
@authenticated('update', {
  include: ['estado', 'aprobada_por', 'rango_al_aprobar', 'fecha_decision'],
})
export class PropuestasRecompensa {
  @uuid() id!: string;
  @text({ max: 100 }) pirata_id!: string;
  @decimal({ precision: 19, scale: 0 }) recompensa_anterior!: number;
  @decimal({ precision: 19, scale: 0 }) recompensa_propuesta!: number;
  @text({ max: 320 }) oficial!: string;
  @date() fecha!: Date;
  @text({ max: 20, default: 'Pendiente' })
  estado!: 'Pendiente' | 'Aprobada' | 'Rechazada';
  @text({ max: 320, optional: true }) aprobada_por?: string;
  @text({ max: 40, optional: true }) rango_al_aprobar?: string;
  @date({ optional: true }) fecha_decision?: Date;
}
