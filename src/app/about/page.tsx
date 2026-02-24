import Link from "next/link";

export const metadata = {
  title: "Over Nodefy | Marketing Audit Tool",
};

export default function About() {
  return (
    <main className="min-h-screen">
      <nav className="border-b border-gray-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link href="/" className="text-xl font-bold">
            <span className="text-[#0047FF]">Nodefy</span> Audit
          </Link>
          <div className="flex gap-6 text-sm text-gray-400">
            <Link href="/" className="hover:text-white transition-colors">Tool</Link>
            <a href="https://nodefy.nl" target="_blank" rel="noopener" className="text-[#0047FF] hover:text-blue-400 transition-colors">
              nodefy.nl →
            </a>
          </div>
        </div>
      </nav>

      <section className="px-6 py-20 max-w-3xl mx-auto">
        <h1 className="text-4xl font-bold mb-6">Over <span className="text-[#0047FF]">Nodefy</span></h1>
        <div className="space-y-6 text-gray-300 leading-relaxed">
          <p>
            Nodefy is een digital marketing bureau dat bedrijven helpt groeien met data-gedreven strategieën. 
            Van SEO en Google Ads tot social media en conversie-optimalisatie — wij zorgen dat je online zichtbaar bent én resultaat behaalt.
          </p>
          <p>
            Deze gratis audit tool geeft je een instant overzicht van hoe je website presteert op de belangrijkste marketing-onderdelen. 
            Het is een startpunt — wij helpen je graag met de volgende stappen.
          </p>
          <div className="bg-[#111] border border-gray-800 rounded-xl p-8 mt-8">
            <h2 className="text-xl font-semibold mb-4">Wat we doen</h2>
            <ul className="space-y-3 text-gray-400">
              <li className="flex items-start gap-3"><span className="text-[#0047FF]">→</span> Zoekmachineoptimalisatie (SEO)</li>
              <li className="flex items-start gap-3"><span className="text-[#0047FF]">→</span> Google Ads & Meta Ads</li>
              <li className="flex items-start gap-3"><span className="text-[#0047FF]">→</span> Social Media Marketing</li>
              <li className="flex items-start gap-3"><span className="text-[#0047FF]">→</span> Web Development & Design</li>
              <li className="flex items-start gap-3"><span className="text-[#0047FF]">→</span> Marketing Automation</li>
            </ul>
          </div>
          <div className="text-center mt-10">
            <a
              href="https://nodefy.nl"
              target="_blank"
              rel="noopener"
              className="inline-block px-8 py-4 bg-[#0047FF] hover:bg-[#0035cc] rounded-xl font-semibold transition-colors"
            >
              Bezoek nodefy.nl →
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
