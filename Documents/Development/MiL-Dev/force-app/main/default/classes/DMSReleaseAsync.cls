/**
 * Async wrapper for DMS reservation release.
 */
public with sharing class DMSReleaseAsync {

    @future(callout=true)
    public static void releaseReservation(String accountCode, String reservationId) {
        try {
            DMSService.release(accountCode, reservationId);
        } catch (Exception e) {
            System.debug(LoggingLevel.ERROR, 'DMS release failed: ' + e.getMessage());
        }
    }
}
