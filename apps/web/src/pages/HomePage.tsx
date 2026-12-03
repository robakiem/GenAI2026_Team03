import { Link } from "react-router";
import { AppShell } from "../components/AppShell";
import { FlowerRow, Sprig } from "../components/decor/Flowers";
import { HealthStatus } from "../components/HealthStatus";
import { buttonClass } from "../components/ui/Button";
import { uk } from "../i18n/uk";

export function HomePage() {
  return (
    <AppShell title={uk.app.heroTitle} accent={uk.app.heroAccent}>
      <section>
        <p className="text-lg text-ink md:text-2xl md:leading-relaxed">{uk.app.heroLead}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/signup" className={buttonClass("primary")}>
            {uk.auth.signUpButton}
          </Link>
          <Link to="/signin" className={buttonClass("secondary")}>
            {uk.auth.signInButton}
          </Link>
        </div>
        <div className="mt-4">
          <HealthStatus />
        </div>
        <Sprig className="mt-10 h-10 w-40 md:h-16 md:w-64" />
      </section>
      <FlowerRow className="mt-10" />
    </AppShell>
  );
}
