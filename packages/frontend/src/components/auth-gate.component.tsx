//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { type ReactNode } from 'react';

import { useAuth } from '@/hooks/auth.context';

interface AuthGateProps {
  children: ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const {
    isLoading,
    isAuthenticated,
    canSignIn,
    signIn,
    isSigningIn,
    signInError,
    config,
    error,
  } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-sm text-muted-foreground">
          Conectando con Fabric…
        </div>
      </div>
    );
  }

  if (config.kind === 'not-deployed') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md text-center">
          <h2 className="mb-2 text-lg font-semibold text-foreground">
            Configura esta aplicación para iniciar sesión
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Esta vista previa necesita un backend de Fabric conectado. Revisa
            la configuración en Fabricator y vuelve a cargarla.
          </p>
        </div>
      </div>
    );
  }

  if (config.kind === 'incomplete') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md text-center">
          <h2 className="mb-2 text-lg font-semibold text-foreground">
            Falta la configuración de Rayfin
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            El entorno no recibió {config.missing.join(', ')}. Revisa la
            configuración de la aplicación y vuelve a cargarla.
          </p>
        </div>
      </div>
    );
  }

  if (config.kind === 'config-error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md text-center">
          <h2 className="mb-2 text-lg font-semibold text-foreground">
            No se pudo cargar la configuración de la aplicación
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            La aplicación se detuvo para no usar valores de otra etapa.
            Comprueba la configuración de esta etapa y vuelve a cargarla.
          </p>
          <p className="text-xs text-muted-foreground">{config.message}</p>
        </div>
      </div>
    );
  }

  if (error && !canSignIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-center shadow-lg">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
            Fabric App
          </p>
          <h2 className="mb-2 text-lg font-semibold text-card-foreground">
            No se pudo iniciar sesión
          </h2>
          <p className="text-sm text-muted-foreground">{error.message}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated && canSignIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-center shadow-lg">
          <div
            aria-hidden="true"
            className="mx-auto mb-4 grid h-10 w-10 grid-cols-2 gap-0.5"
          >
            <span className="bg-primary" />
            <span className="bg-primary/80" />
            <span className="bg-primary/70" />
            <span className="bg-primary/90" />
          </div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
            Aplicación de la Marina
          </p>
          <h2 className="mb-2 text-xl font-semibold text-card-foreground">
            {error
              ? 'No se pudo iniciar sesión automáticamente'
              : 'Identidad confirmada'}
          </h2>
          {error ? (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {error.message}
            </p>
          ) : (
            <p className="mb-6 text-sm text-muted-foreground">
              Inicia sesión con tu cuenta de Microsoft para abrir la oficina.
            </p>
          )}
          <button
            type="button"
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSigningIn}
            onClick={() => void signIn()}
          >
            {isSigningIn
              ? 'Signing in…'
              : error
                ? 'Volver a intentar con Microsoft'
                : 'Iniciar sesión con Microsoft'}
          </button>
          {signInError ? (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {signInError.message}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md text-center">
          <h2 className="mb-2 text-lg font-semibold text-foreground">
            El inicio de sesión no está disponible
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Esta oficina requiere una sesión autenticada. Revisa la
            configuración de acceso y vuelve a cargarla.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
