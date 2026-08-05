import type { ProcessSummary, ProcessRecord } from "~~/shared/types/process";
import type { Card as CardType } from "~~/shared/types/card";
import type { ProcessAct as ActType } from "~~/shared/types/process-act";
import type { EmployeeRun as RunType } from "~~/shared/types/employee-run";
import type { ProcessAct, Card, EmployeeRun } from "~~/shared/types/process";

export function useProcesses() {
  const processes = ref<ProcessSummary[]>([]);
  const pending = ref(true);
  const error = ref<Error | null>(null);

  async function refresh() {
    pending.value = true;
    error.value = null;
    try {
      const data = await $fetch<{ processes: ProcessSummary[] }>("/api/processes");
      processes.value = data.processes;
    }
    catch (e) {
      error.value = e as Error;
    }
    finally {
      pending.value = false;
    }
  }

  return { processes, pending, error, refresh };
}

export interface ProcessDetail {
  process: ProcessRecord;
  acts: ActType[];
  cards: CardType[];
  employeeRuns: RunType[];
}

export function useProcessDetail(id: MaybeRef<string>) {
  const detail = ref<ProcessDetail | null>(null);
  const pending = ref(true);
  const error = ref<Error | null>(null);

  async function refresh() {
    pending.value = true;
    error.value = null;
    try {
      const processId = unref(id);
      const data = await $fetch<ProcessDetail>(`/api/processes/${processId}`);
      detail.value = data;
    }
    catch (e) {
      error.value = e as Error;
    }
    finally {
      pending.value = false;
    }
  }

  return { detail, pending, error, refresh };
}
