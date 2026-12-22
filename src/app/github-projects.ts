import 'server-only'

type PullRequest = {
  number: number
  title: string
  url: string
  mergedAt: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function githubLink(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('https://github.com/')
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

async function fetchGitHub(
  path: string,
  signal: AbortSignal,
): Promise<unknown> {
  try {
    const response = await fetch(`https://api.github.com${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2026-03-10',
      },
      next: { revalidate: 3600 },
      signal,
    })

    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

function repositoryDetails(data: unknown) {
  if (
    !isRecord(data) ||
    typeof data.default_branch !== 'string' ||
    !data.default_branch ||
    typeof data.stargazers_count !== 'number' ||
    typeof data.forks_count !== 'number'
  ) {
    return null
  }

  return {
    default_branch: data.default_branch,
    stargazers_count: data.stargazers_count,
    forks_count: data.forks_count,
    pushed_at: isDate(data.pushed_at) ? data.pushed_at : null,
  }
}

function latestRelease(data: unknown) {
  return isRecord(data) &&
    typeof data.tag_name === 'string' &&
    data.tag_name.trim() &&
    githubLink(data.html_url)
    ? { tag_name: data.tag_name, html_url: data.html_url }
    : null
}

function latestWorkflowRun(data: unknown) {
  const run =
    isRecord(data) && Array.isArray(data.workflow_runs) && data.workflow_runs[0]
  return isRecord(run) &&
    typeof run.status === 'string' &&
    githubLink(run.html_url)
    ? {
        status: run.status,
        conclusion: typeof run.conclusion === 'string' ? run.conclusion : null,
        html_url: run.html_url,
      }
    : undefined
}

async function recentPullRequests(repositoryPath: string, signal: AbortSignal) {
  const candidates = new Map<number, PullRequest>()
  const perPage = 30

  for (let page = 1; page <= 4; page += 1) {
    const query = new URLSearchParams({
      state: 'closed',
      sort: 'updated',
      direction: 'desc',
      per_page: String(perPage),
      page: String(page),
    })
    const data = await fetchGitHub(`${repositoryPath}/pulls?${query}`, signal)
    if (!Array.isArray(data)) return []

    for (const item of data) {
      if (
        isRecord(item) &&
        typeof item.number === 'number' &&
        Number.isSafeInteger(item.number) &&
        typeof item.title === 'string' &&
        item.title.trim() &&
        githubLink(item.html_url) &&
        isDate(item.merged_at)
      ) {
        candidates.set(item.number, {
          number: item.number,
          title: item.title.trim(),
          url: item.html_url,
          mergedAt: item.merged_at,
        })
      }
    }

    const latest = [...candidates.values()]
      .sort(
        (left, right) => Date.parse(right.mergedAt) - Date.parse(left.mergedAt),
      )
      .slice(0, 2)

    // A merge updates the PR. Later pages cannot beat this pair once their
    // update times are older than the second merge.
    const last = data.at(-1)
    if (
      data.length < perPage ||
      (latest.length === 2 &&
        isRecord(last) &&
        isDate(last.updated_at) &&
        Date.parse(last.updated_at) < Date.parse(latest[1].mergedAt))
    ) {
      return latest
    }
  }

  return []
}

export async function getProjectActivity(source: string, workflow: string) {
  const name = new URL(source).pathname.replace(/^\/|\/$/g, '')
  const repositoryPath = `/repos/${name}`
  const signal = AbortSignal.timeout(5000)

  const repositoryRequest = fetchGitHub(repositoryPath, signal).then(
    repositoryDetails,
  )
  const workflowRequest = repositoryRequest.then(async (repository) => {
    if (!repository) return undefined

    const query = new URLSearchParams({
      branch: repository.default_branch,
      per_page: '1',
    })
    const path = `${repositoryPath}/actions/workflows/${encodeURIComponent(workflow)}/runs?${query}`
    return latestWorkflowRun(await fetchGitHub(path, signal))
  })

  const [repository, release, pullRequests, workflowRun] = await Promise.all([
    repositoryRequest,
    fetchGitHub(`${repositoryPath}/releases/latest`, signal).then(
      latestRelease,
    ),
    recentPullRequests(repositoryPath, signal),
    workflowRequest,
  ])

  return { repository, release, pullRequests, workflowRun }
}
