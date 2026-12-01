import { privacyDetails } from "@/lib/server/privacy";
import { organizationStructuredData } from "@/lib/server/seo/structured-data";

const organizationUrl = "https://linkeh.ca/";

export function SiteStructuredData() {
  const privacy = privacyDetails();
  const organization = organizationStructuredData(privacy?.email);

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(organization).replace(/</g, "\\u003c"),
      }}
    />
  );
}
