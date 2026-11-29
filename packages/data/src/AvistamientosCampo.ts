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
export class AvistamientosCampo {
  @uuid() id!: string;
  @text({ max: 80, unique: true }) avistamiento_id!: string;
  @text({ max: 100 }) pirata_id!: string;
  @date() fecha_hora!: Date;
  @text({ max: 300 }) lugar!: string;
  @text({ max: 150 }) tipo_incidente!: string;
  @int() gravedad!: number;
  @decimal({ precision: 19, scale: 0 }) danios_berries!: number;
  @text({ max: 4000 }) descripcion!: string;
  @text({ max: 100, default: 'Reporte de campo' }) reportado_por!: string;
  @text({ max: 40, default: 'Alta' }) confiabilidad!: string;
  @text({ max: 40, default: 'Pendiente de verificación' })
  estado_reporte!: string;
  @text({ max: 320 }) oficial!: string;
}
