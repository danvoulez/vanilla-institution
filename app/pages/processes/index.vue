<script setup lang="ts">
import type { ProcessSummary } from "~~/shared/types/process";

const { processes, pending, refresh } = useProcesses();

onMounted(() => {
  void refresh();
});

const statusColor = (status: ProcessSummary["status"]) => {
  switch (status) {
    case "open": return "info";
    case "waiting": return "warning";
    case "completed": return "success";
    case "cancelled": return "neutral";
    case "failed": return "error";
    default: return "neutral";
  }
};

const modeLabel = (mode: ProcessSummary["mode"]) =>
  mode === "typed" ? "Typed" : "Exploratory";
</script>

<template>
  <UDashboardPanel
    id="processes"
    class="min-h-0"
  >
    <template #header>
      <Navbar>
        <template #title>
          <h1 class="text-sm font-semibold text-highlighted">
            Processes
          </h1>
        </template>
      </Navbar>
    </template>

    <template #body>
      <UContainer class="py-6">
        <div class="mb-4 flex items-center justify-between">
          <p class="text-sm text-muted">
            Institutional processes — append-only act history, cards, and employee runs.
          </p>
          <UButton
            icon="i-lucide-refresh-cw"
            color="neutral"
            variant="ghost"
            size="sm"
            :loading="pending"
            @click="refresh()"
          >
            Refresh
          </UButton>
        </div>

        <div
          v-if="pending && !processes.length"
          class="space-y-3"
        >
          <USkeleton
            v-for="i in 3"
            :key="i"
            class="h-20 w-full"
          />
        </div>

        <div
          v-else-if="!processes.length"
          class="rounded-lg border border-default p-8 text-center"
        >
          <UIcon
            name="i-lucide-layers"
            class="mx-auto mb-2 size-8 text-muted"
          />
          <p class="text-sm text-muted">
            No processes yet. Start a chat to open one.
          </p>
        </div>

        <div
          v-else
          class="space-y-2"
        >
          <NuxtLink
            v-for="process in processes"
            :key="process.id"
            :to="`/processes/${process.id}`"
            class="block rounded-lg border border-default p-4 transition hover:border-primary hover:bg-elevated/50"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <p class="truncate font-medium text-highlighted">
                  {{ process.problem }}
                </p>
                <div class="mt-1 flex items-center gap-2">
                  <UBadge
                    :color="statusColor(process.status)"
                    size="sm"
                    variant="subtle"
                  >
                    {{ process.status }}
                  </UBadge>
                  <UBadge
                    color="neutral"
                    size="sm"
                    variant="outline"
                  >
                    {{ modeLabel(process.mode) }}
                  </UBadge>
                  <span
                    v-if="process.skillRef"
                    class="text-xs text-muted"
                  >
                    Skill: {{ process.skillRef }}
                  </span>
                </div>
              </div>
              <div class="shrink-0 text-right text-xs text-muted">
                <p>{{ new Date(process.updatedAt).toLocaleDateString() }}</p>
                <p>{{ new Date(process.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}</p>
              </div>
            </div>
          </NuxtLink>
        </div>
      </UContainer>
    </template>
  </UDashboardPanel>
</template>
