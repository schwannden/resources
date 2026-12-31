# Security policy

The supported version is the current `main` branch and its production deployment at [resources.schwannden.com](https://resources.schwannden.com/).

## Report privately

Use [GitHub’s private vulnerability report form](https://github.com/schwannden/resources/security/advisories/new). Include the affected page or file, expected and actual behavior, impact, browser or build version, and the smallest safe reproduction. Omit secrets, private content and personal data. Keep vulnerability details out of public issues and pull requests until a fix or disclosure plan is agreed.

Use [regular issues](https://github.com/schwannden/resources/issues) for translation, layout and content corrections that have no security impact.

## Trust boundaries

- Production serves static assets. Content, HTML imports, app code and dependencies are reviewed build inputs. Review unfamiliar source and install scripts before running them locally.
- Embedded HTML uses a sandbox that permits scripts with an opaque origin. Check outgoing network requests and messages explicitly. The sandbox cannot establish that arbitrary HTML is safe to publish.
- Branches, commits and build logs are public. Draft status only controls site output. Never put credentials or private content in the repository.
- Pull requests validate without deployment secrets. Only the [release and recovery workflow](docs/publishing.md) can publish a build.
