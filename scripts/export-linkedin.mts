import { createHash, randomUUID } from 'node:crypto'
import { rename, unlink, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const snapshotUrl = 'https://api.linkedin.com/rest/memberSnapshotData'

type Domain = 'POSITIONS' | 'EDUCATION' | 'CERTIFICATIONS' | 'RECOMMENDATIONS'
type Row = Record<string, unknown>
type Recommendation = { author: string; quote: string }

class SnapshotError extends Error {}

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
  let probing = false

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
      throw new SnapshotError(
        `${signal.aborted ? 'request timed out' : 'request failed'} at start=${start}`,
      )
    })

    // LinkedIn can return a bare 404 for a page beyond the last advertised page.
    if (response.status === 404 && probing) return rows

    const payload: unknown = await response.json().catch(() => null)
    if (
      response.status === 404 &&
      isRecord(payload) &&
      field(payload, 'message').includes('No data found for this memberId')
    ) {
      return rows
    }
    if (!response.ok)
      throw new SnapshotError(`HTTP ${response.status} at start=${start}`)
    if (!isRecord(payload))
      throw new SnapshotError(`invalid response at start=${start}`)

    const snapshot =
      Array.isArray(payload.elements) &&
      payload.elements.find(
        (element: unknown) =>
          isRecord(element) && element.snapshotDomain === domain,
      )
    if (!isRecord(snapshot) || !Array.isArray(snapshot.snapshotData)) {
      throw new SnapshotError(`invalid snapshot data at start=${start}`)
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
      throw new SnapshotError(`invalid pagination at start=${start}`)
    }
    start = nextStart
    probing = params === undefined
    if (nextCount != null) count = Number(nextCount)
  }

  throw new SnapshotError('pagination limit reached')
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

async function candidates<T>(
  domain: Domain,
  select: (rows: Row[]) => T[],
  accessToken: string,
) {
  return select(
    (await fetchSnapshot(domain, accessToken)).filter(isPublicCandidate),
  ).map((record) => ({
    record,
    approval: digest(JSON.stringify([domain, record])),
  }))
}

async function main() {
  try {
    process.loadEnvFile(new URL('../.env.local', import.meta.url))
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !('code' in error) ||
      error.code !== 'ENOENT'
    ) {
      throw new SnapshotError('could not load .env.local')
    }
  }

  const accessToken = process.env.LINKEDIN_ACCESS_TOKEN?.trim()
  if (!accessToken)
    throw new SnapshotError('set LINKEDIN_ACCESS_TOKEN in .env.local')

  const preview = process.argv.includes('--preview')
  const approvals = new Set(
    (process.env.LINKEDIN_APPROVED_RECORDS ?? '')
      .split(/[\s,]+/)
      .filter(Boolean),
  )
  const approvedAuthors = (process.env.LINKEDIN_RECOMMENDATION_AUTHORS ?? '')
    .split('|')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)

  if (!preview && !approvals.size && !approvedAuthors.length) {
    throw new SnapshotError(
      'set LINKEDIN_APPROVED_RECORDS or LINKEDIN_RECOMMENDATION_AUTHORS before exporting',
    )
  }
  if ([...approvals].some((id) => !/^[a-f0-9]{64}$/.test(id))) {
    throw new SnapshotError(
      'LINKEDIN_APPROVED_RECORDS contains an invalid approval ID',
    )
  }

  const [experience, education, certifications, recommendations] =
    await Promise.all([
      candidates('POSITIONS', positionRows, accessToken),
      candidates('EDUCATION', educationRows, accessToken),
      candidates('CERTIFICATIONS', certificationRows, accessToken),
      approvedAuthors.length
        ? fetchSnapshot('RECOMMENDATIONS', accessToken).then((rows) =>
            recommendationRows(rows, approvedAuthors),
          )
        : [],
    ])

  if (preview) {
    console.log(
      JSON.stringify(
        { experience, education, certifications, recommendations },
        null,
        2,
      ),
    )
    return
  }

  const matched = new Set<string>()
  function approvedRecords<T>(entries: { record: T; approval: string }[]) {
    return entries.flatMap(({ record, approval }) => {
      if (!approvals.has(approval) || matched.has(approval)) return []
      matched.add(approval)
      return [record]
    })
  }

  const snapshot = {
    experience: approvedRecords(experience),
    education: approvedRecords(education),
    certifications: approvedRecords(certifications),
    recommendations,
  }
  const output = fileURLToPath(
    new URL('../src/app/linkedin-cv.json', import.meta.url),
  )
  const temporary = output + '.' + randomUUID() + '.tmp'
  await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n', {
    flag: 'wx',
  })
  try {
    await rename(temporary, output)
  } finally {
    await unlink(temporary).catch(() => {})
  }

  console.log(
    'Exported ' +
      snapshot.experience.length +
      ' roles, ' +
      snapshot.education.length +
      ' education entries, ' +
      snapshot.certifications.length +
      ' certifications, and ' +
      snapshot.recommendations.length +
      ' recommendations.',
  )
  if (matched.size < approvals.size) {
    console.warn(
      approvals.size -
        matched.size +
        ' approval IDs did not match the current eligible LinkedIn entries. Run the preview to review changes.',
    )
  }
}

main().catch((error: unknown) => {
  const reason =
    error instanceof SnapshotError
      ? error.message
      : 'could not process or write the snapshot'
  console.error('LinkedIn export failed: ' + reason)
  process.exitCode = 1
})
