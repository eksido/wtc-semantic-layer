Got it — we should replace RPM package architecture with npm package architecture.

That actually fits WTC much better if we are building a Node.js / TypeScript-first open-source platform.

So the model becomes:

100 npm packages + 30 Docker images

Not:

100 RPM packages + 30 Docker images

What changes

The package names can mostly stay the same, but they become scoped npm packages:

@wetakecontrol/core
@wetakecontrol/cli
@wetakecontrol/config
@wetakecontrol/common
@wetakecontrol/api-server
@wetakecontrol/web-console
@wetakecontrol/policy-engine
@wetakecontrol/risk-engine
@wetakecontrol/dependency-graph
@wetakecontrol/eu-ai-act-pack

Instead of:

rpmbuild -ba packaging/rpm/wtc-core.spec

we use:

pnpm build
pnpm test
pnpm pack
npm publish --access public

Or, for private/internal early releases:

pnpm publish --registry https://npm.pkg.github.com

Recommended monorepo structure

I would now use this:

wetakecontrol/
  package.json
  pnpm-workspace.yaml
  turbo.json
  apps/
    web-console/
    admin-api/
    all-in-one/
  packages/
    core/
    cli/
    common/
    config/
    object-registry/
    dependency-graph/
    policy-engine/
    risk-engine/
    control-engine/
    evidence-room/
    reporting-core/
    eu-control-ontology/
    eu-ai-act-pack/
    gdpr-pack/
    connectors/
      microsoft-365/
      google-workspace/
      slack/
      salesforce/
      snowflake/
  services/
    api-gateway/
    auth-service/
    object-registry/
    risk-engine/
    policy-engine/
    connector-runner/
    document-parser/
    model-gateway/
  docker/
    wtc-web/
    wtc-admin-api/
    wtc-object-registry/
    wtc-risk-engine/

Better package naming

For npm, I would use scoped package names:

Old RPM idea	Correct npm package
wtc-core	@wetakecontrol/core
wtc-cli	@wetakecontrol/cli
wtc-common	@wetakecontrol/common
wtc-api-server	@wetakecontrol/api-server
wtc-web-console	@wetakecontrol/web-console
wtc-policy-engine	@wetakecontrol/policy-engine
wtc-risk-engine	@wetakecontrol/risk-engine
wtc-eu-control-ontology	@wetakecontrol/eu-control-ontology
wtc-gdpr-pack	@wetakecontrol/gdpr-pack
wtc-salesforce-connector	@wetakecontrol/connector-salesforce

For connectors, I would reverse the naming:

@wetakecontrol/connector-salesforce
@wetakecontrol/connector-microsoft-365
@wetakecontrol/connector-google-workspace
@wetakecontrol/connector-snowflake

That is more natural in npm.

What stays the same

The 30 Docker images still make sense.

Docker images are runtime deployables:

wetakecontrol/wtc-web
wetakecontrol/wtc-admin-api
wetakecontrol/wtc-object-registry
wetakecontrol/wtc-policy-engine
wetakecontrol/wtc-risk-engine
wetakecontrol/wtc-connector-runner
wetakecontrol/wtc-document-parser
wetakecontrol/wtc-model-gateway

The npm packages are reusable code modules.

So the corrected principle is:

Many npm packages, fewer Docker runtime images.

Updated build logic

For each package:

pnpm install
pnpm lint
pnpm test
pnpm build
pnpm pack

For each Docker image:

docker build -t wetakecontrol/wtc-admin-api:0.1.0 .
docker push wetakecontrol/wtc-admin-api:0.1.0

For scheduled Codex/GitHub Actions work:

on:
  workflow_dispatch:
  schedule:
    - cron: "17 2 * * 1"

The scheduled job should:

1. Generate or update package scaffolds
2. Run lint/test/build for all npm packages
3. Publish changed packages
4. Build selected Docker images
5. Push images
6. Open a PR with generated changes

Corrected v0.1 target

First npm packages:

@wetakecontrol/core
@wetakecontrol/common
@wetakecontrol/config
@wetakecontrol/cli
@wetakecontrol/object-registry
@wetakecontrol/dependency-graph
@wetakecontrol/policy-engine
@wetakecontrol/risk-engine
@wetakecontrol/control-engine
@wetakecontrol/eu-control-ontology
@wetakecontrol/gdpr-pack
@wetakecontrol/eu-ai-act-pack

First Docker images:

wetakecontrol/wtc-web
wetakecontrol/wtc-admin-api
wetakecontrol/wtc-object-registry
wetakecontrol/wtc-policy-engine
wetakecontrol/wtc-risk-engine
wetakecontrol/wtc-all-in-one

So yes — from here on, we should treat the architecture as:

WTC = open-source npm package ecosystem + deployable Docker images + hosted EU-managed platform.
