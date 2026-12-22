import Image from 'next/image'
import { profile, projects, skills } from './cv-content'
import { getProjectActivity } from './github-projects'
import { getCvContent } from './linkedin-cv'
import { ProjectActivity } from './project-activity'
import styles from './page.module.css'

// Apply LinkedIn publication and freshness checks on every server render.
// The integrations still cache their data independently.
export const revalidate = 0

export default async function Home() {
  const [projectsWithActivity, cv] = await Promise.all([
    Promise.all(projects.map(async (project) => ({
      ...project,
      activity: await getProjectActivity(project.source, project.workflow),
    }))),
    getCvContent(),
  ])

  return (
    <div className={styles.shell} id="top">
      <a className={styles.skipLink} href="#main">Skip to content</a>
      <header className={styles.header}>
        <a className={styles.monogram} href="#top" aria-label="Faizan Bardai, back to top">FB</a>
        <nav className={styles.nav} aria-label="Main navigation">
          <a href="#projects">Projects</a>
          <a href="#experience">Experience</a>
          <a href="#skills">Skills</a>
          <a className={styles.contactLink} href="#contact">Contact <span aria-hidden="true">↘</span></a>
        </nav>
      </header>

      <main id="main">
        <section className={styles.hero} aria-labelledby="name">
          <div>
            <div className={styles.profileIdentity}>
              <Image
                className={styles.portrait}
                src="/profile/portrait.jpg"
                width={400}
                height={400}
                alt={`Portrait of ${profile.name}`}
                loading="eager"
                unoptimized
              />
              <p className={styles.location}>{profile.location}</p>
            </div>
            <h1 id="name">{profile.name}</h1>
            <p className={styles.role}>{profile.title}</p>
          </div>
          <div className={styles.heroDetails}>
            <a className={styles.profileCover} href="/profile/cover.jpg">
              <Image
                src="/profile/cover.jpg"
                width={1400}
                height={350}
                alt="LinkedIn cover highlighting full stack development, databases, and cloud tooling"
                loading="eager"
                unoptimized
              />
              <span className={styles.coverLinkLabel}>View full-size image</span>
            </a>
            <p className={styles.intro}>{profile.summary}</p>
            <div className={styles.heroActions}>
              <a className={styles.button} href={profile.resume} download>
                Download CV <span aria-hidden="true">↓</span>
              </a>
              <a className={styles.textLink} href={profile.github}>GitHub <span aria-hidden="true">↗</span></a>
              <a className={styles.textLink} href={profile.linkedin}>LinkedIn <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </section>

        <section className={styles.projects} id="projects" aria-labelledby="projects-title">
          <h2 id="projects-title">Selected projects</h2>
          <div className={styles.projectGrid}>
            {projectsWithActivity.map((project) => (
              <article className={styles.project} key={project.id} aria-labelledby={project.id}>
                <div className={styles.projectHeader}>
                  <h3 id={project.id}>{project.name}</h3>
                  <p className={styles.category}>{project.category}</p>
                </div>
                <div className={`${styles.preview} ${styles[project.id]}`}>
                  <div className={styles.screenshot}>
                    <Image
                      src={project.screenshot.src}
                      width={project.screenshot.width}
                      height={project.screenshot.height}
                      alt={project.screenshot.alt}
                      unoptimized
                    />
                  </div>
                </div>
                <div className={styles.projectDetails}>
                  <p className={styles.projectDescription}>{project.description}</p>
                  <ul className={styles.tags} role="list" aria-label={`${project.name} technologies`}>
                    {project.technologies.map((technology) => <li key={technology}>{technology}</li>)}
                  </ul>
                  <div className={styles.projectActions}>
                    <a className={styles.textLink} href={project.demo} aria-label={`Try ${project.name} live`}>
                      Live demo <span aria-hidden="true">↗</span>
                    </a>
                    <a className={styles.textLink} href={project.source} aria-label={`View ${project.name} on GitHub`}>
                      GitHub <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                  <ProjectActivity activity={project.activity} name={project.name} />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section} id="experience" aria-labelledby="experience-title">
          <h2 id="experience-title">Experience</h2>
          <div className={styles.experience}>
            {cv.experience.map((job) => (
              <article className={styles.job} key={JSON.stringify([job.company, job.role, job.dates])}>
                <div className={styles.jobMeta}>
                  {job.dates && <p>{job.dates}</p>}
                  {job.location && <p>{job.location}</p>}
                </div>
                <div className={styles.jobDetails}>
                  <h3>{job.company}</h3>
                  <p className={styles.jobRole}>{job.role}</p>
                  {job.summary && <p className={styles.jobSummary}>{job.summary}</p>}
                  {job.highlights.length > 0 && (
                    <ul>
                      {job.highlights.map((highlight, index) => <li key={`${index}-${highlight}`}>{highlight}</li>)}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section} id="skills" aria-labelledby="skills-title">
          <h2 id="skills-title">Skills</h2>
          <div className={styles.skillGrid}>
            {skills.map((group) => (
              <div className={styles.skillGroup} key={group.name}>
                <h3>{group.name}</h3>
                <ul className={styles.tags} role="list">
                  {group.items.map((skill) => <li key={skill}>{skill}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <div className={`${styles.section} ${styles.credentials}`}>
          <section aria-labelledby="education-title">
            <h2 id="education-title">Education</h2>
            <ul className={styles.education} role="list">
              {cv.education.map((item) => (
                <li key={JSON.stringify([item.school, item.degree, item.dates])}>
                  <h3>{item.degree || item.school}</h3>
                  {item.degree || item.dates ? (
                    <p>
                      {item.degree && item.school}
                      {item.degree && item.dates && <span aria-hidden="true"> · </span>}
                      {item.dates}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="certifications-title">
            <h2 id="certifications-title">Certifications</h2>
            <ul className={styles.certifications}>
              {cv.certifications.map((certificate) => (
                <li key={JSON.stringify([certificate.name, certificate.issuer])}>
                  {certificate.name}
                  {certificate.issuer && <p>{certificate.issuer}</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {cv.recommendations.length > 0 && (
          <section className={styles.section} aria-labelledby="recommendations-title">
            <h2 id="recommendations-title">Recommendations</h2>
            <div className={styles.recommendations}>
              {cv.recommendations.map((recommendation) => (
                <figure className={styles.recommendation} key={JSON.stringify([recommendation.author, recommendation.quote])}>
                  <blockquote>{recommendation.quote}</blockquote>
                  <figcaption>{recommendation.author}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className={styles.footer} id="contact" aria-labelledby="contact-title">
        <h2 id="contact-title">Get in touch</h2>
        <address>
          <a className={styles.email} href={`mailto:${profile.email}`}>{profile.email}</a>
          <div className={styles.footerLinks}>
            <a className={styles.textLink} href={profile.linkedin}>LinkedIn <span aria-hidden="true">↗</span></a>
            <a className={styles.textLink} href={profile.github}>GitHub <span aria-hidden="true">↗</span></a>
          </div>
        </address>
      </footer>
    </div>
  )
}
