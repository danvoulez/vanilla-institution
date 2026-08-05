import type { ParsedProcessSkill, ProcessState } from "~~/shared/schemas/process-skill";
import { parseProcessSkillSafe } from "./process-skill-parser";

export interface ValidationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  skill?: ParsedProcessSkill;
}

export function validateProcessSkill(raw: string): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Parse first
  const parsed = parseProcessSkillSafe(raw);
  if (!parsed.success) {
    return { valid: false, errors: [parsed.error], warnings };
  }

  const skill = parsed.skill;
  const inst = skill.frontmatter.institution;

  // Rule 1: description present (already enforced by Zod)
  // Rule 2: schema recognized (already enforced by Zod literal)
  // Rule 3: ID equals directory name — checked at publish time (caller passes expectedId)

  // Rule 4: version valid (already enforced by Zod regex)

  // Rule 5: exactly one initial state
  const stateMap = new Map(inst.states.map(s => [s.id, s]));
  const initialState = stateMap.get(inst.initial_state);
  if (!initialState) {
    errors.push(`initial_state "${inst.initial_state}" does not match any state id`);
  }

  // Rule 6: at least one terminal state
  const terminalStates = inst.states.filter(s => s.terminal);
  if (terminalStates.length === 0) {
    errors.push("No terminal state declared — at least one state must have terminal: true");
  }

  // Rule 7: state IDs unique
  const stateIds = inst.states.map(s => s.id);
  const dupStateIds = stateIds.filter((id, i) => stateIds.indexOf(id) !== i);
  if (dupStateIds.length > 0) {
    errors.push(`Duplicate state IDs: ${dupStateIds.join(", ")}`);
  }

  // Rule 8: role IDs unique
  const roleIds = inst.roles.map(r => r.id);
  const dupRoleIds = roleIds.filter((id, i) => roleIds.indexOf(id) !== i);
  if (dupRoleIds.length > 0) {
    errors.push(`Duplicate role IDs: ${dupRoleIds.join(", ")}`);
  }

  // Rule 9: capability IDs unique
  const capIds = inst.capabilities.map(c => c.id);
  const dupCapIds = capIds.filter((id, i) => capIds.indexOf(id) !== i);
  if (dupCapIds.length > 0) {
    errors.push(`Duplicate capability IDs: ${dupCapIds.join(", ")}`);
  }

  // Rule 10: all transitions point to existing states
  for (const state of inst.states) {
    if (state.transitions) {
      for (const [event, target] of Object.entries(state.transitions)) {
        if (!stateMap.has(target)) {
          errors.push(`State "${state.id}" transition "${event}" points to unknown state "${target}"`);
        }
      }
    }
  }

  // Rule 11: all owners point to existing roles (terminal states may omit owner)
  const roleSet = new Set(roleIds);
  for (const state of inst.states) {
    if (state.owner && !roleSet.has(state.owner)) {
      errors.push(`State "${state.id}" owner "${state.owner}" is not a declared role`);
    }
  }

  // Rule 12: all state capabilities are declared
  const capSet = new Set(capIds);
  for (const state of inst.states) {
    if (state.capabilities) {
      for (const capId of state.capabilities) {
        if (!capSet.has(capId)) {
          errors.push(`State "${state.id}" references undeclared capability "${capId}"`);
        }
      }
    }
  }

  // Rule 13: every non-terminal state has at least one exit.
  // `accepts` alone is not an exit — the reducer only moves state on a declared
  // transition, so a state with accepted events and no transitions is a dead end
  // that records events forever without ever advancing.
  for (const state of inst.states) {
    if (state.terminal) continue;

    const transitions = state.transitions ?? {};
    const transitionEvents = Object.keys(transitions);
    if (transitionEvents.length === 0) {
      errors.push(`Non-terminal state "${state.id}" has no transitions — it is a dead end`);
      continue;
    }

    // An accepted event with no transition is recorded but changes nothing. That
    // is occasionally deliberate, so warn rather than fail.
    for (const accepted of state.accepts ?? []) {
      if (!(accepted in transitions)) {
        warnings.push(`State "${state.id}" accepts "${accepted}" but declares no transition for it — the event is recorded and the state does not change`);
      }
    }

    // A transition that is not accepted can never fire: the reducer checks
    // `accepts` before it looks up the transition.
    for (const declared of transitionEvents) {
      if (!(state.accepts ?? []).includes(declared)) {
        errors.push(`State "${state.id}" declares a transition for "${declared}" but does not accept it — the transition is unreachable`);
      }
    }
  }

  // Rule 14: every terminal state appears in completion.terminal_states
  const completionTerminals = new Set(inst.completion.terminal_states);
  for (const state of terminalStates) {
    if (!completionTerminals.has(state.id)) {
      errors.push(`Terminal state "${state.id}" is not listed in completion.terminal_states`);
    }
  }

  // Rule 15: subprocesses reference published skills — checked at publish time (runtime)
  // For now, just warn
  for (const sp of inst.subprocesses) {
    warnings.push(`Subprocess "${sp.id}" references skill "${sp.skill}" — verify it is published`);
  }

  // Rule 16: output compatible with completion — structural check
  if (inst.completion.required_events) {
    for (const terminalState of inst.completion.terminal_states) {
      const required = inst.completion.required_events[terminalState];
      if (required) {
        // Check that required events appear in some state's accepts
        const allAccepts = new Set(inst.states.flatMap(s => s.accepts ?? []));
        for (const reqEvent of required) {
          if (!allAccepts.has(reqEvent)) {
            warnings.push(`Completion required event "${reqEvent}" for terminal "${terminalState}" is not accepted by any state`);
          }
        }
      }
    }
  }

  // Rule 17: body has a section for each non-terminal state
  for (const state of inst.states) {
    if (!state.terminal) {
      const sectionRe = new RegExp(`^###\\s+${escapeRegex(state.id)}\\s*$`, "m");
      if (!sectionRe.test(skill.body)) {
        warnings.push(`Body is missing a "### ${state.id}" section for non-terminal state`);
      }
    }
  }

  // Rule 18: unknown fields rejected — Zod with .strict() would do this
  // Currently using .passthrough() on jsonSchema, and default Zod strips unknown keys
  // This is acceptable for v1 — extensions field is the escape hatch

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    skill,
  };
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Helper: check if an event is accepted in the current state
export function isEventAccepted(currentState: ProcessState | undefined, eventName: string): boolean {
  if (!currentState) return false;
  if (currentState.terminal) return false;
  const accepts = currentState.accepts ?? [];
  return accepts.includes(eventName);
}

// Helper: get target state from a transition
export function getTransitionTarget(currentState: ProcessState | undefined, eventName: string): string | null {
  if (!currentState || !currentState.transitions) return null;
  return currentState.transitions[eventName] ?? null;
}
