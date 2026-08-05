<script setup lang="ts">
import type { SkillCandidate } from "~~/shared/types/skill-candidate";

const { candidates, pending, refresh } = useSkillCandidates();

onMounted(() => {
  void refresh();
});

const statusColor = (status: SkillCandidate["status"]) => {
  switch (status) {
    case "draft": return "neutral";
    case "in_review": return "warning";
    case "approved": return "success";
    case "rejected": return "error";
    case "published": return "info";
    default: return "neutral";
  }
};

const selectedCandidate = ref<SkillCandidate | null>(null);
const isOpen = ref(false);

function viewCandidate(candidate: SkillCandidate) {
  selectedCandidate.value = candidate;
  isOpen.value = true;
}
</script>

<template>
  <UDashboardPanel
    id="skills"
    class="min-h-0"
  >
    <template #header>
      <Navbar>
        <template #title>
          <h1 class="text-sm font-semibold text-highlighted">
            Skills
          </h1>
        </template>
      </Navbar>
    </template>

    <template #body>
      <UContainer class="py-6">
        <div class="mb-4 flex items-center justify-between">
          <p class="text-sm text-muted">
            Skill candidates — proposed procedures from successful exploratory processes.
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
          v-if="pending && !candidates.length"
          class="space-y-3"
        >
          <USkeleton
            v-for="i in 3"
            :key="i"
            class="h-20 w-full"
          />
        </div>

        <div
          v-else-if="!candidates.length"
          class="rounded-lg border border-default p-8 text-center"
        >
          <UIcon
            name="i-lucide-graduation-cap"
            class="mx-auto mb-2 size-8 text-muted"
          />
          <p class="text-sm text-muted">
            No Skill candidates yet. Complete an exploratory process to propose one.
          </p>
        </div>

        <div
          v-else
          class="space-y-2"
        >
          <div
            v-for="candidate in candidates"
            :key="candidate.id"
            class="cursor-pointer rounded-lg border border-default p-4 transition hover:border-primary hover:bg-elevated/50"
            @click="viewCandidate(candidate)"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <p class="font-medium text-highlighted">
                  {{ candidate.name }}
                </p>
                <p class="mt-0.5 text-sm text-muted">
                  {{ candidate.description }}
                </p>
              </div>
              <UBadge
                :color="statusColor(candidate.status)"
                variant="subtle"
                size="sm"
              >
                {{ candidate.status.replace("_", " ") }}
              </UBadge>
            </div>
          </div>
        </div>

        <!-- Candidate detail modal -->
        <UModal
          v-model:open="isOpen"
          :title="selectedCandidate?.name"
          :ui="{ content: 'max-w-2xl' }"
        >
          <template #body>
            <div
              v-if="selectedCandidate"
              class="space-y-3"
            >
              <div class="flex items-center gap-2">
                <UBadge
                  :color="statusColor(selectedCandidate.status)"
                  variant="subtle"
                  size="sm"
                >
                  {{ selectedCandidate.status.replace("_", " ") }}
                </UBadge>
                <span
                  v-if="selectedCandidate.version"
                  class="text-xs text-muted"
                >
                  v{{ selectedCandidate.version }}
                </span>
              </div>
              <p class="text-sm text-muted">
                {{ selectedCandidate.description }}
              </p>
              <USeparator />
              <div>
                <p class="mb-2 text-xs font-semibold text-toned">
                  SKILL.md
                </p>
                <pre class="max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs">{{ selectedCandidate.skillMarkdown }}</pre>
              </div>
              <div
                v-if="selectedCandidate.reviewNotes"
                class="rounded-lg border border-default p-3"
              >
                <p class="mb-1 text-xs font-semibold text-toned">
                  Review notes
                </p>
                <p class="text-sm text-muted">
                  {{ selectedCandidate.reviewNotes }}
                </p>
              </div>
            </div>
          </template>
        </UModal>
      </UContainer>
    </template>
  </UDashboardPanel>
</template>
