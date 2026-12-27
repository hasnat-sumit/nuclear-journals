import type { CSSProperties, ReactNode } from "react";

const ORBITS = [
  { angle: 0, start: "10%", duration: "7s" },
  { angle: 60, start: "45%", duration: "9s" },
  { angle: 120, start: "80%", duration: "11s" },
];

// The atom from the logo. The movement is in globals.css and stops for people who ask for less motion.
function AtomAnimation() {
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" className="w-56 lg:w-full lg:max-w-sm">
      <defs>
        <radialGradient id="atom-nucleus" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#ffd08a" />
          <stop offset="55%" stopColor="#f59300" />
          <stop offset="100%" stopColor="#c96a00" />
        </radialGradient>
      </defs>
      {["0s", "-2s"].map((delay) => (
        <circle key={delay} cx="200" cy="200" r="30" fill="none" stroke="#f59300" strokeWidth="1.5" className="atom-wave" style={{ animationDelay: delay }} />
      ))}
      {ORBITS.map((orbit) => (
        <g key={orbit.angle} transform={`rotate(${orbit.angle} 200 200)`}>
          <ellipse cx="200" cy="200" rx="175" ry="62" fill="none" stroke="#8fbdb9" strokeOpacity="0.55" strokeWidth="2" />
          <circle r="8" fill="#ffffff" className="atom-electron" style={{ "--start": orbit.start, animationDuration: orbit.duration } as CSSProperties} />
        </g>
      ))}
      <circle cx="200" cy="200" r="26" fill="url(#atom-nucleus)" className="atom-nucleus" />
    </svg>
  );
}

// Form on one half, animation and a short message on the other. Phones show the form first.
export function AuthSplit({ title, messageTitle, message, children }: { title: string; messageTitle: string; message: string; children: ReactNode }) {
  return (
    <div className="-mb-20 grid lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-12 sm:px-6">
        <div className="flex w-full max-w-md flex-col gap-6">
          <h1 className="text-3xl font-semibold">{title}</h1>
          {children}
        </div>
      </div>
      <div className="flex flex-col items-center justify-center gap-8 border-b border-white/10 bg-linear-to-br from-brand-teal-strong to-primary px-6 py-12 text-center text-white">
        <AtomAnimation />
        <div className="max-w-sm animate-in duration-700 fade-in slide-in-from-bottom-4 motion-reduce:animate-none">
          <h2 className="text-3xl font-semibold text-white">{messageTitle}</h2>
          <p className="mt-3 leading-7 text-white/85">{message}</p>
        </div>
      </div>
    </div>
  );
}
