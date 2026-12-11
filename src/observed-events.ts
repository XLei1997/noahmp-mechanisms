import { observedDroughtEvents } from "./event-drought";
import { europeEvent } from "./event-europe";
import { pacificEvent } from "./event-pacific";
import { usEvent } from "./event-us";
import { zhengzhouEvent } from "./rainfall";
import type { ObservedRainEvent } from "./rainfall";

export const stormEvents: readonly ObservedRainEvent[] = [
  zhengzhouEvent, usEvent, europeEvent, pacificEvent,
];
export const droughtEvents = observedDroughtEvents;
export const observedEvents = [...stormEvents, ...droughtEvents];

export function eventFromId(id: string | null) {
  if (id === "demo") return null;
  return observedEvents.find(event => event.id === id) ?? zhengzhouEvent;
}

export function eventIdFromLocation() {
  return new URLSearchParams(window.location.search).get("event");
}
