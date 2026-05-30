# Security Policy

## Supported Versions

Security fixes are provided for the latest published major version.

## Reporting a Vulnerability

Use GitHub private vulnerability reporting if it is enabled for the repository. If it is not enabled, open a minimal public issue asking for a private disclosure channel and do not include exploit details, credentials, production data, or sensitive logs.

Reports should include:

- Affected version or commit.
- Impact summary.
- Reproduction steps using synthetic data only.
- Any known mitigations.

## Operational Notes

The package does not provide authentication, TLS termination, tenant isolation, or request rate limiting. When running the HTTP API outside local development, deploy it behind trusted infrastructure that provides those controls.
