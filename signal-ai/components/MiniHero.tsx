"use client";

interface MiniHeroProps {
    title: string;
    subtitle: string;
    badge?: string;
}

export function MiniHero({ title, subtitle, badge }: MiniHeroProps) {
    return (
        <section className="bg-[#f4f8fd] pt-24 pb-12">
            <div className="max-w-4xl mx-auto text-center px-6">
                {badge && (
                    <span className="inline-block px-4 py-1.5 mb-4 text-xs font-semibold text-[#bf0462] bg-white border border-[#e1e1e1] rounded-full">
                        {badge}
                    </span>
                )}

                <h1 className="text-3xl md:text-4xl font-bold text-[#26134d] mb-3 tracking-tight">
                    {title}
                </h1>

                <p className="text-base text-[#6e7680] max-w-xl mx-auto">
                    {subtitle}
                </p>
            </div>
        </section>
    );
}
