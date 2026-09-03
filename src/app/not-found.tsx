import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-black text-white p-4 font-mono">
      <h1 className="text-4xl font-extrabold text-[#86f5f6] mb-2">404</h1>
      <p className="text-zinc-400 mb-6">Page Not Found</p>
      <Link
        href="/"
        className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-semibold hover:border-zinc-700 transition-colors"
      >
        Return Home
      </Link>
    </div>
  );
}
