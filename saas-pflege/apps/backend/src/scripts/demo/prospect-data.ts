/**
 * Jeu de démonstration « prospect » : une journée, pas une structure.
 *
 * Le jeu complet (demo-data.ts) montre chaque règle métier sur deux semaines.
 * Celui-ci sert un rendez-vous de dix minutes : un coordinateur ouvre sa
 * journée, voit ses trois tournées, en repère une qui ne tient pas, puis passe
 * sur le téléphone d'une fachkraft. Tout se passe AUJOURD'HUI.
 *
 *   3 fachkräfte    2 Pflegefachkräfte, 1 Pflegehilfskraft, toutes du lundi au vendredi
 *   8 patients      tous VALID : rien ne doit bloquer pendant la séance
 *   10 visites      8 régulières (une par patient) + 2 urgences
 *
 * ── Pourquoi 8 + 2 et pas 10 régulières ──────────────────────────────────
 * Huit patients ne peuvent pas porter dix visites régulières : la règle 1
 * (une visite par semaine et par patient) l'interdit, et le produit bloque le
 * doublon. Les deux visites en plus sont donc des urgences (règle 2), hors
 * tournée, avec motif. C'est aussi un bon moment de démonstration.
 *
 * ── La tournée qui ne tient pas ──────────────────────────────────────────
 * Katharina couvre le nord (Handschuhsheim, Neuenheim). Frau Fink, à Rohrbach,
 * a été ajoutée à sa tournée à 09:35, juste après Herr Kühn (09:00, 30 min) :
 * le trajet Neuenheim → Rohrbach prend environ un quart d'heure, elle arrive
 * avec ~10 min de retard. L'Übersicht l'affiche « Geht nicht auf · 1 ».
 * Les deux autres tournées tiennent. test/unit/prospect-demo.test.ts le
 * vérifie avec la fonction de faisabilité du produit, pas une copie.
 *
 * ── Les horaires glissent avec l'heure de la démo ────────────────────────
 * Les heures ci-dessous supposent une démonstration à 10:00 : visites du matin
 * terminées, deux en cours, le reste à venir. Le chargeur décale toute la
 * journée du même nombre de minutes pour que ce soit vrai à l'heure réelle du
 * rendez-vous. Un décalage uniforme ne change ni les écarts ni les trajets,
 * donc ni la faisabilité.
 *
 * Coordonnées de niveau quartier, comme le jeu complet (score 0.80).
 */

import { AbsenceStatus, AbsenceType, ContractType, GeocodingStatus, Qualification, UserRole } from "@len-len/database";
import type { WeekDay } from "../../lib/week.js";
import type { DemoDataset, DemoPatient } from "./demo-data.js";

const H = (hour: number, minute = 0): number => hour * 60 + minute;

/** Heure locale pour laquelle les horaires ci-dessous sont écrits. */
export const PROSPECT_PIVOT_MINUTE = H(10);

/**
 * Décalage admis, en minutes. Au-delà, la première visite tomberait avant
 * 06:00 ou l'urgence de midi après 20:00 – une journée qu'aucun Pflegedienst
 * ne reconnaîtrait. Concrètement : démonstration entre 08:30 et 17:30.
 */
export const PROSPECT_SHIFT_RANGE = { min: -90, max: 450 } as const;

/** Décalage à appliquer pour une démonstration à `localMinute`, au quart d'heure. */
export function prospectShiftFor(localMinute: number): number {
  const raw = Math.round((localMinute - PROSPECT_PIVOT_MINUTE) / 15) * 15;
  return Math.min(PROSPECT_SHIFT_RANGE.max, Math.max(PROSPECT_SHIFT_RANGE.min, raw));
}

const WORK_WEEK: WeekDay[] = ["MON", "TUE", "WED", "THU", "FRI"];
const DAY_OFFSET: Record<WeekDay, number> = { MON: 0, TUE: 1, WED: 2, THU: 3, FRI: 4, SAT: 5, SUN: 6 };

type PatientSeed = Omit<DemoPatient, "visitDay">;

const PATIENTS: readonly PatientSeed[] = [
  // Katharina Brenner – nord, plus Frau Fink ajoutée à tort
  {
    slug: "waltraud-heinz",
    firstName: "Waltraud",
    lastName: "Heinz",
    address: "Mühltalstraße 20, 69121 Heidelberg",
    district: "Handschuhsheim",
    latitude: 49.429,
    longitude: 8.687,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "katharina-brenner",
    visitMinute: H(8),
    careMinutes: 45,
  },
  {
    slug: "dieter-kuehn",
    firstName: "Dieter",
    lastName: "Kühn",
    address: "Brückenstraße 30, 69120 Heidelberg",
    district: "Neuenheim",
    latitude: 49.4155,
    longitude: 8.695,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "katharina-brenner",
    visitMinute: H(9),
    careMinutes: 30,
  },
  {
    slug: "ursula-fink",
    firstName: "Ursula",
    lastName: "Fink",
    address: "Karlsruher Straße 80, 69126 Heidelberg",
    district: "Rohrbach",
    latitude: 49.376,
    longitude: 8.681,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "katharina-brenner",
    visitMinute: H(9, 35),
    careMinutes: 30,
  },

  // Tobias Lindner – centre
  {
    slug: "helmut-brandt",
    firstName: "Helmut",
    lastName: "Brandt",
    address: "Plöck 50, 69117 Heidelberg",
    district: "Altstadt",
    latitude: 49.41,
    longitude: 8.7,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "tobias-lindner",
    visitMinute: H(8, 15),
    careMinutes: 40,
  },
  {
    slug: "renate-schulz",
    firstName: "Renate",
    lastName: "Schulz",
    address: "Bergheimer Straße 60, 69115 Heidelberg",
    district: "Bergheim",
    latitude: 49.409,
    longitude: 8.688,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "tobias-lindner",
    visitMinute: H(9, 15),
    careMinutes: 30,
  },
  {
    slug: "gisela-wolf",
    firstName: "Gisela",
    lastName: "Wolf",
    address: "Römerstraße 100, 69115 Heidelberg",
    district: "Weststadt",
    latitude: 49.399,
    longitude: 8.69,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "tobias-lindner",
    visitMinute: H(10, 30),
    careMinutes: 45,
  },

  // Aylin Kaya – ouest
  {
    slug: "heinz-becker",
    firstName: "Heinz",
    lastName: "Becker",
    address: "Eppelheimer Straße 70, 69115 Heidelberg",
    district: "Pfaffengrund",
    latitude: 49.403,
    longitude: 8.656,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "aylin-kaya",
    visitMinute: H(8, 30),
    careMinutes: 30,
  },
  {
    slug: "margot-krueger",
    firstName: "Margot",
    lastName: "Krüger",
    address: "Mannheimer Straße 200, 69123 Heidelberg",
    district: "Wieblingen",
    latitude: 49.418,
    longitude: 8.648,
    geocodingStatus: GeocodingStatus.VALID,
    assignedTo: "aylin-kaya",
    visitMinute: H(9, 30),
    careMinutes: 30,
  },
];

/**
 * Le jeu pour une démonstration un `day` donné, décalé de `shiftMinutes`.
 *
 * Toutes les visites régulières tombent ce jour-là : la semaine passée (même
 * jour) sert d'historique, sans quoi la fiche patient s'ouvrirait vide.
 */
export function prospectDataset(day: WeekDay, shiftMinutes: number): DemoDataset {
  if (!WORK_WEEK.includes(day)) {
    throw new Error(
      `Le jeu prospect se joue un jour ouvré (lundi–vendredi), reçu ${day}. ` +
        "Passer --now=<date et heure du rendez-vous>.",
    );
  }
  const at = (minute: number): number => minute + shiftMinutes;

  return {
    profile: "prospect",
    orgName: "Demo-Pflegedienst Sonnenhang",
    idNamespace: "prospect:",
    caregivers: [
      {
        slug: "katharina-brenner",
        firstName: "Katharina",
        lastName: "Brenner",
        email: "katharina.brenner@sonnenhang.demo",
        qualification: Qualification.PFLEGEFACHKRAFT,
        contractType: ContractType.FULL_100,
        weeklyHours: 40,
        workDays: WORK_WEEK,
        maxPatients: 12,
        hiredOn: "2021-04-01",
        gpsConsent: true,
      },
      {
        slug: "tobias-lindner",
        firstName: "Tobias",
        lastName: "Lindner",
        email: "tobias.lindner@sonnenhang.demo",
        qualification: Qualification.PFLEGEFACHKRAFT,
        contractType: ContractType.PART_80,
        weeklyHours: 32,
        workDays: WORK_WEEK,
        maxPatients: 10,
        hiredOn: "2022-10-01",
        gpsConsent: true,
      },
      {
        slug: "aylin-kaya",
        firstName: "Aylin",
        lastName: "Kaya",
        email: "aylin.kaya@sonnenhang.demo",
        qualification: Qualification.PFLEGEHILFSKRAFT,
        contractType: ContractType.FULL_100,
        weeklyHours: 40,
        workDays: WORK_WEEK,
        maxPatients: 12,
        hiredOn: "2023-02-15",
        gpsConsent: true,
      },
    ],
    staffUsers: [
      { slug: "admin", email: "admin@sonnenhang.demo", role: UserRole.STRUKTUR_ADMIN },
      { slug: "koordinator", email: "koordination@sonnenhang.demo", role: UserRole.KOORDINATOR },
      { slug: "hr", email: "personal@sonnenhang.demo", role: UserRole.HR },
    ],
    patients: PATIENTS.map((p) => ({ ...p, visitDay: day, visitMinute: at(p.visitMinute) })),
    unplannedThisWeek: [],
    absences: [
      {
        // La semaine PROCHAINE : visible dans le module Abwesenheiten, sans
        // rien retirer à la journée montrée (une absence du jour ferait
        // passer la tournée en « Nicht einsetzbar »).
        slug: "tobias-urlaub",
        caregiver: "tobias-lindner",
        type: AbsenceType.VACATION,
        status: AbsenceStatus.APPROVED,
        fromDayOffset: 0,
        toDayOffset: 4,
        reason: "Jahresurlaub",
        weekOffset: 1,
      },
    ],
    replacements: [],
    emergencies: [
      {
        // APRÈS la tournée d'Aylin, et non tôt le matin : GET /routes compte
        // les visites non liées de la fachkraft dans sa tournée, mais
        // assessTour les place en fin de séquence au lieu de les insérer à
        // leur heure. Une urgence à 07:30 y produirait un faux retard de
        // 150 min, et la tournée passerait « Geht nicht auf ».
        patient: "margot-krueger",
        performedBy: "aylin-kaya",
        dayOffset: DAY_OFFSET[day],
        minute: at(H(11)),
        reason: "Sturz, Angehörige rufen an – Kontrolle und Mobilisation",
      },
      {
        // Après la tournée de Tobias, encore à venir.
        patient: "renate-schulz",
        performedBy: "tobias-lindner",
        dayOffset: DAY_OFFSET[day],
        minute: at(H(12)),
        reason: "Hausarzt meldet erhöhte Blutzuckerwerte – Kontrolle und Rücksprache",
      },
    ],
    vehicles: [
      {
        slug: "hd-sh-11",
        label: "HD-SH 11 (VW Caddy)",
        leasingKmLimit: 30_000,
        leasingKmUsed: 21_300,
        leasingEndDate: "2027-05-31",
      },
      {
        slug: "hd-sh-22",
        label: "HD-SH 22 (Opel Corsa)",
        leasingKmLimit: 30_000,
        leasingKmUsed: 9_800,
        leasingEndDate: "2027-11-30",
      },
      {
        slug: "hd-sh-33",
        label: "HD-SH 33 (Renault Zoe)",
        leasingKmLimit: 25_000,
        leasingKmUsed: 4_200,
        leasingEndDate: "2028-03-31",
      },
    ],
    homeBase: {
      address: "Bergheimer Straße 20, 69115 Heidelberg",
      latitude: 49.4093,
      longitude: 8.693,
    },
    expectsInvalidAddress: false,
  };
}
