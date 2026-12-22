import type { getProjectActivity } from './github-projects'
import styles from './page.module.css'

type Activity = Awaited<ReturnType<typeof getProjectActivity>>

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const workflowLabels: Record<string, string> = {
  success: 'CI passed',
  failure: 'CI failed',
  timed_out: 'CI timed out',
  cancelled: 'CI cancelled',
  skipped: 'CI skipped',
  in_progress: 'CI running',
  queued: 'CI queued',
  waiting: 'CI waiting',
  action_required: 'CI needs attention',
}

export function ProjectActivity({ activity, name }: { activity: Activity; name: string }) {
  const { repository, release, pullRequests, workflowRun } = activity

  if (!repository && !release && !workflowRun && pullRequests.length === 0) return null

  const workflowResult = workflowRun?.conclusion ?? workflowRun?.status

  return (
    <div className={styles.projectActivity} role="group" aria-label={`${name} on GitHub`}>
      {(repository || release || workflowRun) && (
        <ul className={styles.repositoryDetails} role="list">
          {workflowRun && workflowResult && (
            <li>
              <a className={styles.ciBadge} href={workflowRun.html_url} data-result={workflowResult}>
                {workflowLabels[workflowResult] ?? 'CI status'}
              </a>
            </li>
          )}
          {release && (
            <li>Release <a href={release.html_url}>{release.tag_name}</a></li>
          )}
          {repository && (
            <>
              <li>{repository.stargazers_count} {repository.stargazers_count === 1 ? 'star' : 'stars'}</li>
              <li>{repository.forks_count} {repository.forks_count === 1 ? 'fork' : 'forks'}</li>
              {repository.pushed_at && (
                <li>
                  Last push <time dateTime={repository.pushed_at}>
                    {dateFormat.format(new Date(repository.pushed_at))}
                  </time>
                </li>
              )}
            </>
          )}
        </ul>
      )}
      {pullRequests.length > 0 && (
        <>
          <h4 className={styles.activityTitle}>Recent merged pull requests</h4>
          <ul className={styles.pullRequests} role="list">
            {pullRequests.map((pullRequest) => (
              <li key={pullRequest.number}>
                <a href={pullRequest.url}>{pullRequest.title}</a>
                <time dateTime={pullRequest.mergedAt}>
                  {dateFormat.format(new Date(pullRequest.mergedAt))}
                </time>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
