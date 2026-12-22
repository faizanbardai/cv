# Faizan Bardai — CV and portfolio

A Next.js site with my experience, skills, résumé, and two active projects.

- [ContractHero](https://github.com/faizanbardai/ContractHero) extracts PDF text in the browser, with selective OCR for scanned pages. [Live demo](https://contracthero.vercel.app/)
- [Track Time](https://github.com/faizanbardai/track-time) is an offline-capable app for countdowns, elapsed time, and progress through date ranges. [Live demo](https://track-event.vercel.app/)

## Develop locally

Use Node.js 24 or newer. Run `npm ci` and `npm run dev`, then open [localhost:3000](http://localhost:3000). Run `npm run lint` and `npm run build` to check changes.

Edit `src/app/cv-content.ts` to update the résumé content and project links. The downloadable résumé is in `public/faizan-bardai-resume.pdf` and the project screenshots are in `public/projects/`. The portrait and cover are in `public/profile/`.

The project cards fetch public GitHub data on the server and revalidate it hourly on request. They show the latest default-branch CI status, the latest published release when available, repo stats, and recent merged pull requests. The descriptions, screenshots, and project links stay available if GitHub data is unavailable.

## LinkedIn sync

### Get a member access token

1. Create a [LinkedIn developer app](https://www.linkedin.com/developers/apps) and associate it with the **Member Data Portability (Member) Default Company** page linked in the [official setup guide](https://learn.microsoft.com/en-us/linkedin/dma/member-data-portability/member-data-portability-member).
2. On the app's **Products** tab, request **Member Data Portability API (Member)** and accept the terms. LinkedIn limits it to eligible EEA and Swiss accounts.
3. In **Docs and tools → OAuth Token Tools**, create a token for the app. Select `r_dma_portability_self_serve` and authorize your account. Copy the access token.

### Set the server environment variable

Set `LINKEDIN_ACCESS_TOKEN` to that value. Locally, use the Git-ignored `.env.local` file in the repo root and restart Next.js. For Vercel, add it as a **Secret** under the project's [Environment Variables](https://vercel.com/docs/environment-variables) for the deployment you want to enable, then redeploy. Keep it out of Git, chat, logs, and any `NEXT_PUBLIC_` variable. The token generator flow requires no client secret in the CV app.

To show recommendations, set the optional `LINKEDIN_RECOMMENDATION_AUTHORS` to the names of authors whose recommendations you want to republish, separated by `|`. For example, `Jane Doe|Sam Lee`. Use the names as they appear on LinkedIn. The site only displays matching records that the snapshot marks as received and visible.

### Approve profile records for publication

Start the local dev server with `CV_DEBUG_LINKEDIN=1` and visit the homepage. The server terminal prints the proposed CV fields and an approval ID for each position, education entry, and certification. Review the fields and add only the IDs you want to publish to the server environment variable `LINKEDIN_APPROVED_RECORDS`, separated by commas. Restart the dev server with the preview flag unset, or redeploy after updating the environment. If any displayed field changes on LinkedIn, that version of the record needs a new approval.

The site uses the [Member Snapshot API](https://learn.microsoft.com/en-us/linkedin/dma/member-data-portability/shared/member-snapshot-api) and caches approved CV fields for up to one hour. The homepage falls back to the résumé content from `src/app/cv-content.ts` for sections without a usable approved snapshot. Recommendations disappear when the cached snapshot expires and return after a successful refresh confirms that they are still eligible. The downloadable PDF is maintained separately.

Generate a replacement token and update the server environment when LinkedIn's token expires or is revoked.
