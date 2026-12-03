import { ContactForm } from "@/components/ContactForm";
import { EmailReveal } from "@/components/EmailReveal";
import { Inline } from "@/components/Inline";
import { ProjectEntry } from "@/components/ProjectEntry";
import { Section } from "@/components/Section";
import { experience, GITHUB_USER, profile, projectsIntro, stack } from "@/content/profile";
import { getProjectsWithStats } from "@/lib/github";
import { stripInline } from "@/lib/inline";
import { siteUrl } from "@/lib/site";

// Static page, re-rendered at most hourly so GitHub stats stay fresh without a request-time API call.
export const revalidate = 3600;

export default async function Home() {
  const all = await getProjectsWithStats();
  const featured = all.filter((p) => p.featured);
  const more = all.filter((p) => !p.featured);

  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    url: siteUrl(),
    description: stripInline(profile.summary),
    sameAs: [profile.links.github, profile.links.linkedin],
    knowsAbout: stack.areas,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd).replace(/</g, "\\u003c") }} />

      <section className="hero" aria-labelledby="hero-title">
        <p className="kicker reveal" style={{ ["--d" as string]: "0ms" }}>
          {profile.focus.join(" · ")}
        </p>
        <h1 id="hero-title" className="hero-title reveal" style={{ ["--d" as string]: "80ms" }}>
          {profile.headline}
        </h1>
        <div className="hero-aside reveal" style={{ ["--d" as string]: "180ms" }}>
          <p className="lead"><Inline text={profile.summary} /></p>
          {profile.availability.show ? (
            <p className="availability"><span className="dot" aria-hidden="true" />{profile.availability.text}</p>
          ) : null}
          <p className="hero-actions">
            <a className="button" href="#projects">See the projects</a>
            <a className="button button-quiet" href="#contact">Get in touch</a>
          </p>
        </div>
      </section>

      <Section id="work" index="01" title="What I've shipped">
        <p className="section-intro"><Inline text={experience.intro} /></p>
        <ol className="ledger">
          {experience.items.map((item) => (
            <li key={item}><Inline text={item} /></li>
          ))}
        </ol>
      </Section>

      <Section id="projects" index="02" title="What I'm building">
        <p className="section-intro"><Inline text={projectsIntro} /></p>
        <div className="projects">
          {featured.map((p, i) => <ProjectEntry key={p.slug} project={p} index={i + 1} />)}
        </div>
        <h3 className="subhead">Also in the stack</h3>
        <ul className="more">
          {more.map((p) => (
            <li key={p.slug}>
              <a href={p.repoUrl} className="more-name">{p.name}</a>
              <span className="more-text"><Inline text={p.summary} /></span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="stack" index="03" title="Tech I work with">
        <ul className="tools" aria-label="Languages and platforms">
          {stack.tools.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <ul className="areas" aria-label="Areas of depth">
          {stack.areas.map((a) => <li key={a}>{a}</li>)}
        </ul>
      </Section>

      <Section id="contact" index="04" title="Reach me">
        <div className="contact">
          <div>
            <p className="section-intro">Hiring, collaborating, or curious about one of the projects? Send a note and I&apos;ll reply by email.</p>
            <dl className="channels">
              <dt>LinkedIn</dt>
              <dd><a href={profile.links.linkedin}>linkedin.com/in/jinchen-ma</a></dd>
              <dt>GitHub</dt>
              <dd><a href={profile.links.github}>github.com/{GITHUB_USER}</a></dd>
              <dt>Email</dt>
              <dd><EmailReveal user={profile.email.user} domain={profile.email.domain} /></dd>
            </dl>
          </div>
          <ContactForm />
        </div>
      </Section>
    </>
  );
}
