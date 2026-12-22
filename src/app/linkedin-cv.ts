import 'server-only'
import { createHash } from 'node:crypto'
import { unstable_cache } from 'next/cache'
import { certifications, education, experience } from './cv-content'

const snapshotUrl = 'https://api.linkedin.com/rest/memberSnapshotData'
const cacheSeconds = 3600

type Domain = 'POSITIONS' | 'EDUCATION' | 'CERTIFICATIONS' | 'RECOMMENDATIONS'
type Row = Record<string, unknown>
type Recommendation = { author: string; quote: string }

function isRecord(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function field(row: Row, name: string) {
  const value = row[name]
  return typeof value === 'string' ? value.trim() : ''
}

async function fetchSnapshot(domain: Domain, accessToken: string) {
  const signal = AbortSignal.timeout(6000)
  const rows: Row[] = []
  let start = 0
  let count: number | undefined

  for (let page = 0; page < 25; page += 1) {
    const url = new URL(snapshotUrl)
    url.search = new URLSearchParams({
      q: 'criteria',
      domain,
      start: String(start),
    }).toString()
    if (count !== undefined) url.searchParams.set('count', String(count))

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'LinkedIn-Version': '202312',
        'X-Restli-Protocol-Version': '2.0.0',
        Accept: 'application/json',
      },
      cache: 'no-store',
      redirect: 'error',
      signal,
    }).catch(() => {
      throw new Error('LinkedIn snapshot request failed')
    })

    const payload: unknown = await response.json().catch(() => null)
    if (!isRecord(payload))
      throw new Error('Invalid LinkedIn snapshot response')
    if (
      response.status === 404 &&
      field(payload, 'message').includes('No data found for this memberId')
    ) {
      return rows
    }
    if (!response.ok)
      throw new Error(
        `LinkedIn snapshot request returned HTTP ${response.status}`,
      )

    const snapshot =
      Array.isArray(payload.elements) &&
      payload.elements.find(
        (element: unknown) =>
          isRecord(element) && element.snapshotDomain === domain,
      )
    if (!isRecord(snapshot) || !Array.isArray(snapshot.snapshotData)) {
      throw new Error('Invalid LinkedIn snapshot data')
    }

    rows.push(...snapshot.snapshotData.filter(isRecord))

    const paging = payload.paging
    const next =
      isRecord(paging) &&
      Array.isArray(paging.links) &&
      paging.links.find(
        (link: unknown) => isRecord(link) && link.rel === 'next',
      )
    // LinkedIn can undercount pages. Probe the next index until its end marker.
    // Copy only pagination parameters, keeping the authenticated endpoint fixed.
    const params = isRecord(next)
      ? new URL(field(next, 'href'), snapshotUrl).searchParams
      : undefined
    const nextStart = params ? Number(params.get('start')) : start + 1
    const nextCount = params?.get('count')
    if (
      !Number.isSafeInteger(nextStart) ||
      nextStart <= start ||
      (nextCount != null &&
        (!Number.isSafeInteger(Number(nextCount)) || Number(nextCount) < 1))
    ) {
      throw new Error('Invalid LinkedIn snapshot pagination')
    }
    start = nextStart
    if (nextCount != null) count = Number(nextCount)
  }

  throw new Error('LinkedIn snapshot exceeded the pagination limit')
}

function newestFirst(left: string, right: string) {
  return (Date.parse(right) || 0) - (Date.parse(left) || 0)
}

function positionRows(rows: Row[]) {
  return rows
    .sort((a, b) => newestFirst(field(a, 'Started On'), field(b, 'Started On')))
    .flatMap((row) => {
      const company = field(row, 'Company Name')
      const role = field(row, 'Title')
      if (!company || !role) return []

      const start = field(row, 'Started On')
      const end = field(row, 'Finished On')
      const [summary, ...bullets] = field(row, 'Description').split(
        /[•●]|(?:^|\r?\n)[ \t]*[-–][ \t]+/,
      )

      return [
        {
          company,
          role,
          location: field(row, 'Location'),
          dates: start ? `${start} – ${end || 'Present'}` : end,
          summary: summary.trim(),
          highlights: bullets.map((bullet) => bullet.trim()).filter(Boolean),
        },
      ]
    })
}

function educationRows(rows: Row[]) {
  return rows
    .sort((a, b) => newestFirst(field(a, 'Start Date'), field(b, 'Start Date')))
    .flatMap((row) => {
      const school = field(row, 'School Name')
      if (!school) return []

      return [
        {
          school,
          degree: field(row, 'Degree Name'),
          dates: [field(row, 'Start Date'), field(row, 'End Date')]
            .filter(Boolean)
            .join(' – '),
        },
      ]
    })
}

function certificationRows(rows: Row[]) {
  return rows.flatMap((row) => {
    const name = field(row, 'Name')
    return name ? [{ name, issuer: field(row, 'Authority') }] : []
  })
}

function recommendationRows(
  rows: Row[],
  approvedAuthors: string[],
): Recommendation[] {
  return rows.flatMap((row) => {
    const direction = (
      field(row, 'Direction') || field(row, 'Recommendation Type')
    ).toLowerCase()
    const status = field(row, 'Status').toLowerCase()
    const visibility = field(row, 'Visibility').toLowerCase()
    const author = [field(row, 'First Name'), field(row, 'Last Name')]
      .filter(Boolean)
      .join(' ')
    const quote = field(row, 'Text') || field(row, 'Recommendation Text')
    const visible =
      (!visibility || visibility === 'visible' || visibility === 'public') &&
      (status === 'visible' ||
        (status === 'accepted' && visibility === 'public'))

    if (
      direction !== 'received' ||
      !visible ||
      !quote ||
      !approvedAuthors.includes(author.toLowerCase())
    ) {
      return []
    }

    return [{ author, quote }]
  })
}

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

function isPublicCandidate(row: Row) {
  if (!Object.hasOwn(row, 'Visibility')) return true
  return ['public', 'visible'].includes(field(row, 'Visibility').toLowerCase())
}

async function loadSnapshot<T>(
  domain: Domain,
  select: (rows: Row[], approvedAuthors: string[]) => T[],
  accessToken: string,
  approvals: string[],
  approvedAuthors: string[] = [],
  preview = false,
) {
  const recommendations = domain === 'RECOMMENDATIONS'
  if (
    recommendations ? !approvedAuthors.length : !approvals.length && !preview
  ) {
    return []
  }

  async function load() {
    const rows = await fetchSnapshot(domain, accessToken)
    if (recommendations) return select(rows, approvedAuthors)

    const candidates = select(rows.filter(isPublicCandidate), []).map(
      (record) => ({
        record,
        approval: digest(JSON.stringify([domain, record])),
      }),
    )
    if (preview) {
      process.stdout.write(
        JSON.stringify({ domain, candidates }, null, 2) + '\n',
      )
    }
    return candidates
      .filter(({ approval }) => approvals.includes(approval))
      .map(({ record }) => record)
  }

  try {
    if (preview && !recommendations) return await load()

    const cached = unstable_cache(
      async () => ({
        records: await load(),
        expiresAt: Date.now() + cacheSeconds * 1000,
      }),
      [
        'linkedin-cv-reviewed-v1',
        domain,
        digest(accessToken),
        digest(JSON.stringify(recommendations ? approvedAuthors : approvals)),
      ],
      { revalidate: cacheSeconds },
    )
    const { records, expiresAt } = await cached()
    // Next.js can return stale data while revalidating and after refresh failures.
    return Date.now() < expiresAt ? records : []
  } catch {
    console.warn(`LinkedIn snapshot unavailable for ${domain}`)
    return []
  }
}

const localCv = {
  experience: experience.map((job) => ({ ...job, summary: '' })),
  education,
  certifications: certifications.map((name) => ({ name, issuer: '' })),
  recommendations: [] as Recommendation[],
}

export async function getCvContent() {
  const accessToken = process.env.LINKEDIN_ACCESS_TOKEN?.trim()
  if (!accessToken) return localCv

  const approvedAuthors = (process.env.LINKEDIN_RECOMMENDATION_AUTHORS ?? '')
    .split('|')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)
  const approvals = (process.env.LINKEDIN_APPROVED_RECORDS ?? '')
    .split(/[\s,]+/)
    .filter((approval) => /^[a-f0-9]{64}$/.test(approval))
    .sort()
  const preview =
    process.env.NODE_ENV === 'development' &&
    process.env.CV_DEBUG_LINKEDIN === '1'

  const [positions, schools, credentials, recommendations] = await Promise.all([
    loadSnapshot(
      'POSITIONS',
      positionRows,
      accessToken,
      approvals,
      [],
      preview,
    ),
    loadSnapshot(
      'EDUCATION',
      educationRows,
      accessToken,
      approvals,
      [],
      preview,
    ),
    loadSnapshot(
      'CERTIFICATIONS',
      certificationRows,
      accessToken,
      approvals,
      [],
      preview,
    ),
    loadSnapshot(
      'RECOMMENDATIONS',
      recommendationRows,
      accessToken,
      [],
      approvedAuthors,
    ),
  ])

  return {
    experience: positions.length ? positions : localCv.experience,
    education: schools.length ? schools : localCv.education,
    certifications: credentials.length ? credentials : localCv.certifications,
    recommendations,
  }
}
