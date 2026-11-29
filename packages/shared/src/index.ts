export interface VerificacionesRecord {
  id: string;
  avistamiento_id: string;
  pirata_id: string;
  oficial: string;
  resultado: 'Verificado' | 'Falso aviso';
  fecha: Date | string;
}

export interface PropuestasRecompensaRecord {
  id: string;
  pirata_id: string;
  recompensa_anterior: number;
  recompensa_propuesta: number;
  oficial: string;
  fecha: Date | string;
  estado: 'Pendiente' | 'Aprobada' | 'Rechazada';
  aprobada_por?: string | null;
  rango_al_aprobar?: string | null;
  fecha_decision?: Date | string | null;
}

export interface PiratasCampoRecord {
  id: string;
  pirata_id: string;
  nombre: string;
  alias?: string | null;
  tripulacion?: string | null;
  nivel_amenaza: number;
  recompensa_actual: number;
  estado: string;
  fecha_creacion: Date | string;
  oficial: string;
}

export interface AvistamientosCampoRecord {
  id: string;
  avistamiento_id: string;
  pirata_id: string;
  fecha_hora: Date | string;
  lugar: string;
  tipo_incidente: string;
  gravedad: number;
  danios_berries: number;
  descripcion: string;
  reportado_por: string;
  confiabilidad: string;
  estado_reporte: string;
  oficial: string;
}

export type UniversalAppSchema = {
  Verificaciones: VerificacionesRecord;
  PropuestasRecompensa: PropuestasRecompensaRecord;
  PiratasCampo: PiratasCampoRecord;
  AvistamientosCampo: AvistamientosCampoRecord;
};
