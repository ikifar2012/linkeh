export function organizationStructuredData(email?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://linkeh.ca/#organization",
    name: "Linkeh",
    url: "https://linkeh.ca/",
    description:
      "Linkeh is a creator-first profile platform for sharing links, writing, images, and custom domains from one public page.",
    ...(email
      ? {
          email,
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "privacy and account support",
            email,
            url: "https://linkeh.ca/contact",
          },
        }
      : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: "Toronto",
      addressRegion: "Ontario",
      addressCountry: "CA",
    },
  };
}

export function personStructuredData({
  name,
  description,
  url,
  image,
  sameAs,
}: {
  name: string;
  description: string;
  url: string;
  image?: string;
  sameAs: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${url.replace(/\/$/, "")}#person`,
    name,
    description,
    url,
    ...(image ? { image } : {}),
    ...(sameAs.length ? { sameAs: [...new Set(sameAs)] } : {}),
  };
}

export function publicProfileAbout(displayName: string) {
  return [
    `This is ${displayName}'s public profile, hosted on Linkeh. It brings together links and information that the profile owner chose to publish. Link titles describe their destinations, and social profiles connect visitors with the owner's public work.`,
    "The profile owner manages this page in a Linkeh account and publishes changes when they are ready. A custom domain, when configured, points to this same public profile. The page can include links, writing, and images; anything shown here is public and may be copied or shared by visitors.",
  ];
}
