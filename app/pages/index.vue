<script setup lang="ts">
import { startChat } from "~/composables/chat/navigation";

const input = ref("");

const greeting = computed(() => {
  const hour = new Date().getHours();
  let timeGreeting = "Good evening";
  if (hour < 12) timeGreeting = "Good morning";
  else if (hour < 18) timeGreeting = "Good afternoon";

  return timeGreeting;
});

function createChat(prompt: string) {
  const text = prompt.trim();
  if (!text) return;
  input.value = "";
  void startChat(text);
}

function onSubmit() {
  createChat(input.value);
}

const quickChats = [
  {
    label: "What is this institution?",
    icon: "i-lucide-building-2",
    action: () => createChat("What is this institution?"),
  },
  {
    label: "Open a process",
    icon: "i-lucide-layers",
    action: () => createChat("I have a problem I need to investigate."),
  },
  {
    label: "What processes are running?",
    icon: "i-lucide-activity",
    action: () => createChat("What processes are currently running?"),
  },
  {
    label: "What Skills exist?",
    icon: "i-lucide-graduation-cap",
    action: () => createChat("What Skills are published?"),
  },
];
</script>

<template>
  <UDashboardPanel
    id="home"
    class="min-h-0"
    :ui="{ body: 'p-0 sm:p-0' }"
  >
    <template #header>
      <Navbar />
    </template>

    <template #body>
      <div class="hero-glow flex flex-1">
        <UContainer class="flex flex-1 flex-col justify-center gap-4 py-8 sm:gap-6">
          <div class="space-y-1">
            <h1 class="text-3xl font-bold text-highlighted sm:text-4xl">
              {{ greeting }}
            </h1>
            <p class="text-sm text-muted sm:text-base">
              Institution — executable institution baseline
            </p>
          </div>

          <UChatPrompt
            v-model="input"
            class="[view-transition-name:chat-prompt]"
            variant="subtle"
            :ui="{ base: 'px-1.5' }"
            @submit="onSubmit"
          >
            <template #footer>
              <UChatPromptSubmit
                class="ms-auto shrink-0"
                color="neutral"
                size="sm"
              />
            </template>
          </UChatPrompt>

          <div class="flex flex-wrap gap-2">
            <UButton
              v-for="quickChat in quickChats"
              :key="quickChat.label"
              :icon="quickChat.icon"
              :label="quickChat.label"
              size="sm"
              color="neutral"
              variant="outline"
              class="rounded-full"
              @click="quickChat.action()"
            />
          </div>
        </UContainer>
      </div>
    </template>
  </UDashboardPanel>
</template>
