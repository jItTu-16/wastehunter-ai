import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Camera, HeartHandshake, MapPinned, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

const STEPS = [
  {
    icon: Camera,
    title: "Photograph the food",
    description: "Donors snap a photo of surplus cooked food instead of guessing an expiry date.",
  },
  {
    icon: ShieldCheck,
    title: "AI checks freshness",
    description: "Our vision model analyzes the image and estimates freshness and remaining safe hours.",
  },
  {
    icon: MapPinned,
    title: "Matched to nearby NGOs",
    description: "Verified NGOs within range are ranked by distance and urgency, in real time.",
  },
  {
    icon: HeartHandshake,
    title: "Picked up, tracked, delivered",
    description: "NGOs claim, pick up, and complete the donation — fully tracked end to end.",
  },
];

export function Landing() {
  const { user } = useAuth();

  return (
    <div className="flex flex-col gap-24 py-8">
      <section className="grid items-center gap-10 md:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col gap-6"
        >
          <span className="w-fit rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800 dark:bg-brand-900 dark:text-brand-200">
            AI-powered surplus food redistribution
          </span>
          <h1 className="text-4xl font-bold leading-tight text-gray-900 dark:text-gray-100 sm:text-5xl">
            Freshness detected by AI, not by a guess on a label.
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            FreshShare AI analyzes a photo of cooked food to predict freshness in real time, then
            instantly matches it to the nearest verified NGO — no expiry dates required.
          </p>
          <div className="flex flex-wrap gap-3">
            {user ? (
              <Link to="/dashboard">
                <Button size="lg">Go to dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/register">
                  <Button size="lg">Start donating</Button>
                </Link>
                <Link to="/register">
                  <Button size="lg" variant="secondary">
                    Register as an NGO
                  </Button>
                </Link>
              </>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-white shadow-xl"
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm font-medium uppercase tracking-wide text-brand-100">Sample assessment</p>
            <p className="text-3xl font-bold">87% Fresh</p>
            <p className="text-brand-100">Estimated 5.5 hours of safe consumption remaining</p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
              <div className="h-full w-[87%] rounded-full bg-white" />
            </div>
            <p className="text-xs text-brand-100">4 verified NGOs matched within 8 km</p>
          </div>
        </motion.div>
      </section>

      <section className="flex flex-col gap-8">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">How it works</h2>
          <p className="mt-2 text-gray-500 dark:text-gray-400">From surplus plate to a family's table, in four steps.</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <Card key={step.title}>
              <CardContent className="flex flex-col gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300">
                  <step.icon className="h-5 w-5" />
                </span>
                <p className="text-xs font-semibold text-gray-400">Step {index + 1}</p>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{step.title}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{step.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {!user && (
        <section className="rounded-2xl border border-gray-200 bg-white p-10 text-center dark:border-gray-800 dark:bg-gray-900">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Ready to cut food waste today?</h2>
          <p className="mx-auto mt-2 max-w-xl text-gray-500 dark:text-gray-400">
            Join as a donor to redirect surplus food, or register your NGO to receive real-time,
            location-matched donations.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/register">
              <Button size="lg">Create an account</Button>
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
