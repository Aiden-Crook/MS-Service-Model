// WEX Seed Data Setup Script
// Run with: sf apex run --file scripts/apex/wex_seed_data.apex --target-org WEX-Build

// ── 1. Current Season ──────────────────────────────────────────────────────────
List<WEX_Season__c> existingSeasons = [
    SELECT Id FROM WEX_Season__c WHERE Is_Current__c = true LIMIT 1
];
if (existingSeasons.isEmpty()) {
    insert new WEX_Season__c(
        Name = 'Season 2025-26',
        Status__c = 'Open',
        Is_Current__c = true,
        Start_Date__c = Date.newInstance(2025, 7, 1),
        End_Date__c = Date.newInstance(2026, 6, 30)
    );
    System.debug('Created current season.');
} else {
    System.debug('Season already exists.');
}

// ── 2. Fee Structures ──────────────────────────────────────────────────────────
List<WEX_Fee_Structure__c> existingFees = [SELECT Id FROM WEX_Fee_Structure__c LIMIT 1];
if (existingFees.isEmpty()) {
    Date today = Date.today();
    Date futureEnd = Date.newInstance(2099, 12, 31);

    List<WEX_Fee_Structure__c> fees = new List<WEX_Fee_Structure__c>{
        new WEX_Fee_Structure__c(
            Name = 'Buy Standard',
            Type__c = 'Buy_Standard',
            Active__c = true,
            Fixed_Fee__c = 0,
            Percentage_Fee__c = 0.5,
            Start_Date__c = today,
            End_Date__c = futureEnd
        ),
        new WEX_Fee_Structure__c(
            Name = 'Sell Standard',
            Type__c = 'Sell_Standard',
            Active__c = true,
            Fixed_Fee__c = 0,
            Percentage_Fee__c = 0.5,
            Start_Date__c = today,
            End_Date__c = futureEnd
        ),
        new WEX_Fee_Structure__c(
            Name = 'Buy Market',
            Type__c = 'Buy_Market',
            Active__c = true,
            Fixed_Fee__c = 10,
            Percentage_Fee__c = 0.25,
            Start_Date__c = today,
            End_Date__c = futureEnd
        ),
        new WEX_Fee_Structure__c(
            Name = 'Sell Market',
            Type__c = 'Sell_Market',
            Active__c = true,
            Fixed_Fee__c = 10,
            Percentage_Fee__c = 0.25,
            Start_Date__c = today,
            End_Date__c = futureEnd
        )
    };
    insert fees;
    System.debug('Created ' + fees.size() + ' fee structures.');
} else {
    System.debug('Fee structures already exist.');
}

// ── 3. Schedule All Batch Jobs ─────────────────────────────────────────────────
try {
    SchedulerBootstrap.scheduleAll();
    System.debug('Scheduled all batch jobs.');
} catch (Exception e) {
    System.debug('Warning scheduling jobs (may already exist): ' + e.getMessage());
}

System.debug('WEX seed data setup complete.');
