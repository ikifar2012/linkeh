# Custom domains: launch and Domain Connect submission guide

This guide is for the person operating Linkeh. It covers what to configure, what to submit, and how to test. No application, key, DNS change, pull request, or email has been submitted for you. Confirm the current requirements at the linked sources before submitting; this guide was checked on November 23, 2026.

## What is being launched

When a creator adds a domain, Linkeh creates a pending Cloudflare for SaaS custom hostname through Domain SDK and displays the DNS records it has so far: the Linkeh ownership TXT, Cloudflare's ownership record and the routing CNAME. Cloudflare issues the certificate validation records in a later step, so the setup page polls and shows them as they appear, flagged as new. Records are grouped into three steps (ownership, certificate, routing), and each step can be copied or downloaded as its own labeled zone file. Linkeh verifies its TXT challenge before activation and serves the custom hostname only after Cloudflare reports it active. Both apex domains, such as `example.com`, and subdomains, such as `links.example.com`, are supported.

The optional Domain Connect integration automates **only the Linkeh ownership TXT record**, for Cloudflare-hosted DNS where Linkeh's template has been onboarded. It does not automatically add the Cloudflare for SaaS routing or certificate records. Creators must add the remaining records from the list before checking verification. The button falls back to manual instructions if discovery, configuration, or template availability fails. DNS providers can be different from the registrar where the domain was purchased.

## Prepare these items

- Access to the Cloudflare account and `linkeh.ca` zone, including DNS, Workers routes, Cloudflare for SaaS, API tokens, and Worker secrets.
- The production D1 UUID, the `linkeh.ca` zone ID, a chosen CNAME target such as `customers.linkeh.ca`, and a scoped Cloudflare API token.
- A GitHub account able to fork and open a pull request to [Domain-Connect/Templates](https://github.com/Domain-Connect/Templates).
- A public Linkeh logo, preferably an SVG, to supply to Cloudflare. Confirm that you have the right to publish it and that its URL is publicly accessible if used in the template.
- A disposable test domain whose DNS is on Cloudflare and a Linkeh test account. A second domain on another DNS provider is useful for testing manual setup. Do not use an important production website for the first test.
- A secure secret store for an RSA private key and the Cloudflare API token. Never commit either secret or send them to Cloudflare in the onboarding email.

## 1. Configure Cloudflare for SaaS and Worker routing

1. Enable Cloudflare for SaaS for the `linkeh.ca` zone. Review Cloudflare's [initial setup](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/getting-started/) and current pricing and limits, including charges for pending hostnames.
2. Configure a fallback origin and confirm it is **Active**. This app runs on Workers; follow Cloudflare's current [Workers as a fallback origin](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/advanced-settings/worker-as-origin/) instructions, including its originless DNS record and routing guidance. An active fallback status alone does not prove the Worker is receiving requests.
3. Create a stable, proxied CNAME target, for example `customers.linkeh.ca`, pointing to the fallback origin, following the initial setup guide. Record the exact hostname; this becomes `CLOUDFLARE_CNAME_TARGET`. Changing it later affects instructions given to new customers, so plan migrations carefully.
4. Set the zone's Worker routes so incoming SaaS custom-hostname requests reach the `linkeh` Worker. Cloudflare documents a `*/*` route for this purpose; audit existing routes and more-specific exclusions first, because a broad route can affect your existing sites. The same guide explains the extra target-host route that can be needed when a customer's Cloudflare CNAME is proxied. Test both DNS-only and proxied customer records rather than assuming either route works.
5. Create a scoped [API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) for the Linkeh zone with the custom hostname/SSL permissions required by the Cloudflare API. The [custom hostname API](https://developers.cloudflare.com/api/resources/custom_hostnames/) documents permissions for its individual operations; allow the required read and write operations, not all account permissions. Keep the token secret.
6. Configure `CLOUDFLARE_CNAME_TARGET` as a **build variable**: `cloudflare.config.ts` embeds it into a Worker text binding during the build. Set `CLOUDFLARE_ZONE_ID` and `CLOUDFLARE_API_TOKEN` as **Worker runtime secrets**. Retain the existing D1 and Better Auth configuration. Deploy the build using the existing deployment procedure in the main README.
7. Test the manual path below before relying on Domain Connect. The token and routing setup are needed for both paths.

## 2. Prepare the Domain Connect template

The candidate file is [`linkeh.ca.customdomain.json`](./linkeh.ca.customdomain.json). Its identifiers are `providerId=linkeh.ca` and `serviceId=customdomain`; they are also hard-coded in `lib/server/domain-connect.ts`. It defines the `ownership` group and the `linkeh-verify=%token%` TXT value. Preserve these names unless the application code is updated to match.

For `links.example.com`, the intended result is a TXT record at `_linkeh-verification.links.example.com` whose value is `linkeh-verify=<the creator's challenge>`. The template does not add a CNAME. Confirm the editor's rendered output matches this exact name and value; test group selection and variable substitution as well as the apex and subdomain test cases required by the template repository.

Before submission, review the [template repository instructions](https://github.com/Domain-Connect/Templates#submitting-a-pull-request), current quality rules, and the [Cloudflare Domain Connect requirements](https://developers.cloudflare.com/dns/reference/domain-connect/). In particular, the repository calls for appropriate TXT conflict matching for verification tokens; Cloudflare documents that it ignores those matching fields. Validate the candidate and resolve or explain any findings before submission. The candidate has not yet been validated with the official linter or online editor.

1. Fork the templates repository and copy the candidate file into the **root** of your fork as `linkeh.ca.customdomain.json`.
2. Open the [Domain Connect online editor](https://domainconnect.paulonet.eu/), load the exact final template, test the required cases and groups, and use **Copy Markdown** to obtain a link to the results. The repository says a matching editor-results link is required for review; repeat the tests if you modify the template.
3. Install the official linter as directed in the repository (Go 1.22+):

   ```sh
   go install github.com/Domain-Connect/dc-template-linter@latest
   ```

   From the fork's root, run the repository's checks and Cloudflare-specific check using the installed binary:

   ```sh
   dc-template-linter -merge-or-fail linkeh.ca.customdomain.json
   dc-template-linter -tolerate warn linkeh.ca.customdomain.json
   dc-template-linter -cloudflare linkeh.ca.customdomain.json
   ```

   The full `-tolerate warn` check must pass. The fast-track check may report issues that require a documented exception and manual review. Consult the current linter help if its flags change. If you add a public `logoUrl`, also run `dc-template-linter -logos linkeh.ca.customdomain.json`.

4. Open a pull request against the upstream repository. Use its PR template exactly, complete every section, and paste the matching online editor results link. Wait for review and merge. Record the merged GitHub URL; Cloudflare asks for it.

## 3. Generate and publish the signing key

Cloudflare requires signed synchronous requests. The template's `syncPubKeyDomain` is `domainconnect.linkeh.ca`; the current application sends the key label configured by `DOMAIN_CONNECT_KEY_HOST`, for example `_dcpubkeyv1`. The resulting public-key TXT name is `_dcpubkeyv1.domainconnect.linkeh.ca`.

On a trusted machine, in a private directory **outside the repository**, generate a 2048-bit RSA key and print the public DNS chunks:

```sh
umask 077
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out linkeh-domain-connect-private.pem
openssl pkey -in linkeh-domain-connect-private.pem -pubout -outform DER | base64 -w0 | fold -w 200 | awk '{ printf "p=%d,a=RS256,d=%s\n", NR, $0 }'
```

The second command uses GNU `base64` (`-w0`); adjust for your operating system if needed. Create **one TXT record per printed line**, all with name `_dcpubkeyv1.domainconnect.linkeh.ca`, preserving each complete `p=…,a=RS256,d=…` value and its sequence number. Use your DNS dashboard's expected relative name if it automatically appends `linkeh.ca`. Confirm the published records from outside your network:

```sh
dig +short TXT _dcpubkeyv1.domainconnect.linkeh.ca
```

Store the private PEM securely as Worker runtime secret `DOMAIN_CONNECT_PRIVATE_KEY`, including its PEM header and footer. Set build variable `DOMAIN_CONNECT_KEY_HOST` to `_dcpubkeyv1`, then rebuild and deploy. Do not put the public TXT data in the private-key secret or put the private PEM in DNS. To rotate, publish a new key under a new label, deploy the corresponding private key and label, verify the flow, and retain the old public key until in-flight requests have expired. Review the [Domain SDK key guide](https://www.domain-sdk.dev/blog/domain-connect) for the key format and signing details.

## 4. Request Cloudflare onboarding

After the template PR merges and the public key resolves, email `domain-connect@cloudflare.com`. Cloudflare requests the merged template links, public-key DNS names, a logo (preferably SVG), a default proxy status for A/AAAA/CNAME records, and optionally a test account ID. This template has **only TXT records**, so proxy status is not applicable to its current records; say so and ask Cloudflare to confirm. Do not include your API token or private key.

Suggested email (fill in the brackets and attach the logo):

```text
Subject: Domain Connect template onboarding — Linkeh custom domain

Hello Cloudflare Domain Connect team,

Please onboard Linkeh's synchronous Domain Connect template:

Provider ID: linkeh.ca
Service ID: customdomain
Merged template: [full GitHub URL]
Public signing key TXT name: _dcpubkeyv1.domainconnect.linkeh.ca
syncPubKeyDomain: domainconnect.linkeh.ca
Logo: [attached SVG and/or publicly accessible URL]
Default proxy status: Not applicable to the current template; it creates only a TXT record. Please confirm.
Optional Cloudflare account ID for restricted testing: [account ID, or omit]

The template adds a Linkeh ownership verification TXT record for a customer-selected subdomain. We would like to test the signed synchronous flow before public availability.

Thank you,
[name and contact information]
```

If you request account-restricted testing, coordinate with Cloudflare about discovery visibility and ask for public availability after testing. Cloudflare says its discovery endpoint can initially restrict the template to that account. Template updates must increase `version`; Cloudflare documents automatic checks of the authoritative raw JSON and an expected update time of up to eight hours, without a guarantee.

## 5. Verify the complete flow

Record test date, domain, account, and results. Use a test subdomain such as `links.example.com`.

1. In Linkeh, add the subdomain. Confirm a second account cannot claim the same hostname and cannot access or remove the first account's domain.
2. **Manual path:** add the records for each step in order (copy them or import the step's zone file), then add the certificate validation records when they appear (keep the page open). This includes the Linkeh ownership TXT, Cloudflare ownership and certificate validation records, and routing CNAME. Check that a wrong or missing Linkeh TXT value cannot verify. Allow DNS propagation, then select **Check verification**. Confirm Cloudflare reports the hostname and certificate active. Visit the custom domain over HTTPS and verify it shows the correct creator's published page. Check another account's page does not appear. Test Cloudflare DNS-only and proxied routing, and check that the original Linkeh address and app still work.
3. **Domain Connect path:** once Cloudflare has onboarded the template and the secrets and build variables are deployed, start with a fresh test hostname. Choose **Continue with Cloudflare**, sign in at Cloudflare, inspect the requested TXT record, and approve it. Domain Connect adds only the Linkeh ownership TXT. Add the remaining records from the displayed list, then select **Check verification**. Confirm Linkeh checks DNS itself; arriving at the return URL alone must not activate the domain. Verify HTTPS.
4. Cancel the consent flow and test an unsupported DNS provider: Linkeh should leave manual instructions available. Test DNS propagation delays, a wrong record, invalid or absent credentials in an isolated environment, and removal. Confirm removal also removes the Cloudflare custom hostname and does not affect another tenant.
5. Verify monitoring and an operational process for abandoned pending hostnames, certificate failures, token expiry, and cleanup. Cloudflare may charge for pending custom hostnames; the current app does not automatically clean up abandoned entries.

## Troubleshooting and operational notes

- **Automatic setup unavailable:** confirm the test domain's authoritative DNS is Cloudflare; the template is merged, onboarded, and visible to that account; the TXT key is public; the correct label and private key are deployed; and the signed request is accepted. The integration trusts Cloudflare's discovery endpoint only. Consult Cloudflare's [Domain Connect troubleshooting](https://developers.cloudflare.com/dns/reference/domain-connect/#troubleshooting); protect sensitive data before sharing any HAR file.
- **Verification not found:** query the exact `_linkeh-verification.<hostname>` TXT name from public DNS. Some dashboards append the zone automatically. Wait for propagation and check for typos.
- **Hostname or certificate pending:** recheck every record shown by Linkeh and Cloudflare's custom-hostname dashboard. The app uses TXT certificate validation. Review certificate authority restrictions such as CAA records and the provider's messages.
- **Cloudflare shows active but HTTPS fails or shows the wrong app:** inspect fallback origin, `*/*` and more-specific Worker routes, and the customer CNAME proxy setting. Test the request end to end; Cloudflare's active status does not prove the origin route works.
- **DNSSEC when moving an existing domain:** incorrect old DS records can break the domain, including email. Follow Cloudflare's [DNSSEC migration guidance](https://developers.cloudflare.com/dns/dnssec/) and the current registrar's instructions before changing nameservers. After migration, enable and confirm DNSSEC; for domains registered elsewhere, that can require adding Cloudflare's DS record at the registrar.
- **Future billing:** `hasDomainAccess` in `lib/server/domains.ts` is the intended entitlement boundary. It currently allows every profile, so there is no paywall today. Decide grace periods and behavior for existing active domains before enforcing a subscription. Removal should remain available.
