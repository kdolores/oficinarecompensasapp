// #region rayfin:app-owned — copied verbatim by the Rayfin CLI; edit freely.
//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import type {
  ConnectorConfigs,
  ConnectorsRuntime,
} from '@microsoft/rayfin-connectors';
import { connectorConfig as marinaLakehouseConfig } from '../../../../rayfin/connectors/marinalakehouse/schema.js';
import type { MarinaLakehouseSchema } from '../../../../rayfin/connectors/marinalakehouse/schema.js';
// #endregion rayfin:app-owned

export type AppConnectorsSchema = {
  marinalakehouse: MarinaLakehouseSchema;
};

export const connectorConfigs = {
  marinalakehouse: marinaLakehouseConfig,
} satisfies ConnectorConfigs<AppConnectorsSchema>;

export const connectorRuntimes: ConnectorsRuntime = {};
