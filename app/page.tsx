import { RetroComputer } from "@/components/retro-computer";
import {
  mergeSitesWithEverythingMoe,
  readLocalEmSites,
  readLocalGraveyardSites,
  readLocalRankHistory,
} from "@/lib/everythingmoe";
import { fetchAllSites } from "@/lib/sites-server";
import { checkAllSitesHealth } from "@/lib/site-health";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "NothingMoe",
  url: "https://nothingmoe.com",
  description: "nothing here is dog shit — that shady corner of the internet where the UI actually feels good.",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ view }, localSites] = await Promise.all([searchParams, fetchAllSites()]);
  const emSites = readLocalEmSites();
  const graveyardSites = readLocalGraveyardSites();
  const rankHistory = readLocalRankHistory();
  const sites = mergeSitesWithEverythingMoe(localSites, emSites);
  const healthMap = await checkAllSitesHealth(sites.slice(0, 15));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <RetroComputer
        sites={sites}
        graveyardSites={graveyardSites}
        healthMap={healthMap}
        rankHistory={rankHistory}
        initialOpen={view === "arena"}
      />
    </>
  );
}
