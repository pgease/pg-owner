import { httpRequest } from "./http";

export interface OwnerContentPage {
  title: string;
  body: string;
  updatedAt?: string;
}

const API_ENABLED = import.meta.env.VITE_OWNER_CONTENT_API_ENABLED === "true";
const OWNER_BASE = "/property-owners/content";

const FALLBACK_CONTENT: Record<"contact-us", OwnerContentPage> = {
  "contact-us": {
    title: "Contact Us",
    updatedAt: "Draft",
    body:
      "Contact channels will be managed through API content.\n\n" +
      "Current support:\n" +
      "- Email: support@pgease.in\n" +
      "- Response window: Mon-Sat, business hours\n" +
      "- In-app support center: coming soon",
  },
};

async function fetchContent(slug: "contact-us") {
  if (!API_ENABLED) {
    return FALLBACK_CONTENT[slug];
  }
  const data = await httpRequest<OwnerContentPage>(`${OWNER_BASE}/${slug}`, {
    method: "GET",
    auth: true,
  });
  return data;
}

export function getContactUs() {
  return fetchContent("contact-us");
}
