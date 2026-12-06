import { describe, it, expect } from "vitest";
import { assessTour, checkTourFeasibility, type FeasibilityReport, type TourStop, type VisitForTour } from "../../src/lib/vrptw/feasibility.js";
import {
  PROSPECT_SHIFT_RANGE,
  prospectDataset,
  prospectShiftFor,
} from "../../src/scripts/demo/prospect-data.js";
import type { DemoDataset } from "../../src/scripts/demo/demo-data.js";

/**
 * Le jeu prospect promet une journée précise : trois tournées, dont UNE qui ne
 * tient pas. Si une coordonnée ou un horaire bouge, la démonstration montrerait
 * trois tournées vertes, ou deux rouges, sans que personne ne le sache avant
 * le rendez-vous. Ce test passe par la fonction de faisabilité du produit,
 * celle que GET /routes appelle, et non par un recalcul à part.
 */

function toursOf(dataset: DemoDataset): Map<string, TourStop[]> {
  const tours = new Map<string, TourStop[]>();
  for (const patient of dataset.patients) {
    const stop: TourStop = {
      visitId: patient.slug,
      patientName: patient.lastName,
      scheduledAt: new Date(Date.UTC(2026, 11, 8, 0, patient.visitMinute)),
      durationMinutes: patient.careMinutes ?? 30,
      lat: patient.latitude!,
      lng: patient.longitude!,
    };
    const tour = tours.get(patient.assignedTo) ?? [];
    tour.push(stop);
    tours.set(patient.assignedTo, tour);
  }
  for (const tour of tours.values()) tour.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
  return tours;
}

/**
 * Ce que GET /routes calcule réellement pour chaque fachkraft : les visites
 * de la tournée dans leur ordre, PLUS ses visites non liées du jour – donc ses
 * urgences – que assessTour ajoute en fin de séquence. Ignorer ces dernières
 * a déjà donné un test vert et une tournée rouge en production.
 */
function apiReports(dataset: DemoDataset): Map<string, FeasibilityReport> {
  const at = (minute: number): Date => new Date(Date.UTC(2026, 11, 8, 0, minute));
  const patientBySlug = new Map(dataset.patients.map((p) => [p.slug, p]));
  const asVisit = (id: string, slug: string, minute: number): VisitForTour => {
    const p = patientBySlug.get(slug)!;
    return {
      id,
      scheduledAt: at(minute),
      patient: { firstName: p.firstName, lastName: p.lastName, careMinutes: p.careMinutes, latitude: p.latitude, longitude: p.longitude },
    };
  };

  const reports = new Map<string, FeasibilityReport>();
  for (const caregiver of dataset.caregivers) {
    const regular = dataset.patients
      .filter((p) => p.assignedTo === caregiver.slug)
      .sort((a, b) => a.visitMinute - b.visitMinute)
      .map((p) => asVisit(p.slug, p.slug, p.visitMinute));
    const emergencies = dataset.emergencies
      .filter((e) => e.performedBy === caregiver.slug)
      .map((e) => asVisit(`emergency:${e.patient}`, e.patient, e.minute));
    reports.set(
      caregiver.slug,
      assessTour([...regular, ...emergencies], regular.map((v) => v.id)),
    );
  }
  return reports;
}

describe("jeu de démonstration prospect", () => {
  const dataset = prospectDataset("TUE", 0);

  it("compte 3 fachkräfte, 8 patients géocodés et 10 visites dont 2 urgences", () => {
    expect(dataset.caregivers).toHaveLength(3);
    expect(dataset.patients).toHaveLength(8);
    expect(dataset.patients.every((p) => p.geocodingStatus === "VALID" && p.latitude !== null)).toBe(true);
    expect(dataset.patients.length + dataset.emergencies.length).toBe(10);
  });

  it("respecte la règle 1 : une visite régulière par patient, le reste en urgence avec motif", () => {
    const slugs = dataset.patients.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(dataset.emergencies.every((e) => e.reason.length > 0)).toBe(true);
  });

  it("montre exactement une tournée qui ne tient pas : celle de Katharina, à Frau Fink", () => {
    const reports = new Map(
      [...toursOf(dataset)].map(([caregiver, stops]) => [caregiver, checkTourFeasibility(stops)]),
    );
    expect(reports.get("katharina-brenner")?.feasible).toBe(false);
    expect(reports.get("katharina-brenner")?.violations.map((v) => v.visitId)).toEqual(["ursula-fink"]);
    expect(reports.get("tobias-lindner")?.feasible).toBe(true);
    expect(reports.get("aylin-kaya")?.feasible).toBe(true);
  });

  it("donne le même verdict que GET /routes, urgences comprises", () => {
    const reports = apiReports(dataset);
    expect(reports.get("katharina-brenner")?.violations.map((v) => v.visitId)).toEqual(["ursula-fink"]);
    expect(reports.get("tobias-lindner")?.feasible).toBe(true);
    expect(reports.get("aylin-kaya")?.feasible).toBe(true);
  });

  it("garde la même faisabilité quel que soit le décalage horaire", () => {
    const shifted = prospectDataset("TUE", PROSPECT_SHIFT_RANGE.max);
    const verdicts = (d: DemoDataset): boolean[] =>
      [...toursOf(d).values()].map((stops) => checkTourFeasibility(stops).feasible);
    expect(verdicts(shifted)).toEqual(verdicts(dataset));
  });

  it("refuse un week-end : les contrats sont du lundi au vendredi", () => {
    expect(() => prospectDataset("SUN", 0)).toThrow(/jour ouvré/);
  });

  it("décale au quart d'heure, dans la plage admise", () => {
    expect(prospectShiftFor(10 * 60)).toBe(0);
    expect(prospectShiftFor(14 * 60 + 7)).toBe(240);
    expect(prospectShiftFor(6 * 60)).toBe(PROSPECT_SHIFT_RANGE.min);
    expect(prospectShiftFor(22 * 60)).toBe(PROSPECT_SHIFT_RANGE.max);
  });
});
