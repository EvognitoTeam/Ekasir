'use client';

import { useRouter } from 'next/navigation';
import CashierPOS from '@/components/cashier/CashierPOS';
import { useCashier } from '../_providers/CashierProvider';

export default function NewSaleWorkspace() {
  const router = useRouter();
  const { slug, handlePOSSubmit } = useCashier();

  return (
    <div className="cashier-new-sale-workspace h-full min-h-0 w-full bg-[#f4f5f1]">
      <CashierPOS
        onClose={() => router.push(`/${slug}/cashier/new-order`)}
        onSubmitOrder={async (order) => {
          await handlePOSSubmit(order);
          router.push(`/${slug}/cashier/new-order`);
        }}
      />
    </div>
  );
}
