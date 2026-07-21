import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, CreditCard, CheckCircle } from 'lucide-react';

interface StripePaymentProps {
  amount: number;
  currency: string;
  clientSecret?: string;
  onComplete: (result: any) => void;
}

export const StripePayment: React.FC<StripePaymentProps> = ({ amount, currency, clientSecret, onComplete }) => {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    // Simulate API call to Stripe
    await new Promise(resolve => setTimeout(resolve, 2000));

    setLoading(false);
    setSuccess(true);

    // Complete the action after a short delay
    setTimeout(() => {
      onComplete({
        success: true,
        transactionId: 'ch_' + Math.random().toString(36).substr(2, 9),
        amount,
        currency
      });
    }, 1500);
  };

  if (success) {
    return (
      <Card className="w-full max-w-md mx-auto border-green-200 bg-green-50">
        <CardContent className="pt-6 flex flex-col items-center justify-center text-center p-6">
          <CheckCircle className="h-12 w-12 text-green-600 mb-4" />
          <h3 className="text-xl font-semibold text-green-900">Payment Successful</h3>
          <p className="text-green-700 mt-2">
            Your payment of {amount} {currency.toUpperCase()} has been processed.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Secure Payment
        </CardTitle>
        <CardDescription>
          Pay {amount} {currency.toUpperCase()} securely via Stripe
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="card">Card Number</Label>
            <Input 
              id="card" 
              placeholder="0000 0000 0000 0000" 
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="expiry">Expiry</Label>
              <Input 
                id="expiry" 
                placeholder="MM/YY" 
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cvc">CVC</Label>
              <Input 
                id="cvc" 
                placeholder="123" 
                value={cvc}
                onChange={(e) => setCvc(e.target.value)}
                required
              />
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Pay Now
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
};
