// Configurable institution identity.
// A concrete deployment sets its own name, slug, tagline, and avatar here.
// The vanilla baseline ships with a neutral placeholder.
export const agent = {
  name: "Institution",
  slug: "institution",
  tagline: "Executable institution baseline",
  description:
    "An executable institution powered by Eve. Opens processes, delegates work, records acts, and learns procedures.",
  avatar: {
    icon: "i-lucide-building-2",
  },
} as const;
