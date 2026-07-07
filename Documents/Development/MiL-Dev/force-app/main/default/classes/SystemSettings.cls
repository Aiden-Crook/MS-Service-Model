/**
 * Thin wrapper over WEX_System_Setting__mdt for runtime constants.
 * Cached per transaction.
 */
public with sharing class SystemSettings {

    private static Map<String, String> cache;

    public static Integer getInt(String name, Integer defaultValue) {
        String v = getString(name, null);
        if (v == null) return defaultValue;
        try { return Integer.valueOf(v); } catch (Exception e) { return defaultValue; }
    }

    public static Decimal getDecimal(String name, Decimal defaultValue) {
        String v = getString(name, null);
        if (v == null) return defaultValue;
        try { return Decimal.valueOf(v); } catch (Exception e) { return defaultValue; }
    }

    public static String getString(String name, String defaultValue) {
        if (cache == null) loadCache();
        return cache.containsKey(name) ? cache.get(name) : defaultValue;
    }

    public static Boolean getBoolean(String name, Boolean defaultValue) {
        String v = getString(name, null);
        if (v == null) return defaultValue;
        return v.equalsIgnoreCase('true') || v == '1';
    }

    private static void loadCache() {
        cache = new Map<String, String>();
        for (WEX_System_Setting__mdt s : [
            SELECT DeveloperName, Value__c
            FROM WEX_System_Setting__mdt
        ]) {
            cache.put(s.DeveloperName, s.Value__c);
        }
    }

    public static Boolean isFeatureEnabled(String flagName) {
        for (Feature_Flag__mdt f : [
            SELECT Enabled__c FROM Feature_Flag__mdt
            WHERE DeveloperName = :flagName LIMIT 1
        ]) {
            return f.Enabled__c;
        }
        return false;
    }
}
