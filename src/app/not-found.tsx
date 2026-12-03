import Link from "next/link";

export default function NotFound() {
  return (
    <section className="detail">
      <p className="kicker">404</p>
      <h1 className="detail-title">Nothing here.</h1>
      <p className="lead">That page does not exist, or it moved. <Link href="/">Back to the home page</Link>.</p>
    </section>
  );
}
