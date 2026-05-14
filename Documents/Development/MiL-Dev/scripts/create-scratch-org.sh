#!/bin/bash
# ============================================================
# WEX Scratch Org — Full Setup
# Usage: ./scripts/create-scratch-org.sh [alias]
# Default alias: WEX-Test
# ============================================================

set -e  # stop on any error

ALIAS=${1:-WEX-Test}
DEV_HUB="support_mil@bd-s.com.au"
DAYS=7

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║  WEX Scratch Org Setup                  ║"
echo "║  Alias: $ALIAS"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Step 1: Create scratch org ────────────────────────────────────────────────
echo "▶ [1/5] Creating scratch org ($DAYS days)..."
sf org create scratch \
  --definition-file config/wex-scratch-def.json \
  --alias "$ALIAS" \
  --target-dev-hub "$DEV_HUB" \
  --duration-days $DAYS \
  --set-default \
  --wait 10
echo "✔ Scratch org created"

# ── Step 2: Deploy objects (in batches to avoid SOAP payload limit) ───────────
echo ""
echo "▶ [2/5] Deploying metadata..."

echo "  → Value sets + CMT objects..."
sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/globalValueSets \
  --wait 15 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/standardValueSets \
  --wait 15 --quiet 2>/dev/null || true

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/customMetadata \
  --wait 15 --quiet 2>/dev/null || true

echo "  → Core WEX objects (batch 1)..."
sf project deploy start --target-org "$ALIAS" \
  --metadata "CustomObject:WEX_Allocation_Account__c" \
  --metadata "CustomObject:WEX_Fee_Structure__c" \
  --metadata "CustomObject:WEX_Fee_Tier__c" \
  --metadata "CustomObject:WEX_Season__c" \
  --metadata "CustomObject:WEX_Market_Price__c" \
  --metadata "CustomObject:WEX_API_Log__c" \
  --wait 20 --quiet

echo "  → Core WEX objects (batch 2)..."
sf project deploy start --target-org "$ALIAS" \
  --metadata "CustomObject:WEX_Buy_Order__c" \
  --metadata "CustomObject:WEX_Sell_Order__c" \
  --metadata "CustomObject:WEX_Quote__c" \
  --metadata "CustomObject:WEX_Transaction__c" \
  --metadata "CustomObject:WEX_Notification__c" \
  --metadata "CustomObject:WEX_Notification_Log__c" \
  --wait 20 --quiet

echo "  → TR domain objects..."
sf project deploy start --target-org "$ALIAS" \
  --metadata "CustomObject:WEX_Landholding__c" \
  --metadata "CustomObject:WEX_Title__c" \
  --metadata "CustomObject:WEX_Member__c" \
  --metadata "CustomObject:WEX_Encumbrance__c" \
  --metadata "CustomObject:WEX_Entitlement__c" \
  --metadata "CustomObject:WEX_Audit_Log__c" \
  --wait 20 --quiet

sf project deploy start --target-org "$ALIAS" \
  --metadata "CustomObject:WEX_Allocation_Relationship__c" \
  --metadata "CustomObject:WEX_Landholding_Dealing__c" \
  --metadata "CustomObject:WEX_Transfer__c" \
  --metadata "CustomObject:WEX_Delivery__c" \
  --metadata "CustomObject:WEX_Workday_Document__c" \
  --metadata "CustomObject:WEX_DMS_Sync__c" \
  --wait 20 --quiet

echo "  → Platform events + standard object extensions..."
sf project deploy start --target-org "$ALIAS" \
  --metadata "CustomObject:MarketPriceUpdate__e" \
  --metadata "CustomObject:OrderListed__e" \
  --metadata "CustomObject:OrderSettled__e" \
  --metadata "CustomObject:OrderMatched__e" \
  --metadata "CustomObject:TransferInitiated__e" \
  --metadata "CustomObject:AllocationSuspended__e" \
  --metadata "CustomObject:QuoteExpired__e" \
  --metadata "CustomObject:GovernmentNotificationRequired__e" \
  --wait 20 --quiet

echo "  → Apex classes + triggers..."
sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/classes \
  --wait 30 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/triggers \
  --wait 20 --quiet

echo "  → LWC, labels, tabs, app, flows..."
sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/lwc \
  --wait 20 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/labels \
  --wait 10 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/tabs \
  --wait 10 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/applications \
  --wait 10 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/flows \
  --wait 20 --quiet

echo "  → Groups, queues, permission sets..."
sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/groups \
  --wait 10 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/queues \
  --wait 10 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/permissionsets \
  --wait 20 --quiet

sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/permissionsetgroups \
  --wait 15 --quiet

echo "  → Profile (tab + app visibility)..."
sf project deploy start --target-org "$ALIAS" \
  --source-dir force-app/main/default/profiles \
  --wait 15 --ignore-conflicts --quiet

echo "✔ All metadata deployed"

# ── Step 3: Seed test data ────────────────────────────────────────────────────
echo ""
echo "▶ [3/5] Seeding test data..."
sf apex run \
  --file scripts/apex/seed-data.apex \
  --target-org "$ALIAS"
echo "✔ Test data loaded"

# ── Step 4: Summary ───────────────────────────────────────────────────────────
echo ""
echo "▶ [4/5] Org details..."
sf org display --target-org "$ALIAS" --verbose 2>/dev/null | grep -E "Username|Instance Url|Expiration"

# ── Step 5: Open ─────────────────────────────────────────────────────────────
echo ""
echo "▶ [5/5] Opening org..."
sf org open --target-org "$ALIAS"

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║  ✅  WEX scratch org ready!                             ║"
echo "║                                                          ║"
echo "║  Test accounts:                                          ║"
echo "║    Murray River Farms Pty Ltd     (MRF-001) — Seller    ║"
echo "║    Irrigation Investments Ltd     (IIL-001) — Buyer     ║"
echo "║    Riverland Agricultural Trust   (RAT-001) — Mixed     ║"
echo "║    Southern Water Holdings        (SWH-001) — Mixed     ║"
echo "║                                                          ║"
echo "║  Ready-to-match: IIL buy WE @188 vs MRF sell WE @183   ║"
echo "║  Navigate to: WEX Trading Console app                   ║"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""
