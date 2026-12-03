import Link from "next/link";
import { Inline } from "./Inline";
import { formatMonth, type ProjectWithStats } from "@/lib/github";

export function ProjectEntry({ project, index }: { project: ProjectWithStats; index: number }) {
  const updated = formatMonth(project.stats?.pushedAt ?? null);
  return (
    <article className="project" aria-labelledby={`p-${project.slug}`}>
      <span className="project-index" aria-hidden="true">{String(index).padStart(2, "0")}</span>
      <div className="project-main">
        <h3 id={`p-${project.slug}`} className="project-name">
          <Link href={`/projects/${project.slug}`}>{project.name}</Link>
        </h3>
        <p className="project-tagline"><Inline text={project.tagline} /></p>
        <p className="project-summary"><Inline text={project.summary} /></p>
        {project.lesson ? (
          <blockquote className="lesson">
            <p>{project.lesson}</p>
          </blockquote>
        ) : null}
        <ul className="tags" aria-label="Technologies and scale">
          {project.tags.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <p className="project-links">
          <Link href={`/projects/${project.slug}`}>How it works<span className="sr-only">: {project.name}</span></Link>
          <a href={project.repoUrl}>Source on GitHub<span className="sr-only">: {project.name}</span></a>
          {updated ? <span className="meta">Updated {updated}</span> : null}
        </p>
      </div>
    </article>
  );
}
