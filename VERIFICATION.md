# Verification status

Dependency installation was attempted but PyPI and npm registry DNS resolution failed in the review environment. Full runtime checks remain blocked. Original dependencies and tests are preserved.

## Windows
Run setup.cmd then verify.cmd. The verification script now runs Django test discovery from the backend directory, matching setup.cmd.

## GitHub Actions
Push this project (including .github/workflows/verify.yml) to GitHub. Open Actions > QueueWise verification. Backend and frontend jobs install dependencies and run all original checks independently. A green workflow is required before claiming a pass. Browser testing is separate.
