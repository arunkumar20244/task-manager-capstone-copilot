# AI pipeline

This directory groups the lifecycle documentation and executable tooling separately
from application code in the root `src/`.

- [End-to-end setup and execution guide](E2E%20GUIDE.md)
- [Capstone lifecycle design documents](docs/)
- [Phase, PR, changelog, and link templates](templates/)
- [Validation, manifest, and evidence scripts](scripts/)
- [Pipeline tooling tests](tests/)
- [Generated, story-scoped SDLC deliverables](generatedDocs/)
- [Evidence capture and retention guidance](evidence/)

GitHub Copilot discovers custom agents, prompts, skills, repository instructions, and
GitHub Actions under the conventional root `.github/` directory. Those small integration
files stay at the repository root and point to the detailed pipeline assets here.
Invoke the pipeline through the root `npm` scripts so they work from any directory.
