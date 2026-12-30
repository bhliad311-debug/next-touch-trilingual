import { icons } from "./navigation-icons";
import { navText, navItems } from "@/lib/next-touch/role-navigation";
import type { ContextKind } from "@/lib/next-touch/today-model";
import type { Locale } from "@/lib/next-touch/locales";
export function NavPreview({ role, locale }: { role: ContextKind | undefined; locale: Locale }) {
  return (
    <div className="nt-nav-preview" aria-hidden="true">
      {navItems(role).map((item) => {
        const Icon = icons[item];
        return (
          <span key={item}>
            <Icon size={20} />
            {navText(item, locale)}
          </span>
        );
      })}
    </div>
  );
}
