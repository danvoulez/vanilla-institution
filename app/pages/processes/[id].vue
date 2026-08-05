<script setup lang="ts">
import type { Card } from "~~/shared/types/card";
import type { ProcessAct } from "~~/shared/types/process-act";
import type { EmployeeRun } from "~~/shared/types/employee-run";
import type { ProcessRecord } from "~~/shared/types/process";

const route = useRoute();
const processId = computed(() => route.params.id as string);

const { detail, pending, refresh } = useProcessDetail(processId);

onMounted(() => {
  void refresh();
});

const statusColor = (status: ProcessRecord["status"]) => {
  switch (status) {
    case "open": return "info";
    case "waiting": return "warning";
    case "completed": return "success";
    case "cancelled": return "neutral";
    case "failed": return "error";
    default: return "neutral";
  }
};

const cardStatusColor = (status: Card["status"]) => {
  switch (status) {
    case "open": return "info";
    case "waiting": return "warning";
    case "completed": return "success";
    case "cancelled": return "neutral";
    default: return "neutral";
  }
};

const runStatusColor = (status: EmployeeRun["status"]) => {
  switch (status) {
    case "pending": return "neutral";
    case "running": return "info";
    case "completed": return "success";
    case "failed": return "error";
    case "returned": return "warning";
    default: return "neutral";
  }
};

function formatPayload(payload: unknown): string {
  if (!payload) return "";
  try {
    return JSON.stringify(payload, null, 2);
  }
  catch {
    return String(payload);
  }
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleString();
}
</script>

<template>
  <UDashboardPanel
    id="process-detail"
    class="min-h-0"
  >
    <template #header>
      <Navbar>
        <template #title>
          <div class="flex items-center gap-2">
            <UButton
              icon="i-lucide-arrow-left"
              color="neutral"
              variant="ghost"
              size="sm"
              to="/processes"
            />
            <h1 class="truncate text-sm font-semibold text-highlighted">
              Process
            </h1>
          </div>
        </template>
      </Navbar>
    </template>

    <template #body>
      <UContainer class="py-6">
        <div
          v-if="pending && !detail"
          class="space-y-3"
        >
          <USkeleton class="h-8 w-3/4" />
          <USkeleton class="h-4 w-1/2" />
          <USkeleton class="h-40 w-full" />
        </div>

        <div
          v-else-if="!detail"
          class="rounded-lg border border-default p-8 text-center"
        >
          <p class="text-sm text-muted">
            Process not found.
          </p>
        </div>

        <div
          v-else
          class="space-y-6"
        >
          <!-- Process header -->
          <div class="rounded-lg border border-default p-4">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <h2 class="text-lg font-semibold text-highlighted">
                  {{ detail.process.problem }}
                </h2>
                <div class="mt-2 flex flex-wrap items-center gap-2">
                  <UBadge
                    :color="statusColor(detail.process.status)"
                    variant="subtle"
                    size="sm"
                  >
                    {{ detail.process.status }}
                  </UBadge>
                  <UBadge
                    color="neutral"
                    variant="outline"
                    size="sm"
                  >
                    {{ detail.process.mode === "typed" ? "Typed" : "Exploratory" }}
                  </UBadge>
                  <span
                    v-if="detail.process.skillRef"
                    class="text-xs text-muted"
                  >
                    Skill: {{ detail.process.skillRef }}
                  </span>
                </div>
              </div>
              <UButton
                icon="i-lucide-refresh-cw"
                color="neutral"
                variant="ghost"
                size="sm"
                :loading="pending"
                @click="refresh()"
              />
            </div>
            <div class="mt-3 grid grid-cols-2 gap-2 text-xs text-muted sm:grid-cols-4">
              <div>
                <span class="block text-toned">Opened</span>
                {{ formatTime(detail.process.openedAt) }}
              </div>
              <div>
                <span class="block text-toned">Updated</span>
                {{ formatTime(detail.process.updatedAt) }}
              </div>
              <div>
                <span class="block text-toned">Acts</span>
                {{ detail.acts.length }}
              </div>
              <div>
                <span class="block text-toned">Cards</span>
                {{ detail.cards.length }}
              </div>
            </div>
          </div>

          <!-- Cards -->
          <div v-if="detail.cards.length">
            <h3 class="mb-2 text-sm font-semibold text-highlighted">
              Cards
            </h3>
            <div class="space-y-2">
              <div
                v-for="card in detail.cards"
                :key="card.id"
                class="rounded-lg border border-default p-3"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0 flex-1">
                    <p class="font-medium text-highlighted">
                      {{ card.title }}
                    </p>
                    <p class="mt-0.5 text-xs text-muted">
                      Kind: {{ card.kind }}
                    </p>
                    <p
                      v-if="card.nextAction"
                      class="mt-1 text-xs text-toned"
                    >
                      Next: {{ card.nextAction }}
                    </p>
                    <p
                      v-if="card.responsibleRole"
                      class="mt-0.5 text-xs text-muted"
                    >
                      Responsible: {{ card.responsibleRole }}
                    </p>
                  </div>
                  <UBadge
                    :color="cardStatusColor(card.status)"
                    variant="subtle"
                    size="sm"
                  >
                    {{ card.status }}
                  </UBadge>
                </div>
              </div>
            </div>
          </div>

          <!-- Employee runs -->
          <div v-if="detail.employeeRuns.length">
            <h3 class="mb-2 text-sm font-semibold text-highlighted">
              Employee Runs
            </h3>
            <div class="space-y-2">
              <div
                v-for="run in detail.employeeRuns"
                :key="run.id"
                class="rounded-lg border border-default p-3"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0 flex-1">
                    <p class="font-medium text-highlighted">
                      {{ run.role }}
                    </p>
                    <p class="mt-0.5 text-xs text-muted">
                      {{ run.task }}
                    </p>
                  </div>
                  <UBadge
                    :color="runStatusColor(run.status)"
                    variant="subtle"
                    size="sm"
                  >
                    {{ run.status }}
                  </UBadge>
                </div>
              </div>
            </div>
          </div>

          <!-- Act timeline -->
          <div>
            <h3 class="mb-2 text-sm font-semibold text-highlighted">
              Act Timeline ({{ detail.acts.length }})
            </h3>
            <div
              v-if="!detail.acts.length"
              class="rounded-lg border border-default p-4 text-center text-sm text-muted"
            >
              No acts admitted yet.
            </div>
            <div
              v-else
              class="space-y-2"
            >
              <div
                v-for="act in detail.acts"
                :key="act.id"
                class="rounded-lg border border-default p-3"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2">
                      <UBadge
                        color="neutral"
                        variant="outline"
                        size="sm"
                      >
                        {{ act.type }}
                      </UBadge>
                      <span class="text-xs text-muted">
                        {{ act.actorType }}:{{ act.actorRole ?? act.actorId }}
                      </span>
                    </div>
                    <pre
                      v-if="act.payload"
                      class="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs"
                    >{{ formatPayload(act.payload) }}</pre>
                    <p
                      v-if="act.hash"
                      class="mt-1 font-mono text-[10px] text-toned"
                    >
                      hash: {{ act.hash?.slice(0, 16) }}…
                    </p>
                  </div>
                  <span class="shrink-0 text-xs text-muted">
                    {{ formatTime(act.admittedAt) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </UContainer>
    </template>
  </UDashboardPanel>
</template>
