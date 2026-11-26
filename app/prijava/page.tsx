import Prijava from "@/components/Prijava";

export default async function Page({ searchParams }: { searchParams: Promise<{ greska?: string }> }) {
  const sp = await searchParams;
  return <Prijava greska={sp.greska} />;
}
