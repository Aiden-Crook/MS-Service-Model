/**
 * Registers all WEX scheduled jobs. Run once from anonymous Apex after deploy:
 *   SchedulerBootstrap.scheduleAll();
 *
 * Cron strings come from §17.17 of the build spec.
 */
public with sharing class SchedulerBootstrap {

    public static void scheduleAll() {
        // Salesforce System.schedule only accepts single integers for seconds/minutes
        scheduleJob('WEX Quote Auto-Expire', '0 0 * * * ?', new QuoteExpiryScheduler());
        scheduleJob('WEX Market Alert Evaluator', '0 30 * * * ?', new MarketAlertScheduler());
        scheduleJob('WEX Order Auto-Cancel', '0 0 1 * * ?', new OrderAutoCancelScheduler());
        scheduleJob('WEX Order Reminder', '0 0 9 * * ?', new OrderReminderScheduler());
        scheduleJob('WEX Market Price Snapshot', '0 0 17 * * ?', new MarketPriceSnapshotBatch());
        scheduleJob('WEX Workday Reconciliation', '0 0 6 * * ?', new WorkdayReconciliationBatch());
        scheduleJob('WEX DMS Balance Refresh 0', '0 0 0 * * ?', new DMSBalanceRefreshBatch());
        scheduleJob('WEX DMS Balance Refresh 6', '0 0 6 * * ?', new DMSBalanceRefreshBatch());
        scheduleJob('WEX DMS Balance Refresh 12', '0 0 12 * * ?', new DMSBalanceRefreshBatch());
        scheduleJob('WEX DMS Balance Refresh 18', '0 0 18 * * ?', new DMSBalanceRefreshBatch());
        scheduleJob('WEX Audit Log Archive', '0 0 2 * * ?', new AuditLogArchiveBatch());
    }

    private static void scheduleJob(String jobName, String cron, Schedulable job) {
        try {
            System.schedule(jobName, cron, job);
        } catch (Exception e) {
            System.debug('Job already scheduled or error: ' + jobName + ' — ' + e.getMessage());
        }
    }
}
