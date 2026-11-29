import type { GraphQLBackedConnector } from '@microsoft/rayfin-connector-fabric-graphql';
import type { ConnectorConfig } from '@microsoft/rayfin-connectors';

import { Avistamientos } from './Avistamientos.js';
import { HistorialRecompensas } from './HistorialRecompensas.js';
import { PirataImagenes } from './PirataImagenes.js';
import { Piratas } from './Piratas.js';
import { Tripulaciones } from './Tripulaciones.js';

export { Avistamientos } from './Avistamientos.js';
export { HistorialRecompensas } from './HistorialRecompensas.js';
export { PirataImagenes } from './PirataImagenes.js';
export { Piratas } from './Piratas.js';
export { Tripulaciones } from './Tripulaciones.js';

export const connectorConfig = {
  connector: 'fabric-sqlanalytics',
  operations: ['read'],
  entities: {
    Avistamientos,
    HistorialRecompensas,
    PirataImagenes,
    Piratas,
    Tripulaciones,
  },
} as const satisfies ConnectorConfig;

export type MarinaLakehouseSchema = GraphQLBackedConnector<
  {
    Avistamientos: typeof Avistamientos;
    HistorialRecompensas: typeof HistorialRecompensas;
    PirataImagenes: typeof PirataImagenes;
    Piratas: typeof Piratas;
    Tripulaciones: typeof Tripulaciones;
  },
  typeof connectorConfig
>;
