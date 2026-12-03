import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inline } from "@/components/Inline";
import { findProject, projects, repoUrl } from "@/content/profile";
import { fetchRepoStats, formatMonth } from "@/lib/github";
import { stripInline } from "@/lib/inline";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const project = findProject((await params).slug);
  if (!project) return {};
  const description = stripInline(project.summary);
  return {
    title: `${project.name}: ${stripInline(project.tagline)}`,
    description,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: { title: project.name, description, url: `/projects/${project.slug}` },
    twitter: { card: "summary_large_image", title: project.name, description },
  };
}

export default async function ProjectPage({ params }: Params) {
  const project = findProject((await params).slug);
  if (!project) notFound();

  const stats = (await fetchRepoStats({ token: process.env.GITHUB_TOKEN }))?.get(project.slug) ?? null;
  const updated = formatMonth(stats?.pushedAt ?? null);
  const index = projects.findIndex((p) => p.slug === project.slug);
  const next = projects[(index + 1) % projects.length];

  return (
    <article className="detail">
      <p className="kicker"><Link href="/#projects">← All projects</Link></p>
      <h1 className="detail-title">{project.name}</h1>
      <p className="detail-tagline"><Inline text={project.tagline} /></p>

      <div className="detail-grid">
        <div className="detail-body">
          <p className="lead"><Inline text={project.summary} /></p>
          {project.lesson ? (
            <blockquote className="lesson lesson-large"><p>{project.lesson}</p></blockquote>
          ) : null}
          {project.points.length > 0 ? (
            <ul className="points">
              {project.points.map((pt) => <li key={pt}><Inline text={pt} /></li>)}
            </ul>
          ) : null}
        </div>
        <aside className="detail-meta" aria-label="Project facts">
          <dl>
            <dt>Source</dt>
            <dd><a href={repoUrl(project.slug)}>github.com/jeffma8888/{project.slug}</a></dd>
            {stats?.language ? (<><dt>Language</dt><dd>{stats.language}</dd></>) : null}
            {updated ? (<><dt>Last push</dt><dd>{updated}</dd></>) : null}
            {stats && stats.stars > 0 ? (<><dt>Stars</dt><dd>{stats.stars}</dd></>) : null}
            <dt>Built with</dt>
            <dd><ul className="tags">{project.tags.map((t) => <li key={t}>{t}</li>)}</ul></dd>
          </dl>
        </aside>
      </div>

      {next && next.slug !== project.slug ? (
        <p className="next-project">
          Next: <Link href={`/projects/${next.slug}`}>{next.name}</Link>, <Inline text={next.tagline} />
        </p>
      ) : null}
    </article>
  );
}
