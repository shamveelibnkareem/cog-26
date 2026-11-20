import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export default function JudgeLoading() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 gap-6 font-sans select-none">
      <LoadingSpinner size="xl" color="#86f5f6" trackColor="#27272a" />
      <div className="text-center space-y-1.5 animate-pulse">
        <h3 className="text-xs font-bold font-mono tracking-widest uppercase text-white">
          JUDGES SCORING CONSOLE
        </h3>
        <p className="text-[0.6875rem] text-zinc-500 font-mono">
          Connecting Isolated Tablet Telemetry...
        </p>
      </div>
    </div>
  );
}
