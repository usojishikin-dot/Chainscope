import { WalletDashboard } from "@/components/wallet-dashboard";

export default async function WalletPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  
  return <WalletDashboard defaultAddress={address} />;
}
