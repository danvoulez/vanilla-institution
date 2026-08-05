import type { SkillCandidate } from "~~/shared/types/skill-candidate";

export function useSkillCandidates() {
  const candidates = ref<SkillCandidate[]>([]);
  const pending = ref(true);
  const error = ref<Error | null>(null);

  async function refresh() {
    pending.value = true;
    error.value = null;
    try {
      const data = await $fetch<{ candidates: SkillCandidate[] }>("/api/skill-candidates");
      candidates.value = data.candidates;
    }
    catch (e) {
      error.value = e as Error;
    }
    finally {
      pending.value = false;
    }
  }

  return { candidates, pending, error, refresh };
}
