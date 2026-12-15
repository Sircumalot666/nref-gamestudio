import { describe, expect, it } from 'vitest';
import { mainQuest } from '../config/jamParameters.ts';
import {
  createMainQuest,
  defineMainGoal,
  dropQuestStep,
  nameQuestStep,
  recordQuestContribution,
  remapQuestStep,
} from '../engine/systems/mainQuest.ts';

describe('mainQuest (REQ-GJ-22)', () => {
  it('Fortschritt entsteht AUSSCHLIESSLICH durch benannte Schritte', () => {
    const quest = createMainQuest();

    // Ohne Ziel: nichts zahlt irgendwohin ein.
    expect(nameQuestStep(quest, 'Rumpf stabilisieren', 4, 100)).toBeNull();
    expect(defineMainGoal(quest, 'Signalpark errichten', 10, 100)).toBe(true);

    // Beitrag auf UNBEKANNTEN Schritt: verworfen, keine Bilanzbewegung.
    const ghost = recordQuestContribution(quest, 'phantom-step', 5, 110);
    expect(ghost.accepted).toBe(false);
    expect(ghost.stepDone).toBeNull();
    expect(ghost.completed).toBeNull();
    expect(quest.contributedTotal).toBe(0);

    // Erst der benannte Schritt nimmt Arbeit an.
    const named = nameQuestStep(quest, 'Rumpf stabilisieren', 4, 120);
    expect(named?.kind).toBe('questStepNamed');
    expect(named?.slotIndex).toBe(0);
    expect(named?.isRemap).toBe(false);

    const pay = recordQuestContribution(quest, named!.stepId, 3, 130);
    expect(pay.accepted).toBe(true);
    expect(pay.stepDone).toBeNull(); // Ziel 4, erst 3 — Schritt läuft noch
    expect(quest.contributedTotal).toBe(3);

    const finish = recordQuestContribution(quest, named!.stepId, 1, 140);
    expect(finish.accepted).toBe(true);
    expect(finish.stepDone?.investedParts).toBe(4); // Schritt fertig
    expect(finish.completed).toBeNull(); // Globalziel (10) noch fern

    // Slot-Limit hält: stepSlotsMax Schritte passen, mehr nicht.
    for (let i = 1; i < mainQuest.stepSlotsMax; i++) {
      expect(nameQuestStep(quest, `Schritt ${i}`, 1, 150 + i)).not.toBeNull();
    }
    expect(nameQuestStep(quest, 'Zu viel', 1, 199)).toBeNull();

    // Schritt herausnehmen gibt den Slot frei; investierte Teile bleiben verrechnet.
    expect(dropQuestStep(quest, named!.stepId)).toBe(true);
    expect(quest.contributedTotal).toBe(4); // Bilanz unangetastet
    expect(nameQuestStep(quest, 'Nachrücker', 1, 200)).not.toBeNull();
  });

  it('Umordnen erhält investierte Anteile (preserveInvestedOnRemap)', () => {
    const quest = createMainQuest();
    defineMainGoal(quest, 'Antennenturm aufrichten', 12, 10);
    const step = nameQuestStep(quest, 'Fundament giessen', 6, 20)!;
    recordQuestContribution(quest, step.stepId, 4, 30);

    const remapped = remapQuestStep(quest, step.stepId, 'Fundament verbreitern', 9, 40);
    expect(remapped?.isRemap).toBe(true);
    const edited = quest.steps.find((s) => s.id === step.stepId)!;
    expect(edited.title).toBe('Fundament verbreitern');
    expect(edited.targetParts).toBe(9);
    expect(edited.investedParts).toBe(4); // Investition überlebt die Umplanung
    expect(quest.contributedTotal).toBe(4); // globale Bilanz ebenfalls

    // Gegenroute (Explizit-Override): Investition im SCHRITT genullt,
    // doch die globale Bilanz bleibt bewahrt — nie geht Gearbeitetes verloren.
    const wiped = remapQuestStep(quest, step.stepId, 'Neuausrichtung', 9, 50, {
      preserveInvested: false,
    })!;
    expect(wiped.isRemap).toBe(true);
    expect(quest.steps.find((s) => s.id === step.stepId)!.investedParts).toBe(0);
    expect(quest.contributedTotal).toBe(4);
  });

  it('Fertigstellung löst die Dock-Zeremonie GENAU EINMAL aus', () => {
    const quest = createMainQuest();
    defineMainGoal(quest, 'Leuchtturm andocken', 5, 10);
    const step = nameQuestStep(quest, 'Gesamtmontage', 5, 20)!;

    const first = recordQuestContribution(quest, step.stepId, 5, 30);
    expect(first.accepted).toBe(true);
    expect(first.completed?.kind).toBe('questCompleted');
    expect(first.completed?.goalTitle).toBe('Leuchtturm andocken');
    expect(first.completed?.contributedTotal).toBe(5);
    expect(quest.completedAtMs).toBe(30);

    // Alles danach bleibt wirkungslos — kein zweites Feuern, keine Bewegung.
    const again = recordQuestContribution(quest, step.stepId, 5, 40);
    expect(again.accepted).toBe(false);
    expect(again.completed).toBeNull();
    expect(quest.completedAtMs).toBe(30);
    expect(quest.contributedTotal).toBe(5);

    // Ziel-Erneuerung nach Fertigstellung dauerhaft gesperrt.
    expect(defineMainGoal(quest, 'Zweites Leben', 5, 50)).toBe(false);
    expect(nameQuestStep(quest, 'Neuer Schritt', 1, 60)).toBeNull();
    expect(dropQuestStep(quest, step.stepId)).toBe(false);
  });
});
