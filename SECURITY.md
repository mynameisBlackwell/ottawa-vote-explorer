# Security

## Reporting a concern

Please use the repository's **Security** tab and choose **Report a vulnerability** for a suspected security issue. Private vulnerability reporting is enabled. Do not post credentials, private information, or an unpatched vulnerability in a public issue.

For non-sensitive website problems, use a regular GitHub issue.

## Scope and safeguards

The tracker is a static website hosted by GitHub Pages. It does not provide user accounts, accept user-submitted records, or operate a private application server. The published page uses a Content Security Policy, loads scripts locally, and only renders data-provided source links when they use HTTPS.

GitHub secret scanning, push protection, private vulnerability reporting, Dependabot vulnerability alerts, and Dependabot security updates are enabled. Dependabot checks the pinned GitHub Actions dependency weekly. A workflow checks JavaScript syntax, required data files, JSON parsing, and source URL schemes on pushes and pull requests. A separate workflow is scheduled to check the public page and essential downloads hourly. Its recent run history shows checks completing every few hours, not every hour; the schedule does not guarantee that each hourly run occurs. Failure notifications depend on the maintainer's GitHub notification settings.

GitHub Pages serves this site over HTTPS with HSTS. This repository cannot configure arbitrary HTTP response headers for Pages. The in-page CSP cannot set `frame-ancestors`; if protection against other sites embedding this page becomes necessary, move to a host that supports response-header configuration.

## Maintainer and response

This repository currently has one administrator and does not have a staffed security team or a second reviewer. GitHub alerting is not continuous human monitoring. The maintainer should review security alerts and deployment status at least weekly, investigate reports privately, and publish a fix or mitigation when verified. A second maintainer should be added before describing this as a team-managed security process.

If a deployment is broken or unsafe, the maintainer should restore the last known-good Pages commit, verify the live site and downloads, then investigate and document the cause before redeploying.
