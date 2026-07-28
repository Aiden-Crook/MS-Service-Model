// Registry for built-in (first-party, non-database) form-field plugins.
//
// A previous "Stripe Payment" entry here was removed: it collected raw card
// number/expiry/CVC into React state and faked a charge after a timeout
// (no Stripe SDK, no server call, no tokenization) - a real PCI/trust risk
// if it were ever reachable. There is no corresponding Plugin database
// record for it, so it was never actually installable through the Plugin
// Store, but keeping fake payment-collection code dormant in the bundle is
// its own risk. A real payment field would need Stripe Elements (or
// equivalent) for card tokenization plus a server-side PaymentIntent flow -
// not something to fake.
