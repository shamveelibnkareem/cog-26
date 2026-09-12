import { CompetitionEvent, EventCandidate } from "./types";

export interface CandidateClash {
  id: string;
  candidateId: string;
  candidateName: string;
  chestNumber: string;
  teamName: string;
  eventA: {
    id: string;
    name: string;
    venue: string;
    startTime: string;
    endTime: string;
  };
  eventB: {
    id: string;
    name: string;
    venue: string;
    startTime: string;
    endTime: string;
  };
  overlapDurationMinutes: number;
  overlapWindow: string;
}

export interface VenueClash {
  id: string;
  venueName: string;
  eventA: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
  };
  eventB: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
  };
  overlapDurationMinutes: number;
  overlapWindow: string;
}

export interface ClashDetectionResult {
  candidateClashes: CandidateClash[];
  venueClashes: VenueClash[];
  clashingCandidateCount: number;
  clashingEventIds: string[];
  clashCountByEventId: Record<string, number>;
  totalClashesCount: number;
}

export interface ParsedScheduleRow {
  csvRowIndex: number;
  rawEventName: string;
  matchedEventId: string | null;
  matchedEventName: string | null;
  startTime: string | null;
  endTime: string | null;
  venue: string;
  isValid: boolean;
  statusMessage: string;
}

export interface ParsedScheduleResult {
  rows: ParsedScheduleRow[];
  matchedCount: number;
  unmatchedCount: number;
  validRowsToApply: Array<{
    eventId: string;
    start_time: string;
    end_time: string;
    venue_name: string;
  }>;
}

/**
 * Normalizes an event name for fuzzy matching across varying punctuation, spacing, and case.
 */
export function normalizeEventName(name: string): string {
  if (!name) return "";
  return name
    .toLowerCase()
    .replace(/[\(\)\[\]\{\}\'\"_\-\/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse any standard date or time string into Unix epoch milliseconds.
 * Supports:
 * - ISO strings (e.g. 2026-08-12T09:00:00Z)
 * - Standard datetime (e.g. 2026-08-12 09:00, 12-08-2026 09:30 AM)
 * - Time-only (e.g. 09:00 AM, 14:30), which defaults to fest day 2026-08-12
 */
export function parseDateToTimestamp(raw?: string | null, fallbackDateStr = "2026-08-12"): number | null {
  if (!raw || typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();

  // 1. Direct standard parse
  const directDate = new Date(trimmed);
  if (!isNaN(directDate.getTime()) && trimmed.includes("-") && trimmed.length >= 10) {
    return directDate.getTime();
  }

  // 2. Format DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    let hours = dmyMatch[4] ? parseInt(dmyMatch[4], 10) : 0;
    const minutes = dmyMatch[5] ? parseInt(dmyMatch[5], 10) : 0;
    const seconds = dmyMatch[6] ? parseInt(dmyMatch[6], 10) : 0;
    const meridiem = dmyMatch[7]?.toUpperCase();

    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;

    const parsed = new Date(year, month, day, hours, minutes, seconds);
    if (!isNaN(parsed.getTime())) return parsed.getTime();
  }

  // 3. Time-only format: HH:mm or HH:mm AM/PM (e.g. "09:30 AM", "14:00")
  const timeOnlyMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (timeOnlyMatch) {
    let hours = parseInt(timeOnlyMatch[1], 10);
    const minutes = parseInt(timeOnlyMatch[2], 10);
    const seconds = timeOnlyMatch[3] ? parseInt(timeOnlyMatch[3], 10) : 0;
    const meridiem = timeOnlyMatch[4]?.toUpperCase();

    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;

    const [fYear, fMonth, fDay] = fallbackDateStr.split("-").map((v) => parseInt(v, 10));
    const parsed = new Date(fYear, (fMonth || 1) - 1, fDay || 1, hours, minutes, seconds);
    if (!isNaN(parsed.getTime())) return parsed.getTime();
  }

  // Fallback direct Date attempt
  const finalAttempt = new Date(trimmed);
  return isNaN(finalAttempt.getTime()) ? null : finalAttempt.getTime();
}

/**
 * Formats an epoch millisecond timestamp into a human-friendly label.
 */
export function formatTimestampToDisplay(ms: number): string {
  try {
    const d = new Date(ms);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return new Date(ms).toISOString();
  }
}

/**
 * Extracts a normalized time interval for an event.
 * Defaults duration to 45 minutes if end_time is not specified.
 */
export function getEventTimeInterval(event: CompetitionEvent): {
  startMs: number | null;
  endMs: number | null;
  hasSchedule: boolean;
} {
  const startRaw = event.start_time || event.scheduled_time;
  const startMs = parseDateToTimestamp(startRaw);

  if (!startMs) {
    return { startMs: null, endMs: null, hasSchedule: false };
  }

  let endMs = parseDateToTimestamp(event.end_time);
  if (!endMs || endMs <= startMs) {
    // Default duration: 45 minutes
    endMs = startMs + 45 * 60 * 1000;
  }

  return { startMs, endMs, hasSchedule: true };
}

/**
 * Computes overlap between two time intervals.
 */
export function checkIntervalOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): {
  overlaps: boolean;
  overlapMinutes: number;
  overlapStartMs: number;
  overlapEndMs: number;
} {
  const overlapStartMs = Math.max(startA, startB);
  const overlapEndMs = Math.min(endA, endB);
  const overlaps = overlapStartMs < overlapEndMs;
  const overlapMinutes = overlaps
    ? Math.max(1, Math.round((overlapEndMs - overlapStartMs) / (60 * 1000)))
    : 0;

  return {
    overlaps,
    overlapMinutes,
    overlapStartMs,
    overlapEndMs,
  };
}

/**
 * Core Clash Engine: Detects Candidate Clashes and Venue Clashes across all events.
 */
export function detectClashes(
  events: CompetitionEvent[],
  registrations: EventCandidate[]
): ClashDetectionResult {
  const candidateClashes: CandidateClash[] = [];
  const venueClashes: VenueClash[] = [];
  const clashingCandidateIds = new Set<string>();
  const clashingEventIds = new Set<string>();
  const clashCountByEventId: Record<string, number> = {};

  // 1. Group registrations by event_id for fast O(1) candidate lookups
  const eventRegistrationsMap = new Map<string, EventCandidate[]>();
  for (const reg of registrations) {
    if (!reg.event_id) continue;
    const existing = eventRegistrationsMap.get(reg.event_id) || [];
    existing.push(reg);
    eventRegistrationsMap.set(reg.event_id, existing);
  }

  // 2. Pre-calculate time intervals for scheduled events
  const scheduledEvents: Array<{
    event: CompetitionEvent;
    startMs: number;
    endMs: number;
    venueNormalized: string;
  }> = [];

  for (const event of events) {
    const { startMs, endMs, hasSchedule } = getEventTimeInterval(event);
    if (hasSchedule && startMs !== null && endMs !== null) {
      const venue = (event.venue_name || event.venue || "").trim().toLowerCase();
      scheduledEvents.push({
        event,
        startMs,
        endMs,
        venueNormalized: venue,
      });
    }
  }

  // 3. Pairwise comparison of all scheduled events (i < j)
  for (let i = 0; i < scheduledEvents.length; i++) {
    for (let j = i + 1; j < scheduledEvents.length; j++) {
      const itemA = scheduledEvents[i];
      const itemB = scheduledEvents[j];

      const overlap = checkIntervalOverlap(
        itemA.startMs,
        itemA.endMs,
        itemB.startMs,
        itemB.endMs
      );

      if (!overlap.overlaps) continue;

      const overlapWindow = `${formatTimestampToDisplay(overlap.overlapStartMs)} - ${new Date(overlap.overlapEndMs).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })} (${overlap.overlapMinutes} min overlap)`;

      // A. Check Candidate Clashes: candidates registered in BOTH events
      const candidatesA = eventRegistrationsMap.get(itemA.event.id) || [];
      const candidatesB = eventRegistrationsMap.get(itemB.event.id) || [];

      if (candidatesA.length > 0 && candidatesB.length > 0) {
        // Fast map of candidate_id / chest_number from Event B
        const bCandidatesMap = new Map<string, EventCandidate>();
        for (const cb of candidatesB) {
          if (cb.candidate_id) bCandidatesMap.set(cb.candidate_id, cb);
          if (cb.chest_number) bCandidatesMap.set(cb.chest_number.trim().toLowerCase(), cb);
        }

        for (const ca of candidatesA) {
          const match =
            (ca.candidate_id && bCandidatesMap.get(ca.candidate_id)) ||
            (ca.chest_number && bCandidatesMap.get(ca.chest_number.trim().toLowerCase()));

          if (match) {
            const candId = ca.candidate_id || match.candidate_id || ca.id;
            const clashId = `cand-clash-${itemA.event.id}-${itemB.event.id}-${candId}`;

            clashingCandidateIds.add(candId);
            clashingEventIds.add(itemA.event.id);
            clashingEventIds.add(itemB.event.id);

            clashCountByEventId[itemA.event.id] = (clashCountByEventId[itemA.event.id] || 0) + 1;
            clashCountByEventId[itemB.event.id] = (clashCountByEventId[itemB.event.id] || 0) + 1;

            candidateClashes.push({
              id: clashId,
              candidateId: candId,
              candidateName: ca.candidate_name || match.candidate_name || "Unknown Candidate",
              chestNumber: ca.chest_number || match.chest_number || "-",
              teamName: ca.team_name || match.team_name || "-",
              eventA: {
                id: itemA.event.id,
                name: itemA.event.name,
                venue: itemA.event.venue_name || itemA.event.venue || "TBD",
                startTime: formatTimestampToDisplay(itemA.startMs),
                endTime: formatTimestampToDisplay(itemA.endMs),
              },
              eventB: {
                id: itemB.event.id,
                name: itemB.event.name,
                venue: itemB.event.venue_name || itemB.event.venue || "TBD",
                startTime: formatTimestampToDisplay(itemB.startMs),
                endTime: formatTimestampToDisplay(itemB.endMs),
              },
              overlapDurationMinutes: overlap.overlapMinutes,
              overlapWindow,
            });
          }
        }
      }

      // B. Check Venue Clashes: two different events overlapping at the exact same venue
      if (
        itemA.venueNormalized &&
        itemB.venueNormalized &&
        itemA.venueNormalized !== "tbd" &&
        itemA.venueNormalized !== "unassigned" &&
        itemA.venueNormalized === itemB.venueNormalized
      ) {
        const venueClashId = `venue-clash-${itemA.event.id}-${itemB.event.id}`;
        clashingEventIds.add(itemA.event.id);
        clashingEventIds.add(itemB.event.id);

        venueClashes.push({
          id: venueClashId,
          venueName: itemA.event.venue_name || itemA.event.venue,
          eventA: {
            id: itemA.event.id,
            name: itemA.event.name,
            startTime: formatTimestampToDisplay(itemA.startMs),
            endTime: formatTimestampToDisplay(itemA.endMs),
          },
          eventB: {
            id: itemB.event.id,
            name: itemB.event.name,
            startTime: formatTimestampToDisplay(itemB.startMs),
            endTime: formatTimestampToDisplay(itemB.endMs),
          },
          overlapDurationMinutes: overlap.overlapMinutes,
          overlapWindow,
        });
      }
    }
  }

  return {
    candidateClashes,
    venueClashes,
    clashingCandidateCount: clashingCandidateIds.size,
    clashingEventIds: Array.from(clashingEventIds),
    clashCountByEventId,
    totalClashesCount: candidateClashes.length + venueClashes.length,
  };
}

/**
 * Parse uploaded CSV spreadsheet into structured timetable data with automated fuzzy matching.
 */
export function parseScheduleCSV(
  csvContent: string,
  existingEvents: CompetitionEvent[]
): ParsedScheduleResult {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], matchedCount: 0, unmatchedCount: 0, validRowsToApply: [] };
  }

  // Parse header
  const headerTokens = parseCSVLine(lines[0]).map((h) => h.toLowerCase().trim());
  let eventNameIdx = headerTokens.findIndex((h) => h.includes("event") || h.includes("competition") || h.includes("name"));
  let startIdx = headerTokens.findIndex((h) => h.includes("start"));
  let endIdx = headerTokens.findIndex((h) => h.includes("end"));
  let venueIdx = headerTokens.findIndex((h) => h.includes("venue") || h.includes("stage") || h.includes("hall") || h.includes("location"));
  let dateIdx = headerTokens.findIndex((h) => h.includes("date") || h.includes("day"));

  // Default index fallback if header names are unusual
  if (eventNameIdx === -1) eventNameIdx = 0;
  if (startIdx === -1) startIdx = 1;
  if (endIdx === -1) endIdx = 2;
  if (venueIdx === -1) venueIdx = 3;

  // Pre-index existing events for fast lookup
  const eventLookup = new Map<string, CompetitionEvent>();
  for (const evt of existingEvents) {
    eventLookup.set(evt.name.trim().toLowerCase(), evt);
    eventLookup.set(normalizeEventName(evt.name), evt);
  }

  const rows: ParsedScheduleRow[] = [];
  const validRowsToApply: Array<{
    eventId: string;
    start_time: string;
    end_time: string;
    venue_name: string;
  }> = [];

  for (let i = 1; i < lines.length; i++) {
    const tokens = parseCSVLine(lines[i]);
    if (tokens.length === 0 || tokens.every((t) => !t.trim())) continue;

    const rawEventName = (tokens[eventNameIdx] || "").trim();
    let rawStart = (tokens[startIdx] || "").trim();
    let rawEnd = (tokens[endIdx] || "").trim();
    const rawVenue = (tokens[venueIdx] || "").trim();
    const rawDate = dateIdx !== -1 && tokens[dateIdx] ? tokens[dateIdx].trim() : "2026-08-12";

    if (!rawEventName) continue;

    // Fuzzy matching against existing database events
    let matchedEvt: CompetitionEvent | undefined =
      eventLookup.get(rawEventName.toLowerCase()) ||
      eventLookup.get(normalizeEventName(rawEventName));

    if (!matchedEvt) {
      // Substring search
      const normalizedTarget = normalizeEventName(rawEventName);
      matchedEvt = existingEvents.find((e) => {
        const norm = normalizeEventName(e.name);
        return norm.includes(normalizedTarget) || normalizedTarget.includes(norm);
      });
    }

    // Date & Time normalization
    const startMs = parseDateToTimestamp(rawStart, rawDate);
    let endMs = parseDateToTimestamp(rawEnd, rawDate);

    if (startMs && (!endMs || endMs <= startMs)) {
      endMs = startMs + 45 * 60 * 1000;
    }

    const isoStart = startMs ? new Date(startMs).toISOString() : null;
    const isoEnd = endMs ? new Date(endMs).toISOString() : null;

    let isValid = false;
    let statusMessage = "Ready";

    if (!matchedEvt) {
      statusMessage = "Event not found in database";
    } else if (!isoStart) {
      statusMessage = "Invalid start time";
    } else {
      isValid = true;
      statusMessage = "Valid & Ready to Apply";
      validRowsToApply.push({
        eventId: matchedEvt.id,
        start_time: isoStart,
        end_time: isoEnd || new Date(startMs! + 45 * 60 * 1000).toISOString(),
        venue_name: rawVenue || matchedEvt.venue || "Main Stage",
      });
    }

    rows.push({
      csvRowIndex: i + 1,
      rawEventName,
      matchedEventId: matchedEvt?.id || null,
      matchedEventName: matchedEvt?.name || null,
      startTime: isoStart,
      endTime: isoEnd,
      venue: rawVenue || matchedEvt?.venue || "",
      isValid,
      statusMessage,
    });
  }

  const matchedCount = rows.filter((r) => r.isValid).length;
  const unmatchedCount = rows.filter((r) => !r.isValid).length;

  return {
    rows,
    matchedCount,
    unmatchedCount,
    validRowsToApply,
  };
}

/**
 * Basic RFC 4180 compliant CSV line tokenizer (handles quoted commas).
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (insideQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

/**
 * Generates sample CSV template string populated with database events.
 */
export function generateSampleScheduleCSV(events: CompetitionEvent[]): string {
  const sampleEvents = events.slice(0, 10);
  const venues = ["Main Auditorium", "Hall A", "Stage 1", "Stage 2", "Media Studio"];
  const rows: string[] = ["Event Name,Start Time,End Time,Venue"];

  sampleEvents.forEach((evt, idx) => {
    const hour = 9 + Math.floor(idx / 2);
    const minute = idx % 2 === 0 ? "00" : "30";
    const nextHour = hour + 1;
    const venue = venues[idx % venues.length];
    rows.push(`"${evt.name.replace(/"/g, '""')}",2026-08-12 ${String(hour).padStart(2, "0")}:${minute},2026-08-12 ${String(nextHour).padStart(2, "0")}:${minute},"${venue}"`);
  });

  return rows.join("\r\n");
}

/**
 * Filter all candidate clashes that directly involve a specific event.
 */
export function getClashesForEvent(
  eventId: string,
  allCandidateClashes: CandidateClash[]
): CandidateClash[] {
  return allCandidateClashes.filter(
    (c) => c.eventA.id === eventId || c.eventB.id === eventId
  );
}

/**
 * Find all concurrent parallel events that run at the same time as targetEvent across any venue.
 */
export function getParallelEvents(
  targetEvent: CompetitionEvent,
  allEvents: CompetitionEvent[]
): CompetitionEvent[] {
  const targetInterval = getEventTimeInterval(targetEvent);
  if (!targetInterval.hasSchedule || !targetInterval.startMs || !targetInterval.endMs) {
    return [];
  }

  return allEvents.filter((other) => {
    if (other.id === targetEvent.id) return false;
    const otherInterval = getEventTimeInterval(other);
    if (!otherInterval.hasSchedule || !otherInterval.startMs || !otherInterval.endMs) {
      return false;
    }

    return checkIntervalOverlap(
      targetInterval.startMs!,
      targetInterval.endMs!,
      otherInterval.startMs,
      otherInterval.endMs
    ).overlaps;
  });
}

/**
 * Shift an event's schedule by a given number of minutes (+15, +30, +60, etc.)
 */
export function shiftEventTime(
  event: CompetitionEvent,
  shiftMinutes: number
): { start_time: string; end_time: string } | null {
  const interval = getEventTimeInterval(event);
  if (!interval.hasSchedule || !interval.startMs || !interval.endMs) return null;

  const msToAdd = shiftMinutes * 60 * 1000;
  const newStartMs = interval.startMs + msToAdd;
  const newEndMs = interval.endMs + msToAdd;

  return {
    start_time: new Date(newStartMs).toISOString(),
    end_time: new Date(newEndMs).toISOString(),
  };
}

/**
 * Groups scheduled events into distinct parallel time windows for Multi-Stage Grid visualization.
 */
export function groupEventsIntoParallelSlots(events: CompetitionEvent[]): Array<{
  slotLabel: string;
  startMs: number;
  endMs: number;
  events: CompetitionEvent[];
}> {
  const scheduled = events
    .map((e) => ({ event: e, ...getEventTimeInterval(e) }))
    .filter((e) => e.hasSchedule && e.startMs !== null && e.endMs !== null) as Array<{
    event: CompetitionEvent;
    startMs: number;
    endMs: number;
  }>;

  // Sort chronologically by start time
  scheduled.sort((a, b) => a.startMs - b.startMs);

  const slots: Array<{
    slotLabel: string;
    startMs: number;
    endMs: number;
    events: CompetitionEvent[];
  }> = [];

  for (const item of scheduled) {
    // Find an existing slot that has substantial overlap or exact start time
    const matchingSlot = slots.find((s) => {
      return Math.abs(s.startMs - item.startMs) <= 30 * 60 * 1000;
    });

    if (matchingSlot) {
      matchingSlot.events.push(item.event);
      matchingSlot.endMs = Math.max(matchingSlot.endMs, item.endMs);
    } else {
      slots.push({
        slotLabel: formatTimestampToDisplay(item.startMs),
        startMs: item.startMs,
        endMs: item.endMs,
        events: [item.event],
      });
    }
  }

  return slots;
}

