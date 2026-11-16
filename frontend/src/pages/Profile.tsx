import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, LogOut, MapPin, Sparkles, Store, User } from "lucide-react";

import { Badge, Button, Card, PageHeader } from "../components/common/ui";
import { useAuth } from "../contexts/AuthContext";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials = (user?.storeName || user?.ownerName || "WH")
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const leave = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Account"
        title="Your store profile."
        subtitle="This is the identity attached to every donation offer the agent drafts."
      />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center gap-4 border-b border-hairline bg-violet-deep/20 p-6">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-hairline bg-lime-accent font-display text-xl font-bold text-ink-deep">
              {initials}
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-2xl font-semibold text-white">
                {user?.storeName || "Your store"}
              </h2>
              <p className="mt-0.5 truncate text-sm text-muted">{user?.ownerName}</p>
              <Badge className="mt-2" kind="violet">
                <Store size={11} /> Retail partner
              </Badge>
            </div>
          </div>

          <dl className="grid gap-5 p-6 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Store owner
              </dt>
              <dd className="mt-1.5 flex items-center gap-2 text-sm text-white">
                <User size={14} className="text-muted" />
                {user?.ownerName || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Contact email
              </dt>
              <dd className="mt-1.5 truncate text-sm text-white">{user?.email || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Registered address
              </dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-white">{user?.address || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Store coordinates
              </dt>
              <dd className="mt-1.5 flex items-center gap-2 font-mono text-sm text-white">
                <MapPin size={14} className="text-lime-accent" />
                {user?.latitude != null && user?.longitude != null
                  ? `${user.latitude.toFixed(5)}, ${user.longitude.toFixed(5)}`
                  : "Not set"}
              </dd>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Used by the agent to rank nearby NGOs. New registrations can update this field.
              </p>
            </div>
          </dl>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles size={15} className="text-lime-accent" /> How your data is used
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Inventory, expiry dates and coordinates stay in your local database. Expiry alerts
              and donation emails are simulated in-app — no message is delivered externally.
            </p>
            <Link className="btn btn-secondary mt-4 w-full" to="/welcome">
              About the project <ArrowRight size={14} />
            </Link>
          </Card>

          <Card className="border-pink-accent/30 p-5">
            <p className="text-sm font-semibold text-white">Session</p>
            <p className="mt-1 text-sm text-muted">
              Sign out of this browser. Your store data remains available when you sign back in.
            </p>
            <Button className="mt-4 w-full" onClick={leave} variant="danger">
              <LogOut size={15} /> Log out
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
