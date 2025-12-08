"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavHeader() {
    const pathname = usePathname();
    const isSignal = pathname === "/signal";

    return (
        <nav className="fixed top-0 left-0 right-0 z-50 bg-[#26134d]">
            <div className="max-w-7xl mx-auto px-6">
                <div className="flex items-center justify-between h-14">
                    {/* Logo */}
                    <Link href="/" className="flex items-center gap-1.5 group">
                        <span className="text-xl font-bold text-white transition-opacity group-hover:opacity-80">Signal</span>
                        <span className="text-xl font-bold text-[#bf0462]">AI</span>
                    </Link>

                    {/* Centered Navigation Links - VWO Style */}
                    <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-8">
                        <Link
                            href="/"
                            className={`relative text-sm font-medium text-white transition-all py-4 ${!isSignal
                                    ? "opacity-100"
                                    : "opacity-70 hover:opacity-100"
                                }`}
                        >
                            Fast Lane
                            {/* Active underline */}
                            {!isSignal && (
                                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
                            )}
                        </Link>
                        <Link
                            href="/signal"
                            className={`relative text-sm font-medium text-white transition-all py-4 ${isSignal
                                    ? "opacity-100"
                                    : "opacity-70 hover:opacity-100"
                                }`}
                        >
                            Daily Signal
                            {/* Active underline */}
                            {isSignal && (
                                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
                            )}
                        </Link>
                    </div>

                    {/* Right side - empty or can add login later */}
                    <div className="w-24" />
                </div>
            </div>
        </nav>
    );
}
