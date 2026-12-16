# Security

## Reporting a concern

Do not post credentials, private information, or an unpatched vulnerability in a public issue. GitHub currently reports private vulnerability reporting as disabled for this repository, and the available API did not let me enable it. The maintainer must enable that option in the repository's **Settings → Code security and analysis** and verify that **Security → Report a vulnerability** is available before treating this repository as ready for confidential vulnerability reports.

For non-sensitive website problems, use a regular GitHub issue. Until private reporting is enabled, ask the maintainer to arrange a private contact before sharing sensitive technical details.

## Scope and safeguards

The tracker is a static website hosted by GitHub Pages. It does not provide user accounts, accept user-submitted records, or operate a private application server. The published page uses a Content Security Policy, loads scripts locally, and only renders data-provided source links when they use HTTPS.

GitHub secret scanning, push protection, Dependabot vulnerability alerts, and Dependabot security updates are enabled. Dependabot checks the pinned GitHub Actions dependency weekly. A workflow checks JavaScript syntax, required data files, JSON parsing, and source URL schemes on pushes and pull requests.

## Maintainer and response

This repository currently has one administrator and does not have a staffed security team or a second reviewer. GitHub alerting is not continuous human monitoring. The maintainer should review security alerts and deployment status at least weekly, investigate reports privately, and publish a fix or mitigation when verified. A second maintainer should be added before describing this as a team-managed security process.

If a deployment is broken or unsafe, the maintainer should restore the last known-good Pages commit, verify the live site and downloads, then investigate and document the cause before redeploying.
