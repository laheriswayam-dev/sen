/**
 * EDU-INSIGHT 2.0 — Demonstration Intervention Store
 *
 * Module: src/lib/ai/demo-intervention-store.ts
 * Classification: Client-Side Demonstration Storage Only (Zero Supabase Writes)
 * Storage Key: edu-insight-demo-interventions-v1
 *
 * GOVERNANCE INVARIANTS:
 * 1. Progress and tracking states are strictly stored in browser localStorage.
 * 2. Zero writes to official university database tables or Supabase schemas.
 * 3. Does not send real emails, create official university notifications, or assign real staff.
 * 4. Demonstration progress is separate from institutional student records.
 */

import type { FacultyTargetRole } from "../../src/lib/ai/cloudflare-advisor-client";

export type DemoInterventionStatus =
  | "DRAFT"
  | "REVIEWED"
  | "APPROVED_IN_DEMO"
  | "IN_PROGRESS_IN_DEMO"
  | "COMPLETED_IN_DEMO"
  | "OUTCOME_RECORDED_IN_DEMO"
  | "REJECTED_IN_DEMO";

export interface DemoIntervention {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  type: string; // e.g. INDIVIDUAL_MENTORING, SUBJECT_REMEDIAL, PREREQUISITE_REVISION, ACADEMIC_COUNSELLING, ASSESSMENT_PREPARATION, FACULTY_FOLLOW_UP, ACADEMIC_PROGRESS_REVIEW
  targetRole: FacultyTargetRole;
  priority: "HIGH" | "MEDIUM" | "LOW";
  urgency: "IMMEDIATE" | "UPCOMING_WEEK" | "SEMESTER_LONG";
  suggestedTimeframe: string;
  actionDescription: string;
  expectedSupportOutcome: string;
  suggestedFollowUpMethod: string;
  supportingEvidence: string;
  evidenceLimitations: string;
  sourceCitations: string[];
  status: DemoInterventionStatus;
  facultyNotes?: string[];
  outcome?: string;
  reviewedAt?: string;
  approvedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DemoTimelineEvent {
  id: string;
  interventionId: string;
  studentId: string;
  action: string;
  previousStatus?: DemoInterventionStatus;
  newStatus?: DemoInterventionStatus;
  note?: string;
  timestamp: string;
}

export const STORAGE_KEY_INTERVENTIONS = "edu-insight-demo-interventions-v1";
export const STORAGE_KEY_TIMELINE = "edu-insight-demo-timeline-v1";

export class DemoInterventionStore {
  /**
   * Retrieve all stored demonstration interventions from browser local storage.
   */
  public static getStoredInterventions(): DemoIntervention[] {
    if (typeof window === "undefined") return [];
    try {
      const data = localStorage.getItem(STORAGE_KEY_INTERVENTIONS);
      if (!data) return [];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn("Failed to parse stored demo interventions:", err);
      return [];
    }
  }

  /**
   * Save or update an intervention in demonstration storage.
   */
  public static saveIntervention(item: DemoIntervention): void {
    if (typeof window === "undefined") return;
    try {
      const all = this.getStoredInterventions();
      const existingIdx = all.findIndex((i) => i.id === item.id);
      const now = new Date().toISOString();

      if (existingIdx >= 0) {
        all[existingIdx] = { ...item, updatedAt: now };
      } else {
        all.unshift({ ...item, createdAt: item.createdAt || now, updatedAt: now });
      }

      localStorage.setItem(STORAGE_KEY_INTERVENTIONS, JSON.stringify(all));
    } catch (err) {
      console.warn("Failed to save demo intervention:", err);
    }
  }

  /**
   * Batch upsert interventions (e.g. when Gemma generates new draft suggestions).
   */
  public static batchUpsertInterventions(items: DemoIntervention[]): void {
    if (typeof window === "undefined") return;
    try {
      const existing = this.getStoredInterventions();
      const existingMap = new Map(existing.map((i) => [i.id, i]));

      for (const item of items) {
        if (!existingMap.has(item.id)) {
          existingMap.set(item.id, item);
          this.recordTimelineEvent({
            interventionId: item.id,
            studentId: item.studentId,
            action: "DRAFT_CREATED",
            newStatus: item.status,
            note: `Draft suggestion generated: ${item.title}`,
          });
        }
      }

      const merged = Array.from(existingMap.values());
      localStorage.setItem(STORAGE_KEY_INTERVENTIONS, JSON.stringify(merged));
    } catch (err) {
      console.warn("Failed to batch save demo interventions:", err);
    }
  }

  /**
   * Transition an intervention to a new status with audit logging.
   */
  public static updateInterventionStatus(
    id: string,
    newStatus: DemoInterventionStatus,
    note?: string
  ): DemoIntervention | null {
    if (typeof window === "undefined") return null;
    try {
      const all = this.getStoredInterventions();
      const idx = all.findIndex((i) => i.id === id);
      if (idx < 0) return null;

      const current = all[idx];
      const previousStatus = current.status;
      const now = new Date().toISOString();

      const updated: DemoIntervention = {
        ...current,
        status: newStatus,
        updatedAt: now,
      };

      if (newStatus === "REVIEWED" && !updated.reviewedAt) {
        updated.reviewedAt = now;
      }
      if (newStatus === "APPROVED_IN_DEMO" && !updated.approvedAt) {
        updated.approvedAt = now;
      }
      if (newStatus === "COMPLETED_IN_DEMO" && !updated.completedAt) {
        updated.completedAt = now;
      }

      if (note && note.trim()) {
        updated.facultyNotes = [...(updated.facultyNotes || []), note.trim()];
      }

      all[idx] = updated;
      localStorage.setItem(STORAGE_KEY_INTERVENTIONS, JSON.stringify(all));

      this.recordTimelineEvent({
        interventionId: id,
        studentId: current.studentId,
        action: `STATUS_CHANGE_TO_${newStatus}`,
        previousStatus,
        newStatus,
        note: note || `Status updated from ${previousStatus} to ${newStatus}`,
      });

      return updated;
    } catch (err) {
      console.warn("Failed to update demo intervention status:", err);
      return null;
    }
  }

  /**
   * Add a synthetic follow-up note to an existing intervention.
   */
  public static addFollowUpNote(id: string, note: string): DemoIntervention | null {
    if (typeof window === "undefined" || !note.trim()) return null;
    try {
      const all = this.getStoredInterventions();
      const idx = all.findIndex((i) => i.id === id);
      if (idx < 0) return null;

      const current = all[idx];
      const now = new Date().toISOString();
      const updated: DemoIntervention = {
        ...current,
        facultyNotes: [...(current.facultyNotes || []), note.trim()],
        updatedAt: now,
      };

      all[idx] = updated;
      localStorage.setItem(STORAGE_KEY_INTERVENTIONS, JSON.stringify(all));

      this.recordTimelineEvent({
        interventionId: id,
        studentId: current.studentId,
        action: "NOTE_ADDED",
        newStatus: current.status,
        note: `Faculty Follow-Up Note: ${note.trim().slice(0, 120)}...`,
      });

      return updated;
    } catch (err) {
      console.warn("Failed to add note to demo intervention:", err);
      return null;
    }
  }

  /**
   * Record a final demonstration outcome.
   */
  public static recordOutcome(id: string, outcome: string): DemoIntervention | null {
    if (typeof window === "undefined" || !outcome.trim()) return null;
    try {
      const all = this.getStoredInterventions();
      const idx = all.findIndex((i) => i.id === id);
      if (idx < 0) return null;

      const current = all[idx];
      const previousStatus = current.status;
      const now = new Date().toISOString();
      const updated: DemoIntervention = {
        ...current,
        status: "OUTCOME_RECORDED_IN_DEMO",
        outcome: outcome.trim(),
        completedAt: current.completedAt || now,
        updatedAt: now,
      };

      all[idx] = updated;
      localStorage.setItem(STORAGE_KEY_INTERVENTIONS, JSON.stringify(all));

      this.recordTimelineEvent({
        interventionId: id,
        studentId: current.studentId,
        action: "OUTCOME_RECORDED",
        previousStatus,
        newStatus: "OUTCOME_RECORDED_IN_DEMO",
        note: `Outcome Recorded: ${outcome.trim().slice(0, 120)}...`,
      });

      return updated;
    } catch (err) {
      console.warn("Failed to record outcome for demo intervention:", err);
      return null;
    }
  }

  /**
   * Edit draft content (description, timeframe, targetRole, priority).
   */
  public static updateInterventionContent(
    id: string,
    updates: Partial<Pick<DemoIntervention, "title" | "actionDescription" | "suggestedTimeframe" | "targetRole" | "priority">>
  ): DemoIntervention | null {
    if (typeof window === "undefined") return null;
    try {
      const all = this.getStoredInterventions();
      const idx = all.findIndex((i) => i.id === id);
      if (idx < 0) return null;

      const current = all[idx];
      const now = new Date().toISOString();
      const updated: DemoIntervention = {
        ...current,
        ...updates,
        updatedAt: now,
      };

      all[idx] = updated;
      localStorage.setItem(STORAGE_KEY_INTERVENTIONS, JSON.stringify(all));

      this.recordTimelineEvent({
        interventionId: id,
        studentId: current.studentId,
        action: "DRAFT_EDITED",
        newStatus: current.status,
        note: `Intervention content customized by faculty.`,
      });

      return updated;
    } catch (err) {
      console.warn("Failed to update intervention content:", err);
      return null;
    }
  }

  /**
   * Reset demonstration tracking data (clears localStorage key).
   */
  public static resetDemoInterventions(): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem(STORAGE_KEY_INTERVENTIONS);
      localStorage.removeItem(STORAGE_KEY_TIMELINE);
    } catch (err) {
      console.warn("Failed to reset demo interventions:", err);
    }
  }

  /**
   * Retrieve timeline audit events.
   */
  public static getTimelineEvents(): DemoTimelineEvent[] {
    if (typeof window === "undefined") return [];
    try {
      const data = localStorage.getItem(STORAGE_KEY_TIMELINE);
      if (!data) return [];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn("Failed to parse timeline events:", err);
      return [];
    }
  }

  private static recordTimelineEvent(
    event: Omit<DemoTimelineEvent, "id" | "timestamp">
  ): void {
    if (typeof window === "undefined") return;
    try {
      const events = this.getTimelineEvents();
      const newEvent: DemoTimelineEvent = {
        ...event,
        id: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
      };
      events.unshift(newEvent);
      // Keep up to 100 events
      const bounded = events.slice(0, 100);
      localStorage.setItem(STORAGE_KEY_TIMELINE, JSON.stringify(bounded));
    } catch (err) {
      console.warn("Failed to record timeline event:", err);
    }
  }
}

