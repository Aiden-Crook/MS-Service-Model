import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import ApprovalClient from './ApprovalClient';

export default async function ApprovalPage({ params }: { params: Promise<{ token: string }> }) {
  const resolvedParams = await params;
  
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin" /></div>}>
      <ApprovalClient params={resolvedParams} />
    </Suspense>
  );
}
