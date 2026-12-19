// Pro upgrade sheet. Opens from Settings, from the "out of free AI" error, and from locked features.
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "./Icon";
import {
  canBuyHere,
  closeUpgrade,
  fmtPrice,
  startCheckout,
  useAccount,
  useUpgradeReason,
} from "../lib/pro";

interface Props {
  getIdToken?: () => Promise<string | null>;
}

const BENEFITS = [
  {
    icon: "spark",
    title: "300 AI requests a day",
    body: "Workout plans, meal photo scans, and coach chats. Free is 10 a day.",
  },
  {
    icon: "chart",
    title: "Strength progress charts",
    body: "Estimated 1-rep max for every lift, session by session.",
  },
  {
    icon: "target",
    title: "Your real maintenance calories",
    body: "Calculated from what you eat and how your weight actually moves.",
  },
] as const;

export function UpgradeSheet({ getIdToken }: Props) {
  const reason = useUpgradeReason();
  return (
    <AnimatePresence>
      {reason !== null && (
        <SheetBody key="pro" reason={reason} getIdToken={getIdToken} />
      )}
    </AnimatePresence>
  );
}

function SheetBody({ reason, getIdToken }: Props & { reason: string }) {
  const account = useAccount();
  const [interval, setInterval] = useState<"year" | "month">("year");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthly = account?.billing?.monthlyCents ?? 699;
  const yearly = account?.billing?.yearlyCents ?? 3999;
  const enabled = account?.billing?.enabled ?? false;
  const save = Math.round((1 - yearly / (monthly * 12)) * 100);
  const isPro = account?.plan === "pro";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeUpgrade();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await startCheckout(interval, getIdToken); // navigates away on success
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start checkout.");
      setBusy(false);
    }
  }

  return (
    <>
      <motion.div
        className="pro-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.15 } }}
        onClick={closeUpgrade}
      />
      <motion.div
        className="pro-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-sheet-title"
        initial={{ y: 40, opacity: 0 }}
        animate={{
          y: 0,
          opacity: 1,
          transition: { type: "spring", stiffness: 420, damping: 38 },
        }}
        exit={{
          y: 40,
          opacity: 0,
          transition: { duration: 0.16, ease: "easeIn" },
        }}
      >
        <button
          type="button"
          className="pro-sheet__close"
          aria-label="Close"
          onClick={closeUpgrade}
        >
          <Icon name="close" size={20} />
        </button>
        <p className="pro-sheet__eyebrow">MAXfitness Pro</p>
        <h2 id="pro-sheet-title" className="pro-sheet__title">
          {isPro ? "You have Pro" : "Train with everything unlocked"}
        </h2>
        {reason && !isPro ? (
          <p className="pro-sheet__reason">{reason}</p>
        ) : null}

        <ul className="pro-sheet__benefits">
          {BENEFITS.map((b) => (
            <li key={b.title}>
              <span className="pro-sheet__benefit-icon">
                <Icon name={b.icon} size={18} />
              </span>
              <span>
                <strong>{b.title}</strong>
                <span className="pro-sheet__benefit-body">{b.body}</span>
              </span>
            </li>
          ))}
        </ul>

        {isPro ? (
          <button
            type="button"
            className="btn btn--primary pro-sheet__cta"
            onClick={closeUpgrade}
          >
            Done
          </button>
        ) : !canBuyHere ? (
          <p className="pro-sheet__note">
            Upgrade on the MAXfitness website, then sign in here with the same
            account. Pro unlocks everywhere.
          </p>
        ) : (
          <>
            <div
              className="pro-plans"
              role="radiogroup"
              aria-label="Billing period"
            >
              <button
                type="button"
                role="radio"
                aria-checked={interval === "year"}
                className={`pro-plan ${interval === "year" ? "is-selected" : ""}`}
                onClick={() => setInterval("year")}
              >
                <span className="pro-plan__name">Yearly</span>
                <span className="pro-plan__price">
                  {fmtPrice(yearly)}
                  <small>/year</small>
                </span>
                <span className="pro-plan__sub">
                  {fmtPrice(Math.round(yearly / 12))}/mo
                  {save > 0 ? ` · save ${save}%` : ""}
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={interval === "month"}
                className={`pro-plan ${interval === "month" ? "is-selected" : ""}`}
                onClick={() => setInterval("month")}
              >
                <span className="pro-plan__name">Monthly</span>
                <span className="pro-plan__price">
                  {fmtPrice(monthly)}
                  <small>/month</small>
                </span>
                <span className="pro-plan__sub">Flexible</span>
              </button>
            </div>
            <button
              type="button"
              className="btn btn--primary pro-sheet__cta"
              onClick={go}
              disabled={busy || !enabled}
            >
              {!enabled
                ? "Pro is launching soon"
                : busy
                  ? "Opening secure checkout…"
                  : "Continue"}
            </button>
            {error ? (
              <p className="pro-sheet__error" role="alert">
                {error}
              </p>
            ) : null}
            <p className="pro-sheet__fine">
              Cancel anytime in Settings. Payment is handled securely by Stripe.
            </p>
          </>
        )}
      </motion.div>
    </>
  );
}
