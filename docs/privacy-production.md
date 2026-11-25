# Privacy launch notes

The public notice names Matheson Steplock and privacy@mathesonsteplock.ca by default; `PRIVACY_OPERATOR_NAME` and `PRIVACY_CONTACT_EMAIL` may override them as build variables. Confirm the inbox is monitored. Review the notice in `app/privacy/page.tsx` for the actual operating entity, service regions, providers, uses, legal obligations, and contact process before production. Obtain legal advice appropriate to the jurisdictions served; implementation alone does not establish compliance.

Operational details to decide and document before launch:

- Designate the person or role responsible for privacy and a process for answering access, correction, deletion, and complaint requests. The self-service export is not a complete response to every possible access request: image bytes and provider-held information are not packaged, and profile analytics are aggregated.
- Confirm retention and deletion for Cloudflare logs, CDN/browser caches, database and R2 backups, Nightmail delivery records, and any other provider. Ensure the notice matches the actual contracts and deployment. Primary account deletion cannot retract copies already cached or saved by visitors.
- Confirm incident response, breach assessment, notification, and record-keeping responsibilities with the operator. Identify the applicable jurisdictions and whether additional consent or visitor choices are required for analytics.
- Profile analytics are pruned opportunistically when later events arrive, not on a scheduled job; inactive profiles can retain old records until cleared or deleted. Short-link daily aggregates have no automatic expiry. Decide and implement an enforced retention schedule if required.
- Creators must disconnect custom domains before deletion; this allows the existing Cloudflare domain-removal flow to release external resources. Deletion scans R2 objects with owner metadata and is retryable, but the scan grows with the entire media bucket. Consider a durable ownership index and background deletion jobs before substantial scale.
- Apply all D1 migrations to the intended environment before deploying the corresponding app changes. No production migration is performed automatically by the privacy feature.
