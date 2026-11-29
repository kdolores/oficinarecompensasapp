import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import type { VisualizationSpec } from '@microsoft/fabric-visuals';
import type { DataTable } from '@microsoft/fabric-visuals-core';
import {
  BadgeCheck,
  LoaderCircle,
  RefreshCw,
  X,
} from 'lucide-react';

import { getRayfinClient } from '@/lib/rayfin-client';
import { normalizeSearchText } from '@/lib/search';
import type {
  AvistamientosCampoRecord,
  PiratasCampoRecord,
  PropuestasRecompensaRecord,
  VerificacionesRecord,
} from '@rayfin-app/shared';

type Pirate = {
  pirataId?: string | null;
  nombre?: string | null;
  alias?: string | null;
  estado?: string | null;
  recompensaActual?: number | null;
  condicionCartel?: string | null;
  tripulacionId?: string | null;
  tripulacionNombre?: string | null;
  isFieldPirate?: boolean;
  ultimaIslaVista?: string | null;
  ultimoMarVisto?: string | null;
};

type PirateImage = {
  pirataId?: string | null;
  urlImagen?: string | null;
};

type Crew = {
  tripulacionId?: string | null;
  nombre?: string | null;
};

type HistoryEntry = {
  historialId?: string | null;
  fecha?: Date | string | null;
  recompensa?: number | null;
  recompensaAnterior?: number | null;
  incremento?: number | null;
  motivo?: string | null;
};

type SightingDamage = {
  avistamientoId?: string | null;
  pirataId?: string | null;
  daniosBerries?: number | null;
  gravedad?: number | null;
};

type FieldPirate = Pick<
  PiratasCampoRecord,
  | 'pirata_id'
  | 'nombre'
  | 'alias'
  | 'tripulacion'
  | 'nivel_amenaza'
  | 'recompensa_actual'
  | 'estado'
>;

type FieldSightingDamage = Pick<
  AvistamientosCampoRecord,
  'avistamiento_id' | 'pirata_id' | 'danios_berries' | 'gravedad'
>;

type Proposal = Pick<
  PropuestasRecompensaRecord,
  | 'id'
  | 'pirata_id'
  | 'recompensa_anterior'
  | 'recompensa_propuesta'
  | 'oficial'
  | 'fecha'
  | 'estado'
  | 'aprobada_por'
  | 'rango_al_aprobar'
  | 'fecha_decision'
>;

type Verification = Pick<
  VerificacionesRecord,
  'avistamiento_id' | 'pirata_id' | 'resultado'
>;

type SightingReference = {
  avistamientoId?: string | null;
  pirataId?: string | null;
};

type Detail = {
  history: HistoryEntry[];
  crewName: string | null;
  suggestion: number | null;
};

async function fetchAllPages<T>(
  loadPage: (
    cursor?: string
  ) => Promise<{
    items: T[];
    hasNextPage: boolean;
    endCursor?: string | null;
  }>
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | undefined;

  while (true) {
    const page = await loadPage(cursor);
    rows.push(...page.items);
    if (!page.hasNextPage) return rows;
    if (!page.endCursor || page.endCursor === cursor) {
      throw new Error('El archivo no devolvió un cursor válido para continuar.');
    }
    cursor = page.endCursor;
  }
}

function formatBerries(value: number): string {
  return `฿ ${new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 0,
  }).format(value)}`;
}

function initials(name?: string | null): string {
  return (
    (name?.trim().split(/\s+/).filter(Boolean).slice(0, 2) ?? [])
      .map((part) => part[0])
      .join('')
      .toLocaleUpperCase('es') || '??'
  );
}

function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Error inesperado al consultar los carteles.';
}

function asDate(value?: Date | string | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function toHistoryTable(history: HistoryEntry[]): DataTable {
  return {
    columns: [
      { name: 'fecha', displayName: 'Fecha' },
      {
        name: 'recompensa',
        displayName: 'Recompensa (฿)',
        format: '#,0',
      },
      { name: 'motivo', displayName: 'Motivo' },
    ],
    rows: history.flatMap((entry) => {
      const date = asDate(entry.fecha);
      if (!date || entry.recompensa == null) return [];
      return [
        [
          date.toISOString(),
          entry.recompensa,
          entry.motivo ?? 'Motivo no registrado',
        ],
      ];
    }),
  };
}

const historySpec: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
  description: 'Historial de recompensas del pirata',
  mark: {
    type: 'line',
    interpolate: 'step-after',
    point: { filled: true, size: 70 },
  },
  encoding: {
    x: {
      field: 'fecha',
      type: 'temporal',
      title: 'Fecha',
    },
    y: {
      field: 'recompensa',
      type: 'quantitative',
      title: 'Recompensa (฿)',
      axis: { format: '~s' },
    },
    tooltip: [
      { field: 'fecha', type: 'temporal', title: 'Fecha' },
      {
        field: 'recompensa',
        type: 'quantitative',
        title: 'Recompensa (฿)',
        format: '#,0',
      },
      { field: 'motivo', type: 'nominal', title: 'Motivo' },
    ],
  },
};

export function CartelesVigentes({
  verifications,
  official,
  proposals,
  onProposalCreated,
}: {
  verifications: readonly Verification[];
  official: string | null;
  proposals: readonly Proposal[];
  onProposalCreated: (proposal: Proposal) => void;
}) {
  const [pirates, setPirates] = useState<Pirate[]>([]);
  const [images, setImages] = useState<PirateImage[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [sightings, setSightings] = useState<SightingReference[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Pirate | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [proposalAmount, setProposalAmount] = useState('');
  const [savingProposal, setSavingProposal] = useState(false);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [imageFailures, setImageFailures] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const chartTheme = useCssTheme();

  const loadPosters = useCallback(async () => {
    try {
      const client = await getRayfinClient();
      setIsLoading(true);
      setError(null);
      const [allPirates, allFieldPirates, allImages, allCrews, allSightings] =
        await Promise.all([
          fetchAllPages<Pirate>((cursor) => {
            let query = client.connectors.marinalakehouse.Piratas.select([
              'pirataId',
              'nombre',
              'alias',
              'estado',
              'recompensaActual',
              'condicionCartel',
              'tripulacionId',
              'ultimaIslaVista',
              'ultimoMarVisto',
            ])
              .orderBy({ recompensaActual: 'desc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
          fetchAllPages<FieldPirate>((cursor) => {
            let query = client.data.PiratasCampo.select([
              'pirata_id',
              'nombre',
              'alias',
              'tripulacion',
              'nivel_amenaza',
              'recompensa_actual',
              'estado',
            ])
              .orderBy({ pirata_id: 'asc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
          fetchAllPages<PirateImage>((cursor) => {
            let query = client.connectors.marinalakehouse.PirataImagenes
              .select(['pirataId', 'urlImagen'])
              .orderBy({ pirataId: 'asc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
          fetchAllPages<Crew>((cursor) => {
            let query = client.connectors.marinalakehouse.Tripulaciones.select([
              'tripulacionId',
              'nombre',
            ])
              .orderBy({ tripulacionId: 'asc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
          fetchAllPages<SightingReference>((cursor) => {
            let query = client.connectors.marinalakehouse.Avistamientos.select([
              'avistamientoId',
              'pirataId',
            ])
              .orderBy({ avistamientoId: 'asc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
        ]);
      const mappedFieldPirates: Pirate[] = allFieldPirates.map((pirate) => ({
        pirataId: pirate.pirata_id,
        nombre: pirate.nombre,
        alias: pirate.alias,
        estado: pirate.estado,
        recompensaActual: pirate.recompensa_actual,
        tripulacionNombre: pirate.tripulacion,
        isFieldPirate: true,
      }));
      setPirates([
        ...allPirates.filter(
          (pirate) =>
            pirate.pirataId &&
            pirate.estado?.toLocaleLowerCase('es') !== 'fallecido'
        ).sort(
          (a, b) =>
            (b.recompensaActual ?? Number.NEGATIVE_INFINITY) -
            (a.recompensaActual ?? Number.NEGATIVE_INFINITY)
        ),
        ...mappedFieldPirates,
      ]);
      setImages(allImages);
      setCrews(allCrews);
      setSightings(allSightings);
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadPosters());
  }, [loadPosters]);

  const imageByPirate = useMemo(() => {
    const map = new Map<string, string>();
    for (const image of images) {
      if (image.pirataId && image.urlImagen && !map.has(image.pirataId)) {
        map.set(image.pirataId, image.urlImagen);
      }
    }
    return map;
  }, [images]);

  const proposalByPirate = useMemo(() => {
    const map = new Map<string, Proposal>();
    for (const proposal of proposals) {
      const previous = map.get(proposal.pirata_id);
      if (
        !previous ||
        (asDate(proposal.fecha)?.getTime() ?? 0) >
          (asDate(previous.fecha)?.getTime() ?? 0)
      ) {
        map.set(proposal.pirata_id, proposal);
      }
    }
    return map;
  }, [proposals]);

  const approvedProposalByPirate = useMemo(() => {
    const map = new Map<string, Proposal>();
    for (const proposal of proposals) {
      if (proposal.estado !== 'Aprobada') continue;
      const previous = map.get(proposal.pirata_id);
      if (
        !previous ||
        (asDate(proposal.fecha_decision ?? proposal.fecha)?.getTime() ?? 0) >
          (asDate(previous.fecha_decision ?? previous.fecha)?.getTime() ?? 0)
      ) {
        map.set(proposal.pirata_id, proposal);
      }
    }
    return map;
  }, [proposals]);

  const effectivePirates = useMemo(
    () =>
      pirates.map((pirate) => ({
        ...pirate,
        recompensaActual: pirate.pirataId
          ? approvedProposalByPirate.get(pirate.pirataId)?.recompensa_propuesta ??
            pirate.recompensaActual
          : pirate.recompensaActual,
      })).sort(
        (a, b) =>
          Number(b.recompensaActual ?? Number.NEGATIVE_INFINITY) -
          Number(a.recompensaActual ?? Number.NEGATIVE_INFINITY)
      ),
    [approvedProposalByPirate, pirates]
  );

  const filteredPirates = useMemo(() => {
    const query = normalizeSearchText(searchTerm.trim());
    if (!query) return effectivePirates;
    return effectivePirates.filter((pirate) => {
      const pirateId = pirate.pirataId ?? '';
      return (
        [pirate.nombre, pirate.alias, pirate.pirataId].some((value) =>
          normalizeSearchText(value ?? '').includes(query)
        ) ||
        sightings.some(
          (sighting) =>
            sighting.pirataId === pirateId &&
            normalizeSearchText(sighting.avistamientoId ?? '').includes(query)
        )
      );
    });
  }, [effectivePirates, searchTerm, sightings]);

  const crewById = useMemo(
    () =>
      new Map(
        crews
          .filter((crew) => crew.tripulacionId)
          .map((crew) => [crew.tripulacionId!, crew.nombre ?? ''])
      ),
    [crews]
  );

  const openPoster = useCallback(
    async (pirate: Pirate) => {
      setSelected(pirate);
      setDetail(null);
      setDetailError(null);
      setProposalError(null);
      setDetailLoading(true);

      try {
        if (!pirate.pirataId) {
          throw new Error('Este cartel no tiene ID de pirata asociado.');
        }
        const client = await getRayfinClient();
        const [history, pirateSightings, fieldSightings] = await Promise.all([
          fetchAllPages<HistoryEntry>((cursor) => {
            let query = client.connectors.marinalakehouse.HistorialRecompensas
              .select([
                'historialId',
                'fecha',
                'recompensa',
                'recompensaAnterior',
                'incremento',
                'motivo',
              ])
              .where({ pirataId: { eq: pirate.pirataId! } })
              .orderBy({ fecha: 'asc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
          fetchAllPages<SightingDamage>((cursor) => {
            let query = client.connectors.marinalakehouse.Avistamientos.select([
              'avistamientoId',
              'pirataId',
              'daniosBerries',
              'gravedad',
            ])
              .where({ pirataId: { eq: pirate.pirataId! } })
              .orderBy({ avistamientoId: 'asc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
          fetchAllPages<FieldSightingDamage>((cursor) => {
            let query = client.data.AvistamientosCampo.select([
              'avistamiento_id',
              'pirata_id',
              'danios_berries',
              'gravedad',
            ])
              .where({ pirata_id: { eq: pirate.pirataId! } })
              .orderBy({ avistamiento_id: 'asc' })
              .first(500);
            if (cursor) query = query.after(cursor);
            return query.executePaginated();
          }),
        ]);

        const verifiedIds = new Set(
          verifications
            .filter(
              (verification) =>
                verification.pirata_id === pirate.pirataId &&
                verification.resultado === 'Verificado'
            )
            .map((verification) => verification.avistamiento_id)
        );
        const allDamageSightings = [
          ...pirateSightings,
          ...fieldSightings.map(
            (sighting): SightingDamage => ({
              avistamientoId: sighting.avistamiento_id,
              pirataId: sighting.pirata_id,
              daniosBerries: sighting.danios_berries,
              gravedad: sighting.gravedad,
            })
          ),
        ];
        const damageAdjustment = allDamageSightings.reduce(
          (total, sighting) =>
            sighting.avistamientoId &&
            verifiedIds.has(sighting.avistamientoId)
              ? total +
                (Number(sighting.daniosBerries ?? 0) *
                  Number(sighting.gravedad ?? 0)) /
                  5
              : total,
          0
        );
        const currentBounty = pirate.recompensaActual;
        const suggestion =
          currentBounty == null
            ? null
            : Math.round((currentBounty + damageAdjustment) / 1_000_000) *
              1_000_000;

        const approvalHistory = proposals
          .filter(
            (proposal) =>
              proposal.pirata_id === pirate.pirataId &&
              proposal.estado === 'Aprobada'
          )
          .map((proposal): HistoryEntry => ({
            fecha: proposal.fecha_decision ?? proposal.fecha,
            recompensaAnterior: proposal.recompensa_anterior,
            recompensa: proposal.recompensa_propuesta,
            motivo: `Aprobada por el Capitán ${proposal.aprobada_por ?? proposal.oficial}`,
          }));
        setDetail({
          history: [...history, ...approvalHistory].sort(
            (a, b) =>
              (asDate(a.fecha)?.getTime() ?? 0) -
              (asDate(b.fecha)?.getTime() ?? 0)
          ),
          crewName: pirate.tripulacionNombre ?? (pirate.tripulacionId
            ? crewById.get(pirate.tripulacionId) ?? null
            : null),
          suggestion,
        });
        setProposalAmount(suggestion == null ? '' : String(suggestion));
      } catch (detailLoadError) {
        setDetailError(errorText(detailLoadError));
      } finally {
        setDetailLoading(false);
      }
    },
    [crewById, proposals, verifications]
  );

  useEffect(() => {
    if (!selected) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setSelected(null);
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selected]);

  async function saveProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected?.pirataId || selected.recompensaActual == null) {
      setProposalError('No se puede proponer una recompensa sin los datos actuales del cartel.');
      return;
    }
    const amount = Number(proposalAmount);
    if (!Number.isSafeInteger(amount) || amount < 0) {
      setProposalError('Introduce una recompensa válida en berries.');
      return;
    }
    if (!official) {
      setProposalError('No se pudo identificar al oficial de guardia. Vuelve a iniciar sesión.');
      return;
    }

    setSavingProposal(true);
    setProposalError(null);
    try {
      const client = await getRayfinClient();
      const saved = await client.data.PropuestasRecompensa.create({
        pirata_id: selected.pirataId,
        recompensa_anterior: selected.recompensaActual,
        recompensa_propuesta: amount,
        oficial: official,
        fecha: new Date(),
        estado: 'Pendiente',
      });
      onProposalCreated(saved);
    } catch (saveError) {
      setProposalError(errorText(saveError));
    } finally {
      setSavingProposal(false);
    }
  }

  return (
    <section className="mt-800" aria-labelledby="posters-title">
      <div className="flex flex-col gap-300 border-b border-border pb-400 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-monospace text-200 tracking-widest text-primary">
            ARCHIVO PÚBLICO · ORDEN DE CAPTURA
          </p>
          <h2
            id="posters-title"
            className="mt-200 font-heading text-600 font-semibold text-foreground"
          >
            Carteles vigentes
          </h2>
          <p className="mt-100 text-300 text-muted-foreground">
            Lista oficial de buscados. La imprenta no acepta reclamaciones por
            recortes.
          </p>
        </div>
        {!error && !isLoading ? (
          <p className="font-monospace text-200 text-muted-foreground">
            {filteredPirates.length.toLocaleString('es-ES')} carteles en circulación
          </p>
        ) : null}
      </div>

      <label className="mt-400 block font-monospace text-200 tracking-wide text-muted-foreground">
        BUSCAR EN LOS ARCHIVOS
        <input
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Buscar por nombre, alias o ID…"
          className="mt-200 min-h-900 w-full border border-input bg-background px-300 font-monospace text-300 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      {error ? (
        <div
          role="alert"
          className="mt-400 flex flex-col gap-300 border border-destructive/50 bg-destructive/10 p-400 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="font-semibold text-destructive">
              No se pudieron cargar los carteles.
            </p>
            <p className="mt-100 break-words text-300 text-foreground">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadPosters()}
            className="inline-flex min-h-900 shrink-0 items-center justify-center gap-200 border border-border px-300 text-300 text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw aria-hidden="true" className="icon-size-200" />
            Reintentar
          </button>
        </div>
      ) : isLoading ? (
        <div
          aria-live="polite"
          className="mt-400 flex min-h-48 items-center justify-center border border-border bg-card p-500 text-center"
        >
          <p className="font-monospace text-300 text-muted-foreground">
            Revisando la imprenta. El papeleo va primero, como siempre.
          </p>
        </div>
      ) : filteredPirates.length === 0 ? (
        <div className="mt-400 border border-dashed border-border bg-card p-500 text-center text-300 text-muted-foreground">
          {searchTerm.trim()
            ? 'Ningún pirata con ese nombre en los archivos del cuartel'
            : 'No hay carteles vigentes en el archivo. El mundo parece sospechosamente tranquilo.'}
        </div>
      ) : (
        <div className="mt-400 grid grid-cols-1 items-start gap-500 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPirates.map((pirate, index) => {
            const pirateId = pirate.pirataId!;
            const proposal = proposalByPirate.get(pirateId);
            const proposalStatus = proposal?.estado || 'Pendiente';
            const imageUrl = imageByPirate.get(pirateId);
            const showImage =
              imageUrl !== undefined && !imageFailures.has(imageUrl);

            return (
              <button
                key={pirateId}
                type="button"
                aria-haspopup="dialog"
                aria-label={`Abrir cartel de ${pirate.nombre ?? pirateId}`}
                onClick={() => void openPoster(pirate)}
                className={`group relative mx-auto flex w-full max-w-80 rotate-1 flex-col items-stretch border-2 border-poster-border bg-paper p-200 text-paper-foreground shadow-4 transition-transform hover:z-10 hover:rotate-0 hover:scale-[1.02] focus-visible:z-10 focus-visible:rotate-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  index % 2 ? '-rotate-1' : ''
                }`}
              >
                {proposal && proposalStatus === 'Pendiente' ? (
                  <span className="absolute -right-300 top-400 z-10 -rotate-12 border-2 border-destructive bg-destructive px-200 py-100 text-center font-poster text-100 leading-100 text-destructive-foreground shadow-4">
                    PROPUESTA
                    <span className="block font-monospace text-100 leading-100">
                      {formatBerries(proposal.recompensa_propuesta)}
                    </span>
                  </span>
                ) : proposal && proposalStatus === 'Aprobada' ? (
                  <span className="absolute -right-300 top-400 z-10 -rotate-12 border-2 border-primary bg-primary px-200 py-100 text-center font-poster text-100 leading-100 text-primary-foreground shadow-4">
                    RECOMPENSA
                    <span className="block font-monospace text-100 leading-100">
                      ACTUALIZADA
                    </span>
                  </span>
                ) : null}
                <span className="text-center font-poster text-400 leading-400 tracking-widest">
                  SE BUSCA
                </span>
                {pirate.isFieldPirate ? (
                  <span className="mt-100 border border-primary/60 bg-primary/10 px-200 py-100 text-center font-monospace text-100 font-semibold tracking-wide text-primary">
                    NUEVO EN LOS ARCHIVOS
                  </span>
                ) : null}
                <span className="mt-100 block aspect-square overflow-hidden border border-poster-border bg-paper-foreground/10">
                  {showImage ? (
                    <img
                      src={imageUrl}
                      alt={`Retrato asociado al cartel de ${pirate.nombre ?? 'pirata'}`}
                      loading="lazy"
                      onError={() =>
                        setImageFailures((current) => {
                          const next = new Set(current);
                          if (imageUrl) next.add(imageUrl);
                          return next;
                        })
                      }
                      className={`h-full w-full object-cover ${
                        imageUrl?.startsWith('/carteles/')
                          ? 'object-[center_20%]'
                          : 'object-[center_12%]'
                      }`}
                    />
                  ) : (
                    <span className="flex h-full flex-col items-center justify-center gap-100 p-200 text-center">
                      <span className="font-poster text-500 leading-500">
                        {initials(pirate.nombre)}
                      </span>
                      <span className="font-monospace text-100 tracking-wide">
                        SIN FOTOGRAFÍA CONFIRMADA
                      </span>
                    </span>
                  )}
                </span>
                <span className="mt-100 text-center font-monospace text-100 tracking-widest">
                  {pirate.condicionCartel ?? 'CONDICIÓN NO INDICADA'}
                </span>
                <span className="mt-100 break-words text-center font-poster text-300 leading-400 font-bold">
                  {pirate.nombre?.toLocaleUpperCase('es') ?? 'NOMBRE NO DISPONIBLE'}
                </span>
                {pirate.alias ? (
                  <span className="mt-100 text-center font-monospace text-100">
                    «{pirate.alias}»
                  </span>
                ) : null}
                <span className="mt-200 border-t border-poster-border/60 pt-200 text-center font-monospace text-300 font-semibold">
                  {pirate.recompensaActual == null
                    ? 'RECOMPENSA NO REGISTRADA'
                    : formatBerries(pirate.recompensaActual)}
                </span>
                <span className="mt-100 text-center font-poster text-200 tracking-[0.3em]">
                  MARINA
                </span>
              </button>
            );
          })}
        </div>
      )}

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background/80 p-300 backdrop-blur-sm sm:p-600"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="poster-detail-title"
            className="my-auto max-h-[90vh] w-full max-w-3xl overflow-y-auto border border-border bg-card shadow-16"
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-300 border-b border-border bg-card p-400">
              <div>
                <p className="font-monospace text-200 tracking-widest text-primary">
                  EXPEDIENTE DE RECOMPENSA · {selected.pirataId}
                </p>
                <h3
                  id="poster-detail-title"
                  className="mt-100 font-heading text-500 font-semibold text-foreground"
                >
                  {selected.nombre ?? 'Pirata sin identificar'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar expediente"
                onClick={() => setSelected(null)}
                className="inline-flex min-h-900 min-w-900 items-center justify-center border border-border text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" className="icon-size-200" />
              </button>
            </div>

            <div className="space-y-500 p-400 sm:p-500">
              {detailLoading ? (
                <div
                  aria-live="polite"
                  className="flex min-h-48 items-center justify-center"
                >
                  <div className="text-center">
                    <LoaderCircle
                      aria-hidden="true"
                      className="mx-auto icon-size-500 animate-spin text-primary motion-reduce:animate-none"
                    />
                    <p className="mt-300 font-monospace text-200 text-muted-foreground">
                      Consultando archivos relacionados…
                    </p>
                  </div>
                </div>
              ) : detailError ? (
                <p role="alert" className="text-300 text-destructive">
                  No se pudo cargar el expediente: {detailError}
                </p>
              ) : detail ? (
                <>
                  <div className="grid gap-300 sm:grid-cols-3">
                    <DetailValue
                      label="TRIPULACIÓN"
                      value={
                        detail.crewName ??
                        (selected.tripulacionId
                          ? 'No aparece en el registro'
                          : 'Sin tripulación registrada')
                      }
                    />
                    <DetailValue
                      label="ÚLTIMO LUGAR VISTO"
                      value={
                        [selected.ultimaIslaVista, selected.ultimoMarVisto]
                          .filter(Boolean)
                          .join(' · ') || 'No consta en el expediente'
                      }
                    />
                    <DetailValue
                      label="RECOMPENSA ACTUAL"
                      value={
                        selected.recompensaActual == null
                          ? 'No registrada'
                          : formatBerries(selected.recompensaActual)
                      }
                    />
                  </div>

                  <section aria-labelledby="bounty-history-title">
                    <div className="mb-200">
                      <h4
                        id="bounty-history-title"
                        className="font-heading text-400 font-semibold text-foreground"
                      >
                        Historial de recompensas
                      </h4>
                      <p className="mt-100 text-200 text-muted-foreground">
                        Actualizaciones archivadas en el Lakehouse.
                      </p>
                    </div>
                    {detail.history.length === 0 ? (
                      <div className="flex min-h-44 items-center justify-center border border-dashed border-border text-300 text-muted-foreground">
                        No hay registros históricos para este expediente.
                      </div>
                    ) : (
                      <div className="h-64 min-h-64 border border-border bg-background p-200">
                        <VegaVisual
                          spec={historySpec}
                          data={toHistoryTable(detail.history)}
                          theme={chartTheme}
                          style={{ height: '100%' }}
                        />
                      </div>
                    )}
                  </section>

                  <section className="border border-primary/40 bg-primary/5 p-400">
                    <p className="font-monospace text-200 tracking-wide text-primary">
                      ESTIMACIÓN INTERNA · NO ES UNA ORDEN DE CAPTURA
                    </p>
                    <h4 className="mt-200 font-heading text-400 font-semibold text-foreground">
                      Recompensa sugerida
                    </h4>
                    <p className="mt-100 font-monospace text-hero-700 leading-hero-700 font-semibold text-primary">
                      {detail.suggestion == null
                        ? 'No calculable'
                        : formatBerries(detail.suggestion)}
                    </p>
                    <p className="mt-100 text-200 leading-200 text-muted-foreground">
                      Parte de la recompensa vigente y suma daños ponderados
                      por gravedad, solo en avistamientos verificados. Redondeo
                      al millón más cercano.
                    </p>

                    <form
                      className="mt-400 flex flex-col gap-300 sm:flex-row sm:items-end"
                      onSubmit={(event) => void saveProposal(event)}
                    >
                      <label className="flex-1 text-200 text-foreground">
                        Monto propuesto (฿)
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1000000"
                          value={proposalAmount}
                          onChange={(event) =>
                            setProposalAmount(event.target.value)
                          }
                          disabled={detail.suggestion == null || savingProposal}
                          className="mt-100 min-h-900 w-full border border-input bg-background px-300 font-monospace text-300 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={detail.suggestion == null || savingProposal}
                        className="inline-flex min-h-900 items-center justify-center gap-200 border border-primary bg-primary px-400 text-300 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {savingProposal ? (
                          <LoaderCircle
                            aria-hidden="true"
                            className="icon-size-200 animate-spin motion-reduce:animate-none"
                          />
                        ) : (
                          <BadgeCheck aria-hidden="true" className="icon-size-200" />
                        )}
                        Proponer nueva recompensa
                      </button>
                    </form>
                    {proposalError ? (
                      <p role="alert" className="mt-300 text-200 text-destructive">
                        {proposalError}
                      </p>
                    ) : null}
                  </section>
                </>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border bg-background p-300">
      <p className="font-monospace text-200 tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-100 font-monospace text-300 text-foreground">{value}</p>
    </div>
  );
}
