export const POLICY_SLUGS = ["delivery", "returns", "warranty", "privacy", "terms", "authenticity", "about"] as const;
export type PolicySlug = (typeof POLICY_SLUGS)[number];

export const POLICY_FOOTER_ORDER: readonly PolicySlug[] = [
  "delivery",
  "returns",
  "warranty",
  "authenticity",
  "privacy",
  "terms",
  "about",
];

export const POLICY_LABEL: Record<PolicySlug, string> = {
  delivery: "Delivery & Pickup",
  returns: "Returns & Refunds",
  warranty: "Warranty",
  authenticity: "Authenticity",
  privacy: "Privacy Policy",
  terms: "Terms & Conditions",
  about: "About Us",
};
