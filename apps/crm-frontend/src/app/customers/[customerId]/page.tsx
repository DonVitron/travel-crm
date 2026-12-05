import { Suspense } from "react";
import CustomerProfileClient from "./CustomerProfileClient";

export const dynamic = "force-dynamic";

export default function CustomerProfilePage({ params }: { params: Promise<{ customerId: string }> }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
      </div>
    }>
      <CustomerProfileClient params={params} />
    </Suspense>
  );
}