# Faizan Bardai — CV and portfolio

A Next.js site with my experience, skills, résumé, and two active projects.

- [ContractHero](https://github.com/faizanbardai/ContractHero) extracts PDF text in the browser, with selective OCR for scanned pages. [Live demo](https://contracthero.vercel.app/)
- [Track Time](https://github.com/faizanbardai/track-time) is an offline-capable app for countdowns, elapsed time, and progress through date ranges. [Live demo](https://track-event.vercel.app/)

## Develop locally

Use Node.js 24 or newer. Run `npm ci` and `npm run dev`, then open [localhost:3000](http://localhost:3000). Run `npm run lint` and `npm run build` to check changes.

Edit `src/app/cv-content.ts` to update the résumé content and project links. The downloadable résumé is in `public/faizan-bardai-resume.pdf` and the project screenshots are in `public/projects/`. The portrait and cover are in `public/profile/`.

The project cards fetch public GitHub data on the server and revalidate it hourly on request. They show the latest default-branch CI status, the latest published release when available, repo stats, and recent merged pull requests. The descriptions, screenshots, and project links stay available if GitHub data is unavailable.

## Export LinkedIn content locally

### Get a member access token

1. Create a [LinkedIn developer app](https://www.linkedin.com/developers/apps) and associate it with the **Member Data Portability (Member) Default Company** page linked in the [official setup guide](https://learn.microsoft.com/en-us/linkedin/dma/member-data-portability/member-data-portability-member).
2. On the app's **Products** tab, request **Member Data Portability API (Member)** and accept the terms. LinkedIn limits it to eligible EEA and Swiss accounts.
3. In **Docs and tools → OAuth Token Tools**, create a token for the app. Select `r_dma_portability_self_serve` and authorize your account. Copy the access token.

### Review and export

1. Set `LINKEDIN_ACCESS_TOKEN` in the Git-ignored `.env.local` at the repo root. Keep the token local and replace it there when it expires or is revoked.
2. Run `npm run linkedin:preview` to fetch the latest available [Member Snapshot](https://learn.microsoft.com/en-us/linkedin/dma/member-data-portability/shared/member-snapshot-api). Review the proposed fields and put the approval IDs for the entries you want to publish in `LINKEDIN_APPROVED_RECORDS` in `.env.local`, separated by commas. An edit to any displayed field produces a new approval ID.
3. Optionally set `LINKEDIN_RECOMMENDATION_AUTHORS` to a `|`-separated list of names, as they appear on LinkedIn. The export includes only matching recommendations marked as received and visible.
4. Run `npm run linkedin:export`. Review the changes to `src/app/linkedin-cv.json`, then commit and push that file for the next deployment. An API failure leaves the previous export in place.

The homepage reads the exported JSON and uses the local résumé for any empty profile section. All exported entries, including recommendations, stay published until you update the file and deploy again. Only the local export commands use LinkedIn credentials and approval settings. GitHub activity continues to refresh on the server, and the downloadable PDF is maintained separately.
