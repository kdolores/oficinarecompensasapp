import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  Anchor,
  AlertTriangle,
  BadgeCheck,
  CircleHelp,
  FileCheck2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react';

import { CartelesVigentes } from '@/CartelesVigentes';
import { getRayfinClient } from '@/lib/rayfin-client';
import { normalizeSearchText } from '@/lib/search';
import type {
  AvistamientosCampoRecord,
  PiratasCampoRecord,
  PropuestasRecompensaRecord,
  VerificacionesRecord,
} from '@rayfin-app/shared';

type SightingRow = {
  avistamientoId?: string | null;
  pirataId?: string | null;
  fechaHora?: Date | string | null;
  isla?: string | null;
  mar?: string | null;
  reportadoPor?: string | null;
  confiabilidad?: string | null;
  tipoIncidente?: string | null;
  gravedad?: number | null;
  daniosBerries?: number | null;
  descripcion?: string | null;
  estadoReporte?: string | null;
  isFieldReport?: boolean;
};

type PirateRow = {
  pirataId?: string | null;
  nombre?: string | null;
  alias?: string | null;
  nivelAmenaza?: number | null;
  estado?: string | null;
  recompensaActual?: number | null;
  tripulacionNombre?: string | null;
  isFieldPirate?: boolean;
};

type PirateImageRow = {
  pirataId?: string | null;
  urlImagen?: string | null;
};

type JoinedSighting = {
  sighting: SightingRow;
  pirate: PirateRow;
  isFieldReport?: boolean;
};

type FieldPirate = Pick<
  PiratasCampoRecord,
  | 'id'
  | 'pirata_id'
  | 'nombre'
  | 'alias'
  | 'tripulacion'
  | 'nivel_amenaza'
  | 'recompensa_actual'
  | 'estado'
>;
type FieldSighting = Pick<
  AvistamientosCampoRecord,
  | 'id'
  | 'avistamiento_id'
  | 'pirata_id'
  | 'fecha_hora'
  | 'lugar'
  | 'tipo_incidente'
  | 'gravedad'
  | 'danios_berries'
  | 'descripcion'
  | 'reportado_por'
  | 'confiabilidad'
  | 'estado_reporte'
>;
type FieldReportDraft = {
  pirateId?: string;
  newPirate?: {
    name: string;
    alias: string;
    crew: string;
    threatLevel: number;
  };
  place: string;
  incidentType: string;
  severity: number;
  damages: number;
  description: string;
};
type SightingTypeRow = { tipoIncidente?: string | null };

type SeverityFilter = 'todas' | 'grave' | 'media' | 'leve';
type Section = 'inicio' | 'avistamientos' | 'expedientes';
type Verification = Pick<
  VerificacionesRecord,
  'id' | 'avistamiento_id' | 'pirata_id' | 'oficial' | 'resultado' | 'fecha'
>;
type RewardProposal = Pick<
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

const OFFICIAL_NAME = 'Jorge Muchaypiña';
const OFFICIAL_IMAGE_URL = '/carteles/jorge-muchaypina.jpg';
const OFFICER_RANKS = [
  { name: 'Comandante', minimum: 0 },
  { name: 'Capitán', minimum: 10 },
  { name: 'Comodoro', minimum: 20 },
  { name: 'Contraalmirante', minimum: 30 },
  { name: 'Vicealmirante', minimum: 40 },
  { name: 'Almirante', minimum: 50 },
  { name: 'Almirante de Flota', minimum: 60 },
] as const;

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
      throw new Error('La consulta no devolvió un cursor válido para continuar.');
    }
    cursor = page.endCursor;
  }
}

function timestamp(value?: Date | string | null): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function relativeTime(value?: Date | string | null): string {
  if (!value || !timestamp(value)) return 'fecha no disponible';
  const secondsAgo = (Date.now() - timestamp(value)) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
    ['second', 1],
  ];
  const formatter = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

  for (const [unit, secondsPerUnit] of units) {
    if (Math.abs(secondsAgo) >= secondsPerUnit) {
      return formatter.format(
        Math.round(-secondsAgo / secondsPerUnit),
        unit
      );
    }
  }

  return 'ahora mismo';
}

function formatBerries(value: number): string {
  const tiers: [number, string][] = [
    [1_000_000_000, 'B'],
    [1_000_000, 'M'],
    [1_000, 'K'],
  ];
  const tier = tiers.find(([threshold]) => value >= threshold);
  const amount = tier ? value / tier[0] : value;
  return `฿ ${new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
  }).format(amount)}${tier?.[1] ?? ''}`;
}

function initials(name?: string | null): string {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toLocaleUpperCase('es') || '??'
  );
}

function dateIsToday(value: Date | string): boolean {
  const date = new Date(value);
  const today = new Date();
  return (
    Number.isFinite(date.getTime()) &&
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Error inesperado al comunicarse con el servicio.';
}

function App() {
  const [sightings, setSightings] = useState<JoinedSighting[]>([]);
  const [pirates, setPirates] = useState<PirateRow[]>([]);
  const [pirateImages, setPirateImages] = useState<PirateImageRow[]>([]);
  const [incidentTypes, setIncidentTypes] = useState<string[]>([]);
  const [fieldReportOpen, setFieldReportOpen] = useState(false);
  const [fieldReportToast, setFieldReportToast] = useState<string | null>(null);
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [rewardProposals, setRewardProposals] = useState<RewardProposal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [proposalDecisionError, setProposalDecisionError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingProposalId, setSavingProposalId] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] =
    useState<SeverityFilter>('todas');
  const [reporterFilter, setReporterFilter] = useState<string | null>(null);
  const [sightingSearch, setSightingSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeSection, setActiveSection] = useState<Section>('inicio');
  const [regulationOpen, setRegulationOpen] = useState(false);
  const sightingSearchRef = useRef<HTMLInputElement>(null);
  const regulationButtonRef = useRef<HTMLButtonElement>(null);
  const pendingSearchFocus = useRef(false);
  const queueCardRefs = useRef<(HTMLElement | null)[]>([]);
  const activeQueueIndex = useRef(0);
  const previousRank = useRef<string | null>(null);
  const rankToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rewardToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldReportToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [rankToast, setRankToast] = useState<string | null>(null);
  const [unlockToast, setUnlockToast] = useState<string | null>(null);
  const [rewardToast, setRewardToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const client = await getRayfinClient();
      setIsLoading(true);
      setLoadError(null);
      const [
        reports,
        pirates,
        images,
        savedVerifications,
        savedProposals,
        savedFieldPirates,
        savedFieldSightings,
        sourceSightingTypes,
      ] = await Promise.all([
        fetchAllPages<SightingRow>((cursor) => {
          let query = client.connectors.marinalakehouse.Avistamientos
            .select([
              'avistamientoId',
              'pirataId',
              'fechaHora',
              'isla',
              'mar',
              'reportadoPor',
              'confiabilidad',
              'tipoIncidente',
              'gravedad',
              'daniosBerries',
              'descripcion',
              'estadoReporte',
            ])
            .where({ estadoReporte: { eq: 'Pendiente de verificación' } })
            .orderBy({ avistamientoId: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAllPages<PirateRow>((cursor) => {
          let query = client.connectors.marinalakehouse.Piratas.select([
            'pirataId',
            'nombre',
            'alias',
            'nivelAmenaza',
            'estado',
            'recompensaActual',
          ])
            .orderBy({ pirataId: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAllPages<PirateImageRow>((cursor) => {
          let query = client.connectors.marinalakehouse.PirataImagenes
            .select(['pirataId', 'urlImagen'])
            .orderBy({ pirataId: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAllPages<Verification>((cursor) => {
          let query = client.data.Verificaciones.select([
            'id',
            'avistamiento_id',
            'pirata_id',
            'oficial',
            'resultado',
            'fecha',
          ])
            .orderBy({ fecha: 'desc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAllPages<RewardProposal>((cursor) => {
          let query = client.data.PropuestasRecompensa.select([
            'id',
            'pirata_id',
            'recompensa_anterior',
            'recompensa_propuesta',
            'oficial',
            'fecha',
            'estado',
            'aprobada_por',
            'rango_al_aprobar',
            'fecha_decision',
          ])
            .orderBy({ fecha: 'desc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAllPages<FieldPirate>((cursor) => {
          let query = client.data.PiratasCampo.select([
            'id',
            'pirata_id',
            'nombre',
            'alias',
            'tripulacion',
            'nivel_amenaza',
            'recompensa_actual',
            'estado',
          ])
            .orderBy({ pirata_id: 'asc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAllPages<FieldSighting>((cursor) => {
          let query = client.data.AvistamientosCampo.select([
            'id',
            'avistamiento_id',
            'pirata_id',
            'fecha_hora',
            'lugar',
            'tipo_incidente',
            'gravedad',
            'danios_berries',
            'descripcion',
            'reportado_por',
            'confiabilidad',
            'estado_reporte',
          ])
            .orderBy({ fecha_hora: 'desc' })
            .first(100);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
        fetchAllPages<SightingTypeRow>((cursor) => {
          let query = client.connectors.marinalakehouse.Avistamientos
            .select(['avistamientoId', 'tipoIncidente'])
            .orderBy({ avistamientoId: 'asc' })
            .first(500);
          if (cursor) query = query.after(cursor);
          return query.executePaginated();
        }),
      ]);

      const localPirates: PirateRow[] = savedFieldPirates.map((pirate) => ({
        pirataId: pirate.pirata_id,
        nombre: pirate.nombre,
        alias: pirate.alias,
        nivelAmenaza: pirate.nivel_amenaza,
        estado: pirate.estado,
        recompensaActual: pirate.recompensa_actual,
        tripulacionNombre: pirate.tripulacion,
        isFieldPirate: true,
      }));
      const allPirates = [...pirates, ...localPirates];
      const piratesById = new Map(
        allPirates
          .filter((pirate) => pirate.pirataId)
          .map((pirate) => [pirate.pirataId!, pirate])
      );
      const lakehouseJoined = reports.flatMap((sighting) => {
        const pirate = sighting.pirataId
          ? piratesById.get(sighting.pirataId)
          : undefined;
        return pirate ? [{ sighting, pirate, isFieldReport: false }] : [];
      });
      const fieldJoined = savedFieldSightings.flatMap((fieldSighting) => {
        const pirate = piratesById.get(fieldSighting.pirata_id);
        if (!pirate) return [];
        const sighting: SightingRow = {
          avistamientoId: fieldSighting.avistamiento_id,
          pirataId: fieldSighting.pirata_id,
          fechaHora: fieldSighting.fecha_hora,
          isla: fieldSighting.lugar,
          reportadoPor: fieldSighting.reportado_por,
          confiabilidad: fieldSighting.confiabilidad,
          tipoIncidente: fieldSighting.tipo_incidente,
          gravedad: fieldSighting.gravedad,
          daniosBerries: fieldSighting.danios_berries,
          descripcion: fieldSighting.descripcion,
          estadoReporte: fieldSighting.estado_reporte,
          isFieldReport: true,
        };
        return [{ sighting, pirate, isFieldReport: true }];
      });

      setSightings([...lakehouseJoined, ...fieldJoined]);
      setPirates(allPirates);
      setPirateImages(images);
      setVerifications(savedVerifications);
      setRewardProposals(savedProposals);
      setIncidentTypes(
        Array.from(
          new Set(
            [
              ...sourceSightingTypes.map((sighting) => sighting.tipoIncidente),
              ...savedFieldSightings.map((sighting) => sighting.tipo_incidente),
            ]
              .filter((value): value is string => Boolean(value?.trim()))
          )
        ).sort((a, b) => a.localeCompare(b, 'es'))
      );
    } catch (error) {
      setLoadError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadData());
  }, [loadData]);

  const verifiedSightingIds = useMemo(
    () => new Set(verifications.map((verification) => verification.avistamiento_id)),
    [verifications]
  );

  const pendingSightings = useMemo(
    () =>
      sightings
        .filter(
          ({ sighting }) =>
            sighting.estadoReporte === 'Pendiente de verificación' &&
            sighting.avistamientoId &&
            !verifiedSightingIds.has(sighting.avistamientoId)
        )
        .sort((a, b) => {
          const severity =
            Number(b.sighting.gravedad ?? 0) -
            Number(a.sighting.gravedad ?? 0);
          return (
            severity ||
            timestamp(b.sighting.fechaHora) - timestamp(a.sighting.fechaHora)
          );
        }),
    [sightings, verifiedSightingIds]
  );

  const visibleSightings = useMemo(
    () =>
      pendingSightings.filter(({ sighting, pirate }) => {
        const severity = Number(sighting.gravedad ?? 0);
        const matchesSeverity =
          severityFilter === 'todas' ||
          (severityFilter === 'grave' && severity >= 4 && severity <= 5) ||
          (severityFilter === 'media' && severity >= 2 && severity <= 3) ||
          (severityFilter === 'leve' && severity === 1);
        const matchesReporter =
          reporterFilter === null ||
          (sighting.reportadoPor || 'Sin fuente identificada') === reporterFilter;
        const query = normalizeSearchText(sightingSearch.trim());
        const matchesSearch =
          !query ||
          [
            sighting.avistamientoId,
            sighting.pirataId,
            pirate.nombre,
            pirate.alias,
          ].some((value) =>
            normalizeSearchText(value ?? '').includes(query)
          );
        return matchesSeverity && matchesReporter && matchesSearch;
      }),
    [pendingSightings, reporterFilter, severityFilter, sightingSearch]
  );

  const pirateImageById = useMemo(() => {
    const imagesById = new Map<string, string>();
    for (const image of pirateImages) {
      if (image.pirataId && image.urlImagen && !imagesById.has(image.pirataId)) {
        imagesById.set(image.pirataId, image.urlImagen);
      }
    }
    return imagesById;
  }, [pirateImages]);

  const latestRewardProposals = useMemo(
    () =>
      rewardProposals
        .slice()
        .sort((a, b) => timestamp(b.fecha) - timestamp(a.fecha))
        .slice(0, 5),
    [rewardProposals]
  );
  const approvedRewardByPirate = useMemo(() => {
    const approved = new Map<string, RewardProposal>();
    for (const proposal of rewardProposals) {
      if (proposal.estado !== 'Aprobada') continue;
      const previous = approved.get(proposal.pirata_id);
      if (
        !previous ||
        timestamp(proposal.fecha_decision ?? proposal.fecha) >
          timestamp(previous.fecha_decision ?? previous.fecha)
      ) {
        approved.set(proposal.pirata_id, proposal);
      }
    }
    return approved;
  }, [rewardProposals]);
  const currentBountyByPirate = useMemo(
    () =>
      new Map(
        [...approvedRewardByPirate].map(([pirateId, proposal]) => [
          pirateId,
          proposal.recompensa_propuesta,
        ])
      ),
    [approvedRewardByPirate]
  );
  const topFreePirates = useMemo(
    () =>
      pirates
        .filter(
          (pirate, index, all) =>
            pirate.estado === 'Libre' &&
            pirate.pirataId &&
            all.findIndex((other) => other.pirataId === pirate.pirataId) === index
        )
        .map((pirate) => ({
          ...pirate,
          recompensaActual: pirate.pirataId
            ? currentBountyByPirate.get(pirate.pirataId) ?? pirate.recompensaActual
            : pirate.recompensaActual,
        }))
        .sort(
          (a, b) =>
            Number(b.recompensaActual ?? 0) -
            Number(a.recompensaActual ?? 0)
        )
        .slice(0, 5),
    [currentBountyByPirate, pirates]
  );
  const pirateById = useMemo(
    () =>
      new Map(
        pirates
          .filter((pirate) => pirate.pirataId)
          .map((pirate) => [pirate.pirataId!, pirate])
      ),
    [pirates]
  );

  const recentSightings = useMemo(
    () =>
      pendingSightings
        .slice()
        .sort(
          (a, b) =>
            timestamp(b.sighting.fechaHora) -
            timestamp(a.sighting.fechaHora)
        )
        .slice(0, 5),
    [pendingSightings]
  );

  const totalPages = Math.max(1, Math.ceil(visibleSightings.length / 6));
  const activePage = Math.min(currentPage, totalPages);
  const pagedSightings = visibleSightings.slice(
    (activePage - 1) * 6,
    activePage * 6
  );
  const keylaImageUrl = pirateImageById.get('PI-051') ?? '/carteles/keyla-dolores.jpg';
  const closeRegulation = useCallback(() => {
    setRegulationOpen(false);
    regulationButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (activeSection === 'avistamientos' && pendingSearchFocus.current) {
      pendingSearchFocus.current = false;
      sightingSearchRef.current?.focus();
    }
  }, [activeSection]);

  function changeSeverityFilter(filter: SeverityFilter) {
    setCurrentPage(1);
    setSeverityFilter(filter);
  }

  function changeReporterFilter(filter: string | null) {
    setCurrentPage(1);
    setReporterFilter(filter);
  }

  const reporterOptions = useMemo(
    () =>
      Array.from(
        new Set(
          pendingSightings.map(
            ({ sighting }) =>
              sighting.reportadoPor || 'Sin fuente identificada'
          )
        )
      ).sort((a, b) => a.localeCompare(b, 'es')),
    [pendingSightings]
  );

  const activeThreats = useMemo(
    () =>
      new Set(
        pendingSightings
          .filter(({ pirate }) =>
            [4, 5].includes(Number(pirate.nivelAmenaza ?? 0))
          )
          .map(({ pirate }) => pirate.pirataId)
          .filter((pirateId): pirateId is string => Boolean(pirateId))
      ).size,
    [pendingSightings]
  );

  const pendingDamages = pendingSightings.reduce(
    (total, { sighting }) => total + Number(sighting.daniosBerries ?? 0),
    0
  );
  const verifiedToday = verifications.filter(
    (verification) =>
      verification.resultado === 'Verificado' &&
      dateIsToday(verification.fecha)
  ).length;
  const verificationCount = verifications.length;
  const nextRankIndex = OFFICER_RANKS.findIndex(
    ({ minimum }) => verificationCount < minimum
  );
  const rankIndex =
    nextRankIndex === -1
      ? OFFICER_RANKS.length - 1
      : Math.max(0, nextRankIndex - 1);
  const officerRank = OFFICER_RANKS[rankIndex].name;
  const canDecideProposals = rankIndex >= 1;
  const verificationsUntilCaptain = Math.max(
    0,
    OFFICER_RANKS[1].minimum - verificationCount
  );
  const nextRank = OFFICER_RANKS[rankIndex + 1];
  const currentRankMinimum = OFFICER_RANKS[rankIndex].minimum;
  const justiceProgress = nextRank
    ? ((verificationCount - currentRankMinimum) /
        (nextRank.minimum - currentRankMinimum)) *
      100
    : 100;

  useEffect(() => {
    if (isLoading || loadError) return;
    if (previousRank.current === null) {
      previousRank.current = officerRank;
      return;
    }

    if (previousRank.current !== officerRank) {
      const previousIndex = OFFICER_RANKS.findIndex(
        ({ name }) => name === previousRank.current
      );
      if (rankIndex > previousIndex) {
        setRankToast(`¡Ascenso! Ahora eres ${officerRank}`);
        if (previousIndex < 1 && rankIndex >= 1) {
          setUnlockToast('🔓 Nuevo poder desbloqueado: aprobar recompensas');
        }
        if (rankToastTimer.current) clearTimeout(rankToastTimer.current);
        rankToastTimer.current = setTimeout(() => {
          setRankToast(null);
          setUnlockToast(null);
        }, 4500);
      }
      previousRank.current = officerRank;
    }
  }, [isLoading, loadError, officerRank, rankIndex]);

  useEffect(
    () => () => {
      if (rankToastTimer.current) clearTimeout(rankToastTimer.current);
      if (rewardToastTimer.current) clearTimeout(rewardToastTimer.current);
      if (fieldReportToastTimer.current) clearTimeout(fieldReportToastTimer.current);
    },
    []
  );
  async function reviewSighting(
    entry: JoinedSighting,
    result: Verification['resultado']
  ) {
    const sightingId = entry.sighting.avistamientoId;
    const pirateId = entry.pirate.pirataId;

    if (!sightingId || !pirateId) {
      setWriteError('El parte no contiene los identificadores necesarios para guardarlo.');
      return;
    }

    setSavingId(sightingId);
    setWriteError(null);
    try {
      const client = await getRayfinClient();
      const saved = await client.data.Verificaciones.create({
        avistamiento_id: sightingId,
        pirata_id: pirateId,
        oficial: OFFICIAL_NAME,
        resultado: result,
        fecha: new Date(),
      });
      setVerifications((current) => [...current, saved]);
    } catch (error) {
      setWriteError(getErrorMessage(error));
    } finally {
      setSavingId(null);
    }
  }

  async function decideProposal(
    proposal: RewardProposal,
    decision: 'Aprobada' | 'Rechazada'
  ) {
    if ((proposal.estado || 'Pendiente') !== 'Pendiente' || !canDecideProposals) {
      return;
    }

    setSavingProposalId(proposal.id);
    setProposalDecisionError(null);
    const decisionDate = new Date();
    const updates =
      decision === 'Aprobada'
        ? {
            estado: decision,
            aprobada_por: OFFICIAL_NAME,
            rango_al_aprobar: officerRank,
            fecha_decision: decisionDate,
          }
        : {
            estado: decision,
            fecha_decision: decisionDate,
          };

    try {
      const client = await getRayfinClient();
      await client.data.PropuestasRecompensa.update(
        { id: proposal.id },
        updates
      );
      setRewardProposals((current) =>
        current.map((item) =>
          item.id === proposal.id ? { ...item, ...updates } : item
        )
      );

      if (decision === 'Aprobada') {
        const pirateName =
          pirateById.get(proposal.pirata_id)?.nombre ?? proposal.pirata_id;
        setRewardToast(
          `📢 ¡Nueva recompensa! ${pirateName}: ${formatBerries(proposal.recompensa_propuesta)}`
        );
        if (rewardToastTimer.current) clearTimeout(rewardToastTimer.current);
        rewardToastTimer.current = setTimeout(() => setRewardToast(null), 5000);
      }
    } catch (error) {
      setProposalDecisionError(getErrorMessage(error));
    } finally {
      setSavingProposalId(null);
    }
  }

  function recordRewardProposal(proposal: PropuestasRecompensaRecord) {
    setRewardProposals((current) => [...current, proposal]);
  }

  async function createFieldSighting(
    draft: FieldReportDraft,
    onPirateCreated: (pirateId: string) => void
  ) {
    const client = await getRayfinClient();
    const session = client.auth.getSession();
    const official = session.user?.email?.trim();
    if (!official) {
      throw new Error('No se pudo identificar al usuario actual para registrar el reporte.');
    }

    let pirateId = draft.pirateId;
    if (draft.newPirate) {
      const nextNumber =
        pirates.reduce((maximum, pirate) => {
          const match = pirate.pirataId?.match(/^PC-(\d+)$/);
          return match ? Math.max(maximum, Number(match[1])) : maximum;
        }, 0) + 1;
      pirateId = `PC-${String(nextNumber).padStart(3, '0')}`;
      const savedPirate = await client.data.PiratasCampo.create({
        pirata_id: pirateId,
        nombre: draft.newPirate.name.trim(),
        alias: draft.newPirate.alias.trim() || undefined,
        tripulacion: draft.newPirate.crew.trim() || undefined,
        nivel_amenaza: draft.newPirate.threatLevel,
        recompensa_actual: 0,
        estado: 'Libre',
        fecha_creacion: new Date(),
        oficial: official,
      });
      const localPirate: PirateRow = {
        pirataId: savedPirate.pirata_id,
        nombre: savedPirate.nombre,
        alias: savedPirate.alias,
        nivelAmenaza: savedPirate.nivel_amenaza,
        estado: savedPirate.estado,
        recompensaActual: savedPirate.recompensa_actual,
        tripulacionNombre: savedPirate.tripulacion,
        isFieldPirate: true,
      };
      setPirates((current) =>
        current.some((pirate) => pirate.pirataId === savedPirate.pirata_id)
          ? current
          : [...current, localPirate]
      );
      onPirateCreated(savedPirate.pirata_id);
      pirateId = savedPirate.pirata_id;
    }

    if (!pirateId) {
      throw new Error('Selecciona un pirata o registra uno nuevo.');
    }

    const savedSighting = await client.data.AvistamientosCampo.create({
      avistamiento_id: `AC-${crypto.randomUUID()}`,
      pirata_id: pirateId,
      fecha_hora: new Date(),
      lugar: draft.place.trim(),
      tipo_incidente: draft.incidentType,
      gravedad: draft.severity,
      danios_berries: draft.damages,
      descripcion: draft.description.trim(),
      reportado_por: 'Reporte de campo',
      confiabilidad: 'Alta',
      estado_reporte: 'Pendiente de verificación',
      oficial: official,
    });
    const mappedSighting: SightingRow = {
      avistamientoId: savedSighting.avistamiento_id,
      pirataId: savedSighting.pirata_id,
      fechaHora: savedSighting.fecha_hora,
      isla: savedSighting.lugar,
      reportadoPor: savedSighting.reportado_por,
      confiabilidad: savedSighting.confiabilidad,
      tipoIncidente: savedSighting.tipo_incidente,
      gravedad: savedSighting.gravedad,
      daniosBerries: savedSighting.danios_berries,
      descripcion: savedSighting.descripcion,
      estadoReporte: savedSighting.estado_reporte,
      isFieldReport: true,
    };
    const pirate =
      pirates.find((item) => item.pirataId === pirateId) ??
      (draft.newPirate
        ? {
            pirataId: pirateId,
            nombre: draft.newPirate.name.trim(),
            alias: draft.newPirate.alias.trim(),
            nivelAmenaza: draft.newPirate.threatLevel,
            estado: 'Libre',
            recompensaActual: 0,
            tripulacionNombre: draft.newPirate.crew.trim(),
            isFieldPirate: true,
          }
        : undefined);
    if (!pirate) {
      throw new Error('El pirata del reporte ya no está disponible en los archivos.');
    }
    setSightings((current) => [
      ...current,
      { sighting: mappedSighting, pirate, isFieldReport: true },
    ]);
    setCurrentPage(1);
    setFieldReportOpen(false);
    setFieldReportToast(
      '📡 Avistamiento registrado. El Den Den Mushi está transmitiendo.'
    );
    if (fieldReportToastTimer.current) clearTimeout(fieldReportToastTimer.current);
    fieldReportToastTimer.current = setTimeout(
      () => setFieldReportToast(null),
      5000
    );
  }

  useEffect(() => {
    function handleShortcuts(event: KeyboardEvent) {
      const target = event.target;
      const isTyping =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          Boolean(
            target.closest(
              'input, textarea, select, [role="textbox"], [contenteditable="true"]'
            )
          ));
      if (isTyping || event.altKey || event.ctrlKey || event.metaKey) return;
      if (regulationOpen) return;

      const key = event.key.toLocaleLowerCase();
      if (fieldReportOpen) return;
      if (key === '?') {
        event.preventDefault();
        setRegulationOpen(true);
        return;
      }
      if (key === '/') {
        event.preventDefault();
        pendingSearchFocus.current = true;
        setActiveSection('avistamientos');
        if (activeSection === 'avistamientos') {
          pendingSearchFocus.current = false;
          sightingSearchRef.current?.focus();
        }
        return;
      }
      if (key === '1' || key === '2' || key === '3') {
        setActiveSection(
          key === '1' ? 'inicio' : key === '2' ? 'avistamientos' : 'expedientes'
        );
        return;
      }
      if (key === 'n' && activeSection === 'avistamientos') {
        event.preventDefault();
        setFieldReportOpen(true);
        return;
      }
      if (activeSection !== 'avistamientos' || pagedSightings.length === 0) {
        return;
      }

      const focusedCard = target instanceof HTMLElement
        ? target.closest<HTMLElement>('[data-queue-index]')
        : null;
      const focusedIndex = focusedCard
        ? Number(focusedCard.dataset.queueIndex)
        : Math.min(activeQueueIndex.current, pagedSightings.length - 1);

      if (key === 'j' || key === 'k') {
        event.preventDefault();
        const nextIndex =
          key === 'j'
            ? Math.min(focusedIndex + (focusedCard ? 1 : 0), pagedSightings.length - 1)
            : Math.max(focusedIndex - (focusedCard ? 1 : 0), 0);
        activeQueueIndex.current = nextIndex;
        queueCardRefs.current[nextIndex]?.focus();
        return;
      }
      if ((key === 'v' || key === 'f') && savingId === null) {
        const index = focusedIndex;
        const entry = pagedSightings[index];
        if (entry) {
          event.preventDefault();
          void reviewSighting(entry, key === 'v' ? 'Verificado' : 'Falso aviso');
        }
      }
    }

    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [activeSection, fieldReportOpen, pagedSightings, regulationOpen, savingId]);

  const connectionLabel = isLoading
    ? 'Sintonizando el Den Den Mushi'
    : loadError
      ? 'Se perdió la señal'
      : 'Den Den Mushi en línea';

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-400 py-500 sm:px-600 sm:py-700">
        <header className="relative overflow-hidden rounded-lg border border-border bg-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 border-l border-border/60 md:block"
          >
            <div className="flex h-full items-center justify-center opacity-10">
              <Anchor className="h-48 w-48 text-primary" strokeWidth={0.75} />
            </div>
          </div>
          <div className="relative flex flex-col gap-500 p-500 sm:p-700 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-400">
              <div className="mt-100 flex h-12 w-12 shrink-0 items-center justify-center border border-primary/50 bg-primary/10 text-primary">
                <Anchor aria-hidden="true" className="icon-size-400" />
              </div>
              <div>
                <p className="font-monospace text-200 leading-200 tracking-wide text-primary">
                  &gt;_ CUARTEL GENERAL DE LA MARINA · DIVISIÓN DE RECOMPENSAS
                </p>
                <h1 className="mt-300 font-heading text-hero-800 leading-hero-800 font-bold tracking-wide text-foreground sm:text-hero-900 sm:leading-hero-900">
                  OFICINA DE RECOMPENSAS
                </h1>
                <p className="mt-200 text-400 text-muted-foreground">
                  Justicia absoluta. Papeleo absoluto.
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-300 md:items-end">
              <div
                aria-live="polite"
                className={`flex w-fit items-center gap-200 rounded-sm border px-300 py-200 font-monospace text-200 ${
                  loadError
                    ? 'border-destructive/50 bg-destructive/10 text-destructive'
                    : isLoading
                      ? 'border-primary/50 bg-primary/10 text-primary'
                      : 'border-brand/40 bg-brand/10 text-brand'
                }`}
              >
                <span aria-hidden="true">●</span>
                {connectionLabel}
              </div>
              <button
                ref={regulationButtonRef}
                type="button"
                onClick={() => setRegulationOpen(true)}
                className="inline-flex min-h-900 items-center justify-center gap-200 border border-primary/60 bg-primary/10 px-300 font-monospace text-200 text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden="true">📜</span>
                Reglamento del Cuartel
                <kbd className="border border-primary/40 px-100 text-100">?</kbd>
              </button>
            </div>
          </div>
          <div className="h-100 w-full bg-primary" />
        </header>

        <nav
          aria-label="Secciones de la oficina"
          role="tablist"
          className="mt-400 flex items-center overflow-x-auto border-b border-border"
        >
          {(
            [
              ['inicio', 'Inicio'],
              ['avistamientos', 'Avistamientos'],
              ['expedientes', 'Expedientes'],
            ] as const
          ).map(([section, label]) => (
            <button
              key={section}
              id={`tab-${section}`}
              type="button"
              role="tab"
              aria-selected={activeSection === section}
              aria-controls={`panel-${section}`}
              tabIndex={activeSection === section ? 0 : -1}
              onClick={() => setActiveSection(section)}
              className={`min-h-900 shrink-0 border-b-2 px-400 font-monospace text-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                activeSection === section
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto flex shrink-0 items-center gap-200 border border-primary/50 bg-primary/10 px-300 py-200 font-monospace text-200 text-primary">
            RANGO · {officerRank.toLocaleUpperCase('es')}
          </span>
        </nav>

        {rankToast ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed right-400 top-400 z-40 space-y-100 border border-primary bg-card px-400 py-300 font-monospace text-300 font-semibold text-primary shadow-8"
          >
            <p>{rankToast}</p>
            {unlockToast ? <p>{unlockToast}</p> : null}
          </div>
        ) : null}
        {rewardToast ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-400 right-400 z-40 border border-primary bg-card px-400 py-300 font-monospace text-300 font-semibold text-primary shadow-8"
          >
            {rewardToast}
          </div>
        ) : null}
        {fieldReportToast ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-400 left-1/2 z-40 -translate-x-1/2 border border-primary bg-card px-400 py-300 font-monospace text-200 font-semibold text-primary shadow-8"
          >
            {fieldReportToast}
          </div>
        ) : null}

        <main className="flex-1">
          {activeSection === 'inicio' ? (
            <section
              id="panel-inicio"
              role="tabpanel"
              aria-labelledby="tab-inicio"
              className="mt-500"
            >
              <section
                aria-label="Identificación del oficial"
                className="mb-400 border border-primary/50 bg-card p-400 sm:p-500"
              >
                <div className="flex flex-col gap-300 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-300">
                    <PirateThumbnail name={OFFICIAL_NAME} imageUrl={OFFICIAL_IMAGE_URL} />
                    <div>
                      <p className="font-monospace text-200 tracking-widest text-primary">
                        SOY_
                      </p>
                      <p className="mt-100 font-heading text-400 font-semibold text-foreground">
                        {OFFICIAL_NAME}
                      </p>
                      <p className="mt-100 font-monospace text-300 text-primary">
                        Rango: {officerRank}
                      </p>
                    </div>
                  </div>
                  <div className="w-full sm:max-w-md">
                    <div className="flex items-center justify-between gap-300 font-monospace text-200">
                      <span className="text-muted-foreground">Nivel de justicia</span>
                      <span className="text-primary">{verificationCount} verificaciones</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Nivel de justicia"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={justiceProgress}
                      className="mt-200 h-200 overflow-hidden bg-background"
                    >
                      <div
                        className="h-full bg-primary transition-[width]"
                        style={{ width: `${justiceProgress}%` }}
                      />
                    </div>
                    <p className="mt-200 font-monospace text-200 text-muted-foreground">
                      {nextRank
                        ? `Faltan ${nextRank.minimum - verificationCount} verificaciones para ser ${nextRank.name}`
                        : 'Rango máximo alcanzado. El Gobierno Mundial te observa.'}
                    </p>
                  </div>
                </div>
              </section>
              <section
                aria-label="Resumen de la oficina"
                className="grid grid-cols-1 gap-300 sm:grid-cols-2 lg:grid-cols-4"
              >
                <MetricCard
                  icon={<FileCheck2 aria-hidden="true" className="icon-size-300" />}
                  label="Por verificar"
                  value={isLoading ? '—' : pendingSightings.length.toLocaleString('es-ES')}
                  note="partes pendientes"
                  accent="gold"
                />
                <MetricCard
                  icon={<ShieldAlert aria-hidden="true" className="icon-size-300" />}
                  label="Amenazas activas"
                  value={isLoading ? '—' : activeThreats.toLocaleString('es-ES')}
                  note="nivel de amenaza 4 o 5"
                  accent="red"
                />
                <MetricCard
                  icon={<AlertTriangle aria-hidden="true" className="icon-size-300" />}
                  label="Daños pendientes"
                  value={isLoading ? '—' : formatBerries(pendingDamages)}
                  note="berries declarados"
                  accent="gold"
                />
                <MetricCard
                  icon={<BadgeCheck aria-hidden="true" className="icon-size-300" />}
                  label="Verificados hoy"
                  value={isLoading ? '—' : verifiedToday.toLocaleString('es-ES')}
                  note="resoluciones de la oficina"
                  accent="green"
                />
              </section>

              {loadError ? (
                <div
                  role="alert"
                  className="mt-400 flex flex-col gap-300 border border-destructive/50 bg-destructive/10 p-400 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="break-words text-300 text-foreground">
                    No se pudieron cargar los datos de la oficina: {loadError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadData()}
                    className="inline-flex min-h-900 shrink-0 items-center justify-center gap-200 border border-border px-300 text-300 text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <RefreshCw aria-hidden="true" className="icon-size-200" />
                    Reintentar
                  </button>
                </div>
              ) : null}

              <div className="mt-500 grid items-start gap-500 lg:grid-cols-2">
                <section aria-labelledby="top-pirates-title">
                  <div className="flex items-end justify-between gap-300 border-b border-border pb-300">
                    <div>
                      <p className="font-monospace text-200 tracking-widest text-primary">
                        LIBRES · POR RECOMPENSA
                      </p>
                      <h2
                        id="top-pirates-title"
                        className="mt-100 font-heading text-500 font-semibold text-foreground"
                      >
                        Los cinco más buscados
                      </h2>
                    </div>
                  </div>
                  {isLoading ? (
                    <p className="mt-300 border border-border bg-card p-400 font-monospace text-200 text-muted-foreground">
                      Consultando archivos…
                    </p>
                  ) : topFreePirates.length === 0 ? (
                    <p className="mt-300 border border-dashed border-border p-400 text-300 text-muted-foreground">
                      No hay piratas libres en el archivo consultado.
                    </p>
                  ) : (
                    <ol className="mt-200 divide-y divide-border border border-border bg-card px-300">
                      {topFreePirates.map((pirate, index) => (
                        <li
                          key={pirate.pirataId}
                          className="flex items-center gap-300 py-200"
                        >
                          <span className="w-500 shrink-0 font-monospace text-200 text-primary">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <PirateThumbnail
                            name={pirate.nombre}
                            imageUrl={
                              pirate.pirataId
                                ? pirateImageById.get(pirate.pirataId)
                                : undefined
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-monospace text-300 font-semibold text-foreground">
                              {pirate.nombre ?? 'Nombre no disponible'}
                            </p>
                            <p className="truncate font-monospace text-200 text-muted-foreground">
                              {pirate.alias ?? 'Alias sin registrar'}
                            </p>
                          </div>
                          <span className="shrink-0 font-monospace text-200 text-primary">
                            {pirate.recompensaActual == null
                              ? '—'
                              : formatBerries(pirate.recompensaActual)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                <section aria-labelledby="recent-sightings-title">
                  <div className="flex items-end justify-between gap-300 border-b border-border pb-300">
                    <div>
                      <p className="font-monospace text-200 tracking-widest text-primary">
                        ENTRADAS RECIENTES · PENDIENTES
                      </p>
                      <h2
                        id="recent-sightings-title"
                        className="mt-100 font-heading text-500 font-semibold text-foreground"
                      >
                        Últimos avistamientos
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('avistamientos')}
                      className="shrink-0 font-monospace text-200 text-primary underline decoration-primary/50 underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Ver todos
                    </button>
                  </div>
                  {isLoading ? (
                    <p className="mt-300 border border-border bg-card p-400 font-monospace text-200 text-muted-foreground">
                      Recibiendo partes por Den Den Mushi…
                    </p>
                  ) : recentSightings.length === 0 ? (
                    <p className="mt-300 border border-dashed border-border p-400 text-300 text-muted-foreground">
                      No hay partes pendientes. Silencio en la frecuencia.
                    </p>
                  ) : (
                    <ul className="mt-200 divide-y divide-border border border-border bg-card px-300">
                      {recentSightings.map(({ sighting, pirate }) => (
                        <li
                          key={sighting.avistamientoId}
                          className="flex items-center gap-300 py-200"
                        >
                          <PirateThumbnail
                            name={pirate.nombre}
                            imageUrl={
                              pirate.pirataId
                                ? pirateImageById.get(pirate.pirataId)
                                : undefined
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-monospace text-300 font-semibold text-foreground">
                              {pirate.nombre ?? 'Nombre no disponible'}
                              {pirate.alias ? ` · «${pirate.alias}»` : ''}
                            </p>
                            <p className="truncate font-monospace text-200 text-muted-foreground">
                              {sighting.avistamientoId} ·{' '}
                              {sighting.reportadoPor ?? 'Fuente sin identificar'} ·{' '}
                              {relativeTime(sighting.fechaHora)}
                            </p>
                          </div>
                          <span className="shrink-0 font-monospace text-200 text-primary">
                            {Number(sighting.gravedad ?? 0)}/5
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <section
                aria-labelledby="proposal-board-title"
                className="mt-500 border border-border bg-card"
              >
                <div className="border-b border-border px-400 py-300 sm:px-500">
                  <p className="font-monospace text-200 tracking-widest text-primary">
                    DIVISIÓN DE RECOMPENSAS · MOVIMIENTOS RECIENTES
                  </p>
                  <h2
                    id="proposal-board-title"
                    className="mt-100 font-heading text-500 font-semibold text-foreground"
                  >
                    TABLÓN DE PROPUESTAS
                  </h2>
                  <p className="mt-100 font-monospace text-200 text-muted-foreground">
                    Requiere rango Capitán o superior
                  </p>
                </div>
                {isLoading ? (
                  <p className="p-400 font-monospace text-200 text-muted-foreground">
                    Consultando propuestas archivadas…
                  </p>
                ) : latestRewardProposals.length === 0 ? (
                  <p className="p-400 text-300 text-muted-foreground">
                    Aún no hay propuestas. La imprenta está descansando.
                  </p>
                ) : (
                                  <>
                                    {proposalDecisionError ? (
                                      <p role="alert" className="border-b border-destructive/40 bg-destructive/10 px-400 py-300 text-200 text-destructive">
                                        No se pudo guardar la decisión: {proposalDecisionError}
                                      </p>
                                    ) : null}
                                    <ul className="divide-y divide-border">
                                      {latestRewardProposals.map((proposal) => {
                                        const pirate = pirateById.get(proposal.pirata_id);
                                        const currentBounty = Number(
                                          currentBountyByPirate.get(proposal.pirata_id) ??
                                            pirate?.recompensaActual
                                        );
                                        const isDoubleOrMore =
                                          Number.isFinite(currentBounty) &&
                                          currentBounty > 0 &&
                                          proposal.recompensa_propuesta >= currentBounty * 2;
                                        const status = proposal.estado || 'Pendiente';
                                        const isPending = status === 'Pendiente';
                                        const isRejected = status === 'Rechazada';

                                        return (
                                          <li
                                            key={proposal.id}
                                            className="flex flex-col gap-300 px-400 py-300 sm:flex-row sm:items-center sm:px-500"
                                          >
                                            <PirateThumbnail
                                              name={pirate?.nombre ?? proposal.pirata_id}
                                              imageUrl={pirateImageById.get(proposal.pirata_id)}
                                            />
                                            <div className="min-w-0 flex-1">
                                              <div className="flex flex-wrap items-center gap-200">
                                                <p className={`font-monospace text-300 font-semibold text-foreground ${isRejected ? 'line-through opacity-60' : ''}`}>
                                                  {pirate?.nombre ?? proposal.pirata_id}
                                                </p>
                                                {isDoubleOrMore && !isRejected ? (
                                                  <span className="border border-primary/60 bg-primary/10 px-200 py-100 font-monospace text-100 font-semibold tracking-wide text-primary">
                                                    ¡AMENAZA EN ASCENSO!
                                                  </span>
                                                ) : null}
                                                <span className={`border px-200 py-100 font-monospace text-100 ${
                                                  status === 'Aprobada'
                                                    ? 'border-primary/60 bg-primary/10 text-primary'
                                                    : isRejected
                                                      ? 'border-destructive/50 text-destructive'
                                                      : 'border-border text-muted-foreground'
                                                }`}>
                                                  {status}
                                                </span>
                                              </div>
                                              <p className={`mt-100 font-monospace text-200 text-muted-foreground ${isRejected ? 'line-through opacity-60' : ''}`}>
                                                de {formatBerries(proposal.recompensa_anterior)} a{' '}
                                                <span className="text-primary">
                                                  {formatBerries(proposal.recompensa_propuesta)}
                                                </span>
                                              </p>
                                              <p className="mt-100 font-monospace text-100 text-muted-foreground">
                                                {proposal.oficial} · {relativeTime(proposal.fecha)}
                                              </p>
                                              {isPending ? (
                                                <>
                                                  <div className="mt-200 flex flex-wrap gap-200">
                                                    <button
                                                      type="button"
                                                      disabled={!canDecideProposals || savingProposalId === proposal.id}
                                                      onClick={() => void decideProposal(proposal, 'Aprobada')}
                                                      className="min-h-800 border border-primary bg-primary/10 px-300 font-monospace text-200 font-semibold text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                                    >
                                                      {savingProposalId === proposal.id ? 'Guardando…' : 'Aprobar'}
                                                    </button>
                                                    <button
                                                      type="button"
                                                      disabled={!canDecideProposals || savingProposalId === proposal.id}
                                                      onClick={() => void decideProposal(proposal, 'Rechazada')}
                                                      className="min-h-800 border border-destructive/60 px-300 font-monospace text-200 text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                                    >
                                                      Rechazar
                                                    </button>
                                                  </div>
                                                  {!canDecideProposals ? (
                                                  <p className="mt-200 font-monospace text-100 text-muted-foreground">
                                                    🔒 Requiere rango Capitán · Te faltan {verificationsUntilCaptain} verificaciones
                                                  </p>
                                                  ) : null}
                                                </>
                                              ) : isRejected ? (
                                                <p className="mt-200 font-monospace text-100 text-destructive">
                                                  Rechazada
                                                </p>
                                              ) : (
                                                <p className="mt-200 font-monospace text-100 text-primary">
                                                  Aprobada por {proposal.aprobada_por ?? proposal.oficial}
                                                  {proposal.rango_al_aprobar
                                                    ? ` · ${proposal.rango_al_aprobar}`
                                                    : ''}
                                                </p>
                                              )}
                                            </div>
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  </>
                                )}
                              </section>
            </section>
          ) : null}

          {activeSection === 'avistamientos' ? (
            <section
              id="panel-avistamientos"
              role="tabpanel"
              aria-labelledby="tab-avistamientos"
              className="mt-500"
            >
              <section aria-labelledby="queue-title">
            <div className="flex flex-col gap-300 border-b border-border pb-400 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-monospace text-200 tracking-widest text-primary">
                  MESA DE EVALUACIÓN · EXPEDIENTES ABIERTOS
                </p>
                <h2
                  id="queue-title"
                  className="mt-200 font-heading text-600 font-semibold text-foreground"
                >
                  Avistamientos por verificar
                </h2>
                <p className="mt-100 text-300 text-muted-foreground">
                  Un informe no es un hecho. Aunque venga en papel membretado.
                </p>
              </div>
              <div className="flex flex-col items-start gap-300 sm:items-end">
                <div className="flex items-center gap-200 font-monospace text-200 text-muted-foreground">
                  <Siren aria-hidden="true" className="icon-size-200 text-primary" />
                  {isLoading
                    ? 'consultando archivos'
                    : `${pendingSightings.length} reportes pendientes`}
                </div>
                <button
                  type="button"
                  onClick={() => setFieldReportOpen(true)}
                  disabled={isLoading || Boolean(loadError)}
                  className="inline-flex min-h-900 items-center justify-center gap-200 border border-primary bg-primary px-400 font-monospace text-200 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus aria-hidden="true" className="icon-size-200" />
                  Reportar avistamiento
                  <kbd className="border border-primary-foreground/40 px-100 text-100">
                    N
                  </kbd>
                </button>
              </div>
            </div>

            {loadError ? (
              <div
                role="alert"
                className="mt-400 flex flex-col gap-300 border border-destructive/50 bg-destructive/10 p-400 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-destructive">
                    No se pudo cargar la cola de avistamientos.
                  </p>
                  <p className="mt-100 break-words text-300 text-foreground">
                    {loadError}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="inline-flex min-h-900 shrink-0 items-center justify-center gap-200 border border-border px-300 text-300 text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RefreshCw aria-hidden="true" className="icon-size-200" />
                  Reintentar consulta
                </button>
              </div>
            ) : null}

            {!loadError ? (
              <>
                <div className="mt-400 flex flex-col gap-400 border border-border bg-card p-400">
                  <label className="block font-monospace text-200 tracking-wide text-muted-foreground">
                    BUSCAR EN LOS ARCHIVOS
                    <input
                      type="search"
                      value={sightingSearch}
                      ref={sightingSearchRef}
                      onChange={(event) => {
                        setSightingSearch(event.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="Buscar por nombre, alias o ID…"
                      className="mt-200 min-h-900 w-full border border-input bg-background px-300 font-monospace text-300 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </label>
                  <div>
                    <p className="mb-200 font-monospace text-200 tracking-wide text-muted-foreground">
                      FILTRAR POR GRAVEDAD
                    </p>
                    <div className="flex flex-wrap gap-200">
                      <FilterChip
                        active={severityFilter === 'todas'}
                        onClick={() => changeSeverityFilter('todas')}
                      >
                        Todas
                      </FilterChip>
                      <FilterChip
                        active={severityFilter === 'grave'}
                        onClick={() => changeSeverityFilter('grave')}
                      >
                        Grave 4–5
                      </FilterChip>
                      <FilterChip
                        active={severityFilter === 'media'}
                        onClick={() => changeSeverityFilter('media')}
                      >
                        Media 2–3
                      </FilterChip>
                      <FilterChip
                        active={severityFilter === 'leve'}
                        onClick={() => changeSeverityFilter('leve')}
                      >
                        Leve 1
                      </FilterChip>
                    </div>
                  </div>
                  <div>
                    <p className="mb-200 font-monospace text-200 tracking-wide text-muted-foreground">
                      REPORTADO POR
                    </p>
                    <div className="flex flex-wrap gap-200">
                      <FilterChip
                        active={reporterFilter === null}
                        onClick={() => changeReporterFilter(null)}
                      >
                        Todas las fuentes
                      </FilterChip>
                      {reporterOptions.map((reporter) => (
                        <FilterChip
                          key={reporter}
                          active={reporterFilter === reporter}
                          onClick={() => changeReporterFilter(reporter)}
                        >
                          {reporter}
                        </FilterChip>
                      ))}
                    </div>
                  </div>
                </div>

                {writeError ? (
                  <div
                    role="alert"
                    className="mt-300 border border-destructive/50 bg-destructive/10 px-400 py-300 text-300 text-foreground"
                  >
                    <span className="font-semibold text-destructive">
                      No se guardó la resolución.{' '}
                    </span>
                    {writeError}
                  </div>
                ) : null}

                {isLoading ? (
                  <div
                    aria-live="polite"
                    className="mt-400 flex min-h-48 items-center justify-center border border-border bg-card p-500 text-center"
                  >
                    <div>
                      <CircleHelp
                        aria-hidden="true"
                        className="mx-auto icon-size-400 animate-pulse text-primary motion-reduce:animate-none"
                      />
                      <p className="mt-300 font-monospace text-300 text-muted-foreground">
                        Consultando archivos. El caracol está buscando el sello.
                      </p>
                    </div>
                  </div>
                ) : visibleSightings.length === 0 ? (
                  <div className="mt-400 flex min-h-48 items-center justify-center border border-dashed border-border bg-card p-500 text-center">
                    <div>
                      <BadgeCheck
                        aria-hidden="true"
                        className="mx-auto icon-size-500 text-brand"
                      />
                      <h3 className="mt-300 font-heading text-400 font-semibold text-foreground">
                        La mesa está despejada
                      </h3>
                      <p className="mt-100 max-w-lg text-300 text-muted-foreground">
                        {sightingSearch.trim()
                          ? 'Ningún pirata con ese nombre en los archivos del cuartel'
                          : pendingSightings.length === 0
                          ? 'No hay partes pendientes. El papeleo puede descansar cinco minutos; no más.'
                          : 'Ningún expediente coincide con estos filtros. La burocracia, por una vez, ha sido específica.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-400 space-y-300">
                    {pagedSightings.map((entry, index) => (
                      <SightingCard
                        key={entry.sighting.avistamientoId}
                        cardRef={(element) => {
                          queueCardRefs.current[index] = element;
                        }}
                        queueIndex={index}
                        onFocus={() => {
                          activeQueueIndex.current = index;
                        }}
                        entry={entry}
                        imageUrl={
                          entry.pirate.pirataId
                            ? pirateImageById.get(entry.pirate.pirataId)
                            : undefined
                        }
                        isSaving={savingId === entry.sighting.avistamientoId}
                        disableActions={savingId !== null}
                        onReview={reviewSighting}
                      />
                    ))}
                  </div>
                )}
                {!isLoading ? (
                  <div className="mt-400 flex flex-col gap-300 border border-border bg-card p-300 sm:flex-row sm:items-center sm:justify-between">
                    <p className="font-monospace text-200 text-muted-foreground">
                      {visibleSightings.length.toLocaleString('es-ES')} reportes
                      en esta búsqueda
                    </p>
                    <nav
                      aria-label="Paginación de avistamientos"
                      className="flex items-center justify-between gap-200 sm:justify-end"
                    >
                      <button
                        type="button"
                        disabled={activePage <= 1}
                        onClick={() => setCurrentPage(Math.max(1, activePage - 1))}
                        className="min-h-800 border border-border px-300 font-monospace text-200 text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        ‹ Anterior
                      </button>
                      <span
                        aria-live="polite"
                        className="whitespace-nowrap font-monospace text-200 text-muted-foreground"
                      >
                        Página {activePage} de {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={activePage >= totalPages}
                        onClick={() =>
                          setCurrentPage(Math.min(totalPages, activePage + 1))
                        }
                        className="min-h-800 border border-border px-300 font-monospace text-200 text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Siguiente ›
                      </button>
                    </nav>
                  </div>
                ) : null}
              </>
            ) : null}
              </section>
            </section>
          ) : null}

          {activeSection === 'expedientes' ? (
            <section
              id="panel-expedientes"
              role="tabpanel"
              aria-labelledby="tab-expedientes"
              className="mt-500"
            >
                  <CartelesVigentes
                    verifications={verifications}
                    official={OFFICIAL_NAME}
                    proposals={rewardProposals}
                    onProposalCreated={recordRewardProposal}
                  />
            </section>
          ) : null}
        </main>

        <footer className="mt-700 border-t border-border pt-300 font-monospace text-200 text-muted-foreground">
          Lakehouse: solo lectura · Reportes de campo, verificaciones y propuestas: base de datos de la app
          <p className="mt-200">
            Consejo del cuartel: un Den Den Mushi anónimo no es una fuente.
          </p>
        </footer>
      </div>
      <RegulationModal
        open={regulationOpen}
        onClose={closeRegulation}
        imageUrl={keylaImageUrl}
        officerRank={officerRank}
      />
      <FieldSightingModal
        open={fieldReportOpen}
        pirates={pirates.filter(
          (pirate): pirate is PirateRow & { pirataId: string } =>
            Boolean(pirate.pirataId)
        )}
        incidentTypes={incidentTypes}
        onClose={() => setFieldReportOpen(false)}
        onSubmit={createFieldSighting}
      />
    </div>
  );
}

function PirateThumbnail({
  name,
  imageUrl,
}: {
  name?: string | null;
  imageUrl?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <span className="flex size-1400 shrink-0 items-center justify-center overflow-hidden border border-paper bg-paper font-monospace text-300 font-bold text-paper-foreground">
      {imageUrl && !imageFailed ? (
        <img
          src={imageUrl}
          alt={`Retrato de ${name ?? 'pirata'}`}
          loading="lazy"
          onError={() => setImageFailed(true)}
          className={`h-full w-full object-cover ${
            imageUrl.startsWith('/carteles/')
              ? 'object-[center_20%]'
              : 'scale-[1.8] origin-top object-top'
          }`}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function MetricCard({
  icon,
  label,
  value,
  note,
  accent,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  note: string;
  accent: 'gold' | 'red' | 'green';
}) {
  const accentClasses = {
    gold: 'text-primary',
    red: 'text-destructive',
    green: 'text-brand',
  }[accent];

  return (
    <article className="border border-border bg-card p-400">
      <div className="flex items-center justify-between">
        <p className="text-300 text-muted-foreground">{label}</p>
        <span className={accentClasses}>{icon}</span>
      </div>
      <p className="mt-300 break-words font-monospace text-hero-700 leading-hero-700 font-semibold text-foreground">
        {value}
      </p>
      <p className="mt-100 font-monospace text-200 text-muted-foreground">
        {note}
      </p>
    </article>
  );
}

function FilterChip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-800 border px-300 py-100 font-monospace text-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        active
          ? 'border-primary/70 bg-primary/10 text-primary'
          : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}

function SightingCard({
  entry,
  imageUrl,
  isSaving,
  disableActions,
  onReview,
  cardRef,
  queueIndex,
  onFocus,
}: {
  entry: JoinedSighting;
  imageUrl?: string;
  isSaving: boolean;
  disableActions: boolean;
  cardRef: (element: HTMLElement | null) => void;
  queueIndex: number;
  onFocus: () => void;
  onReview: (
    entry: JoinedSighting,
    result: Verification['resultado']
  ) => Promise<void>;
}) {
  const { sighting, pirate } = entry;
  const rawSeverity = sighting.gravedad;
  const severity = Number.isFinite(rawSeverity)
    ? Math.min(5, Math.max(1, Number(rawSeverity)))
    : 0;
  const severityTone = severity >= 4 ? 'text-destructive' : 'text-primary';
  const threatLevel = Number(pirate.nivelAmenaza ?? 0);

  return (
    <article
      ref={cardRef}
      tabIndex={-1}
      data-queue-index={queueIndex}
      onFocus={onFocus}
      className="overflow-hidden border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-col gap-400 p-400 sm:p-500">
        <div className="flex flex-col gap-300 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-300">
            <PirateThumbnail name={pirate.nombre} imageUrl={imageUrl} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
                <h3 className="font-monospace text-300 font-semibold text-foreground">
                  {pirate.nombre ?? 'Nombre no disponible'}
                </h3>
                {entry.isFieldReport ? (
                  <span className="border border-primary/60 bg-primary/10 px-200 py-100 font-monospace text-100 font-semibold text-primary">
                    📡 REPORTE DE CAMPO
                  </span>
                ) : null}
                {pirate.alias ? (
                  <span className="font-monospace text-200 text-muted-foreground">
                    «{pirate.alias}»
                  </span>
                ) : null}
                {threatLevel >= 4 ? (
                  <span                   className="border border-destructive/40 bg-destructive/10 px-200 py-100 font-monospace text-200 text-destructive">
                    AMENAZA {threatLevel}
                  </span>
                ) : null}
              </div>
              <p className="mt-100 font-monospace text-200 text-muted-foreground">
                ID {sighting.avistamientoId}
              </p>
            </div>
          </div>
          <div className={`flex shrink-0 items-center gap-200 ${severityTone}`}>
            <span
              aria-label={
                severity ? `Gravedad ${severity} de 5` : 'Gravedad no disponible'
              }
              className="font-monospace text-400 tracking-widest"
            >
              {Array.from({ length: 5 }, (_, index) =>
                index < severity ? '▮' : '▯'
              ).join('')}
            </span>
            <span className="font-monospace text-200">
              {severity ? `${severity}/5` : '—/5'}
            </span>
          </div>
        </div>

        <p className="border-l-2 border-primary/50 pl-300 font-monospace text-200 leading-300 text-foreground">
          {sighting.descripcion ?? 'El parte llegó sin descripción. La imaginación no es evidencia.'}
        </p>

        <div className="grid grid-cols-2 gap-300 border-y border-border py-300 sm:grid-cols-4">
          <Detail label="FUENTE" value={sighting.reportadoPor ?? 'Sin identificar'} />
          <Detail label="CONFIABILIDAD" value={sighting.confiabilidad ?? 'Sin evaluar'} />
          <Detail
            label="OCURRIÓ"
            value={relativeTime(sighting.fechaHora)}
          />
          <Detail
            label="LUGAR"
            value={[sighting.isla, sighting.mar].filter(Boolean).join(' · ') || 'No indicado'}
          />
        </div>

        <div className="flex flex-col gap-300 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-monospace text-200 text-muted-foreground">
            {sighting.tipoIncidente ?? 'Incidente sin clasificar'}
            <span className="px-200 text-border">/</span>
            Daños declarados:{' '}
            {sighting.daniosBerries == null
              ? 'No indicados'
              : formatBerries(sighting.daniosBerries)}
          </p>
          <div className="flex flex-wrap gap-200">
            <button
              type="button"
              disabled={disableActions}
              onClick={() => void onReview(entry, 'Verificado')}
              className="inline-flex min-h-900 items-center justify-center gap-200 border border-brand/50 bg-brand px-400 text-300 font-semibold text-background transition-colors hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
            >
              {isSaving ? (
                <RefreshCw
                  aria-hidden="true"
                  className="icon-size-200 animate-spin motion-reduce:animate-none"
                />
              ) : (
                  <BadgeCheck aria-hidden="true" className="icon-size-200" />
              )}
              Verificar
            </button>
            <button
              type="button"
              disabled={disableActions}
              onClick={() => void onReview(entry, 'Falso aviso')}
              className="inline-flex min-h-900 items-center justify-center gap-200 border border-destructive/40 px-400 text-300 text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
            >
              <AlertTriangle aria-hidden="true" className="icon-size-200" />
              Falso aviso
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function FieldSightingModal({
  open,
  pirates,
  incidentTypes,
  onClose,
  onSubmit,
}: {
  open: boolean;
  pirates: (PirateRow & { pirataId: string })[];
  incidentTypes: string[];
  onClose: () => void;
  onSubmit: (
    draft: FieldReportDraft,
    onPirateCreated: (pirateId: string) => void
  ) => Promise<void>;
}) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [pirateSearch, setPirateSearch] = useState('');
  const [selectedPirateId, setSelectedPirateId] = useState('');
  const [name, setName] = useState('');
  const [alias, setAlias] = useState('');
  const [crew, setCrew] = useState('');
  const [threatLevel, setThreatLevel] = useState('1');
  const [place, setPlace] = useState('');
  const [incidentType, setIncidentType] = useState('');
  const [severity, setSeverity] = useState('1');
  const [damages, setDamages] = useState('0');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose, open]);

  const filteredPirates = useMemo(() => {
    const query = normalizeSearchText(pirateSearch.trim());
    if (!query) return pirates.slice(0, 8);
    return pirates
      .filter((pirate) =>
        [pirate.nombre, pirate.alias, pirate.pirataId].some((value) =>
          normalizeSearchText(value ?? '').includes(query)
        )
      )
      .slice(0, 8);
  }, [pirateSearch, pirates]);

  if (!open) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!incidentTypes.includes(incidentType)) {
      setError('Elige un tipo de incidente disponible en los archivos.');
      return;
    }
    if (mode === 'existing' && !selectedPirateId) {
      setError('Busca y selecciona un pirata de los archivos.');
      return;
    }
    const damageAmount = Number(damages);
    if (!Number.isSafeInteger(damageAmount) || damageAmount < 0) {
      setError('Los daños deben ser un número entero de berries igual o mayor que cero.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(
        {
          ...(mode === 'existing'
            ? { pirateId: selectedPirateId }
            : {
                newPirate: {
                  name: name.trim(),
                  alias,
                  crew,
                  threatLevel: Number(threatLevel),
                },
              }),
          place: place.trim(),
          incidentType,
          severity: Number(severity),
          damages: damageAmount,
          description: description.trim(),
        },
        (pirateId) => {
          setMode('existing');
          setSelectedPirateId(pirateId);
          setPirateSearch('');
        }
      );
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  const selectedPirate = pirates.find(
    (pirate) => pirate.pirataId === selectedPirateId
  );
  const fieldLabel =
    'block font-monospace text-200 tracking-wide text-muted-foreground';
  const fieldClass =
    'mt-100 min-h-900 w-full border border-input bg-background px-300 font-monospace text-300 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background/80 p-300 backdrop-blur-sm sm:p-600"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="field-report-title"
        className="my-auto max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-border bg-card shadow-16"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-300 border-b border-border bg-card p-400">
          <div>
            <p className="font-monospace text-200 tracking-widest text-primary">
              REGISTRO DE CAMPO · DEN DEN MUSHI
            </p>
            <h2
              id="field-report-title"
              className="mt-100 font-heading text-500 font-semibold text-foreground"
            >
              Reportar avistamiento
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar formulario"
            onClick={onClose}
            disabled={saving}
            className="inline-flex min-h-900 min-w-900 items-center justify-center border border-border text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <X aria-hidden="true" className="icon-size-200" />
          </button>
        </div>

        <form className="space-y-400 p-400 sm:p-500" onSubmit={submit}>
          <fieldset className="space-y-300">
            <legend className="font-monospace text-200 tracking-widest text-primary">
              PIRATA
            </legend>
            <div className="flex flex-wrap gap-200">
              <button
                type="button"
                aria-pressed={mode === 'existing'}
                onClick={() => setMode('existing')}
                className={`min-h-800 border px-300 font-monospace text-200 ${
                  mode === 'existing'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground'
                }`}
              >
                Archivos existentes
              </button>
              <button
                type="button"
                aria-pressed={mode === 'new'}
                onClick={() => {
                  setMode('new');
                  setSelectedPirateId('');
                }}
                className={`min-h-800 border px-300 font-monospace text-200 ${
                  mode === 'new'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground'
                }`}
              >
                Pirata no registrado
              </button>
            </div>

            {mode === 'existing' ? (
              <div>
                <label className={fieldLabel} htmlFor="field-pirate-search">
                  BUSCAR PIRATA
                </label>
                <input
                  id="field-pirate-search"
                  type="search"
                  value={pirateSearch}
                  onChange={(event) => {
                    setPirateSearch(event.target.value);
                    setSelectedPirateId('');
                  }}
                  placeholder="Nombre, alias o ID…"
                  className={fieldClass}
                />
                {selectedPirate ? (
                  <p className="mt-200 border border-primary/50 bg-primary/5 p-300 font-monospace text-200 text-primary">
                    Seleccionado: {selectedPirate.nombre} · {selectedPirate.pirataId}
                  </p>
                ) : (
                  <ul className="mt-100 max-h-44 overflow-y-auto border border-border bg-background">
                    {filteredPirates.map((pirate) => (
                      <li key={pirate.pirataId}>
                        <button
                          type="button"
                          onClick={() => setSelectedPirateId(pirate.pirataId)}
                          className="w-full border-b border-border px-300 py-200 text-left font-monospace text-200 text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {pirate.nombre ?? 'Nombre no disponible'} ·{' '}
                          {pirate.pirataId}
                          {pirate.alias ? ` · «${pirate.alias}»` : ''}
                        </button>
                      </li>
                    ))}
                    {filteredPirates.length === 0 ? (
                      <li className="p-300 font-monospace text-200 text-muted-foreground">
                        No hay coincidencias. Puedes registrar un pirata nuevo.
                      </li>
                    ) : null}
                  </ul>
                )}
              </div>
            ) : (
              <div className="grid gap-300 sm:grid-cols-2">
                <label className={fieldLabel}>
                  NOMBRE
                  <input
                    required
                    maxLength={200}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className={fieldClass}
                  />
                </label>
                <label className={fieldLabel}>
                  ALIAS
                  <input
                    maxLength={200}
                    value={alias}
                    onChange={(event) => setAlias(event.target.value)}
                    className={fieldClass}
                  />
                </label>
                <label className={fieldLabel}>
                  TRIPULACIÓN
                  <input
                    maxLength={200}
                    value={crew}
                    onChange={(event) => setCrew(event.target.value)}
                    className={fieldClass}
                  />
                </label>
                <label className={fieldLabel}>
                  NIVEL DE AMENAZA
                  <select
                    value={threatLevel}
                    onChange={(event) => setThreatLevel(event.target.value)}
                    className={fieldClass}
                  >
                    {[1, 2, 3, 4, 5].map((level) => (
                      <option key={level} value={level}>
                        {level} · {'▮'.repeat(level)}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="font-monospace text-200 text-muted-foreground sm:col-span-2">
                  Se archivará como PC-###, con recompensa ฿ 0 y sin fotografía.
                </p>
              </div>
            )}
          </fieldset>

          <div className="grid gap-300 sm:grid-cols-2">
            <label className={fieldLabel}>
              LUGAR
              <input
                required
                maxLength={300}
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                className={fieldClass}
              />
            </label>
            <label className={fieldLabel}>
              TIPO DE INCIDENTE
              <select
                required
                value={incidentType}
                onChange={(event) => setIncidentType(event.target.value)}
                disabled={incidentTypes.length === 0}
                className={fieldClass}
              >
                <option value="" disabled>
                  {incidentTypes.length
                    ? 'Selecciona un tipo'
                    : 'No hay tipos en el archivo'}
                </option>
                {incidentTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className={fieldLabel}>
              GRAVEDAD
              <select
                value={severity}
                onChange={(event) => setSeverity(event.target.value)}
                className={fieldClass}
              >
                {[1, 2, 3, 4, 5].map((level) => (
                  <option key={level} value={level}>
                    {level} · {Array.from({ length: 5 }, (_, index) =>
                      index < level ? '▮' : '▯'
                    ).join('')}
                  </option>
                ))}
              </select>
            </label>
            <label className={fieldLabel}>
              DAÑOS (BERRIES)
              <input
                required
                type="number"
                min="0"
                step="1"
                value={damages}
                onChange={(event) => setDamages(event.target.value)}
                className={fieldClass}
              />
            </label>
          </div>

          <label className={fieldLabel}>
            DESCRIPCIÓN
            <textarea
              required
              maxLength={4000}
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-100 w-full border border-input bg-background p-300 font-monospace text-300 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <div className="border border-border bg-background p-300 font-monospace text-200 text-muted-foreground">
            Fuente: Reporte de campo · Confiabilidad: Alta · Fecha: ahora · Oficial:
            sesión actual
          </div>
          {incidentTypes.length === 0 ? (
            <p className="text-200 text-muted-foreground">
              No se puede enviar el reporte hasta que haya tipos de incidente disponibles en los archivos.
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="border border-destructive/50 bg-destructive/10 p-300 text-200 text-destructive">
              No se pudo registrar el avistamiento: {error}
            </p>
          ) : null}
          <div className="flex flex-col-reverse justify-end gap-200 sm:flex-row">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-900 border border-border px-400 font-monospace text-200 text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || incidentTypes.length === 0}
              className="inline-flex min-h-900 items-center justify-center gap-200 border border-primary bg-primary px-400 font-monospace text-200 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
            >
              <FileCheck2 aria-hidden="true" className="icon-size-200" />
              {saving ? 'Transmitiendo…' : 'Registrar avistamiento'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function RegulationModal({
  open,
  onClose,
  imageUrl,
  officerRank,
}: {
  open: boolean;
  onClose: () => void;
  imageUrl: string;
  officerRank: string;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose, open]);

  if (!open) return null;

  const sectionHeading =
    'font-heading text-400 font-semibold tracking-wide text-primary';
  const bodyText = 'text-300 leading-300 text-foreground';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-300 backdrop-blur-sm sm:p-600"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="regulation-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden border border-primary/60 bg-card shadow-16"
      >
        <header className="flex items-start justify-between gap-300 border-b border-primary/40 bg-primary/10 p-400 sm:p-500">
          <div>
            <p className="font-monospace text-200 tracking-widest text-primary">
              CUARTEL GENERAL · DIVISIÓN DE RECOMPENSAS · USO INTERNO
            </p>
            <h2
              id="regulation-title"
              className="mt-200 font-heading text-600 font-bold text-foreground"
            >
              Reglamento del Cuartel
            </h2>
            <p className="mt-100 text-200 leading-300 text-muted-foreground">
              Edición 1.0 · Prohibido sacarlo del cuartel · Si lo encuentras,
              devuélvelo a un oficial
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Cerrar reglamento"
            onClick={onClose}
            className="inline-flex min-h-900 min-w-900 shrink-0 items-center justify-center border border-border text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X aria-hidden="true" className="icon-size-200" />
          </button>
        </header>

        <div className="space-y-500 overflow-y-auto p-400 sm:space-y-600 sm:p-500">
          <section aria-labelledby="regulation-verification">
            <h3 id="regulation-verification" className={sectionHeading}>
              §1 Cómo verificar un avistamiento
            </h3>
            <ol className="mt-300 space-y-200">
              {[
                'Lee el reporte completo antes de juzgar.',
                'Revisa la fuente: un Den Den Mushi anónimo no es una fuente.',
                'Si la confiabilidad es baja, sospecha. Si es alta, sospecha un poco menos.',
                'Si cuadra con el último lugar visto, pulsa «Verificar».',
                'Si el pirata estaba en otra isla, pulsa «Falso aviso».',
              ].map((step, index) => (
                <li key={step} className={`flex gap-300 ${bodyText}`}>
                  <span className="font-monospace text-primary">{index + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-400 rotate-[-1deg] border border-poster-border bg-paper p-300 font-handwriting text-500 leading-500 text-paper-foreground shadow-4 sm:mx-300">
              Nunca escribas «se me escapó» en un informe. Aunque se te haya
              escapado.
            </p>
          </section>

          <section aria-labelledby="regulation-scales">
            <h3 id="regulation-scales" className={sectionHeading}>
              §2 Escalas del cuartel
            </h3>
            <div className="mt-300 grid gap-300 sm:grid-cols-2">
              <ScaleTable
                title="Gravedad"
                rows={[
                  ['▮', 'Avistamiento'],
                  ['▮▮', 'Indicio relevante'],
                  ['▮▮▮', 'Confirmación probable'],
                  ['▮▮▮▮', 'Grave'],
                  ['▮▮▮▮▮', 'Alerta máxima'],
                ]}
              />
              <ScaleTable
                title="Nivel de amenaza"
                rows={[
                  ['1', 'Molestia portuaria'],
                  ['2', 'Vigilancia costera'],
                  ['3', 'Riesgo serio'],
                  ['4', 'Amenaza activa'],
                  ['5', 'Avisar al Almirantazgo'],
                ]}
              />
            </div>
            <div className="mt-300">
              <ScaleTable
                title="Escalafón del cuartel"
                rows={OFFICER_RANKS.map(
                  ({ minimum, name }, index): [string, string] => [
                    index < OFFICER_RANKS.length - 1
                      ? `${minimum}–${OFFICER_RANKS[index + 1].minimum - 1}`
                      : `${minimum}+`,
                    name,
                  ]
                )}
              />
            </div>
            <p className="mt-300 border border-primary/40 bg-primary/5 p-300 font-monospace text-200 text-primary">
              Solo un Capitán o superior puede aprobar recompensas.
            </p>
          </section>

          <section aria-labelledby="regulation-people">
            <h3 id="regulation-people" className={sectionHeading}>
              §3 Quién es quién
            </h3>
            <div className="mt-300 grid gap-300 sm:grid-cols-2">
              <article className="border border-border bg-background p-300">
                <p className="font-monospace text-200 tracking-wide text-primary">
                  OFICIALES DEL CUARTEL
                </p>
                <div className="mt-200 flex items-center gap-300">
                  <PirateThumbnail
                    name={OFFICIAL_NAME}
                    imageUrl={OFFICIAL_IMAGE_URL}
                  />
                  <div>
                    <h4 className="font-heading text-300 font-semibold text-foreground">
                      {OFFICIAL_NAME}
                    </h4>
                    <p className="mt-100 font-monospace text-200 text-primary">
                      Rango: {officerRank}
                    </p>
                    <p className="mt-100 text-200 text-muted-foreground">
                      División de Recompensas · Más café que justicia.
                    </p>
                  </div>
                </div>
              </article>
              <article className="border border-border bg-background p-300">
                <p className="font-monospace text-200 tracking-wide text-primary">
                  MÁS BUSCADA DEL DÍA
                </p>
                <div className="mt-200 flex items-center gap-300">
                  <PirateThumbnail name="Keyla Dolores" imageUrl={imageUrl} />
                  <div>
                    <h4 className="font-heading text-300 font-semibold text-foreground">
                      Keyla Dolores «Miss Pain»
                    </h4>
                    <p className="mt-100 text-200 text-muted-foreground">
                      Piratas del Fabric User Group · No intentar capturar sin
                      refuerzos.
                    </p>
                  </div>
                </div>
              </article>
            </div>
          </section>

          <section aria-labelledby="regulation-shortcuts">
            <h3 id="regulation-shortcuts" className={sectionHeading}>
              §4 Atajos para marines que no usan ratón
            </h3>
            <div className="mt-300 grid gap-x-500 gap-y-200 sm:grid-cols-2">
              {[
                ['J / K', 'Siguiente / anterior avistamiento'],
                ['V', 'Verificar'],
                ['F', 'Falso aviso'],
                ['/', 'Buscar'],
                ['1 2 3', 'Cambiar de pestaña'],
                ['N', 'Reportar un avistamiento'],
                ['?', 'Abrir el reglamento'],
                ['Esc', 'Cerrar'],
              ].map(([keys, action]) => (
                <div key={keys} className="flex items-center gap-300">
                  <kbd className="min-w-700 border border-border bg-background px-200 py-100 text-center font-monospace text-200 text-primary">
                    {keys}
                  </kbd>
                  <span className="text-200 text-foreground">{action}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

function ScaleTable({
  title,
  rows,
}: {
  title: string;
  rows: [string, string][];
}) {
  return (
    <div className="border border-border bg-background p-300">
      <h4 className="font-monospace text-200 font-semibold text-foreground">
        {title}
      </h4>
      <table className="mt-200 w-full text-left text-200">
        <tbody>
          {rows.map(([scale, description]) => (
            <tr key={scale} className="border-t border-border/70">
              <th className="py-100 pr-300 font-monospace font-medium text-primary">
                {scale}
              </th>
              <td className="py-100 text-muted-foreground">{description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="font-monospace text-200 tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className="mt-100 break-words font-monospace text-200 text-foreground"
      >
        {value}
      </p>
    </div>
  );
}

export default App;
