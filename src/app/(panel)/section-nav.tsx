"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { SECTIONS, sectionForPath } from "../../lib/domain/sections";

// The header links. The current section carries aria-current="page" and is drawn in bold, so it does not depend on colour.
export function SectionNav() {
  const current = sectionForPath(usePathname());

  return (
    <nav aria-label="Secciones">
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {SECTIONS.map((section) => (
          <li key={section.id}>
            <Link
              href={section.href}
              aria-current={current === section.id ? "page" : undefined}
              className="rounded-sm underline-offset-4 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {section.label}
              <PendingHint />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Visible while this link's navigation is in progress (the Next 16 hook from next/link, see the installed guide).
function PendingHint() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className="ml-1 text-xs text-zinc-600 dark:text-zinc-400">
      Cargando…
    </span>
  ) : null;
}
