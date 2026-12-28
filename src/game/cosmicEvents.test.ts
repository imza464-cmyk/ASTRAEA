import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COSMIC_EVENTS,
  createInitialCosmicEventState,
  tickCosmicEvents,
} from './cosmicEvents.ts';

test('cosmic event triggers after initial countdown, expires cleanly, and resets cooldown', () => {
  let state = createInitialCosmicEventState();
  assert.equal(state.activeEvent, null);

  // Fast-forward countdown
  for (let i = 0; i < 145; i++) {
    const step = tickCosmicEvents(state, 0.2, 'helios', 0.1);
    state = step.state;
    if (step.startedEvent) {
      assert.equal(step.startedEvent, 'solar_surge');
      assert.equal(state.eventsExperienced, 1);
      break;
    }
  }
  assert.equal(state.activeEvent, 'solar_surge');

  // Expire event
  const dur = COSMIC_EVENTS.solar_surge.durationSec;
  let ended: string | null = null;
  for (let i = 0; i < Math.ceil(dur / 0.2) + 2; i++) {
    const step = tickCosmicEvents(state, 0.2, 'helios', 0.5);
    state = step.state;
    if (step.endedEvent) {
      ended = step.endedEvent;
      break;
    }
  }
  assert.equal(ended, 'solar_surge');
  assert.equal(state.activeEvent, null);
  assert.equal(state.nextEventInSec, 42);
});

test('realm pool weights event selection cleanly', () => {
  const ready = { ...createInitialCosmicEventState(), nextEventInSec: 0.05 };
  assert.equal(tickCosmicEvents(ready, 0.1, 'crystal', 0.05).startedEvent, 'ion_storm');
  assert.equal(tickCosmicEvents(ready, 0.1, 'forge', 0.05).startedEvent, 'meteor_shower');
  assert.equal(tickCosmicEvents(ready, 0.1, 'helios', 0.9).startedEvent, 'ion_storm');
});
