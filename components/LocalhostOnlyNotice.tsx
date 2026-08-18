import Link from "next/link";

type LocalhostOnlyNoticeProps = {
  title: string;
  message: string;
  backHref: string;
  backLabel: string;
};

/** 非本机访问管理页面时的提示页（Server Component，无交互）。 */
export default function LocalhostOnlyNotice({
  title,
  message,
  backHref,
  backLabel,
}: LocalhostOnlyNoticeProps) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <div className="rounded-xl border bg-card p-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{message}</p>
        <Link
          href={backHref}
          className="mt-6 inline-flex rounded-md border px-4 py-2 text-sm hover:bg-accent"
        >
          {backLabel}
        </Link>
      </div>
    </section>
  );
}
