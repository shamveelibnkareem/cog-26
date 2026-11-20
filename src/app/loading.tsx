import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export default function GlobalLoading() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 gap-6 font-sans select-none">
      <div className="relative flex items-center justify-center">
        <LoadingSpinner size="xl" color="#B4D3D9" trackColor="#27272a" />
      </div>
      <div className="text-center space-y-1.5 animate-pulse">
        <h3 className="text-xs font-bold font-mono tracking-widest uppercase text-white">
          COGNIZIUM 26 • INTER-CAMPUS FEST
        </h3>
        <p className="text-[0.6875rem] text-zinc-500 font-mono">
          Synchronizing Live Event Feeds & Leaderboard...
        </p>
      </div>
    </div>
  );
}
