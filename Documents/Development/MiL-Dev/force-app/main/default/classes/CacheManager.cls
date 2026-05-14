/**
 * Platform Cache wrapper for WEX caching needs (market prices, quotes, balances).
 * Falls back gracefully if a partition isn't provisioned.
 */
public with sharing class CacheManager {

    private static final String PARTITION_MARKET = 'local.wex_market';
    private static final String PARTITION_QUOTE = 'local.wex_quote';
    private static final String PARTITION_BALANCE = 'local.wex_balance';

    public static Object getMarket(String key) {
        return safeGet(PARTITION_MARKET, key);
    }

    public static void putMarket(String key, Object value, Integer ttlSeconds) {
        safePut(PARTITION_MARKET, key, value, ttlSeconds);
    }

    public static Object getQuote(String key) {
        return safeGet(PARTITION_QUOTE, key);
    }

    public static void putQuote(String key, Object value, Integer ttlSeconds) {
        safePut(PARTITION_QUOTE, key, value, ttlSeconds);
    }

    public static Object getBalance(String key) {
        return safeGet(PARTITION_BALANCE, key);
    }

    public static void putBalance(String key, Object value, Integer ttlSeconds) {
        safePut(PARTITION_BALANCE, key, value, ttlSeconds);
    }

    public static void invalidate(String partition, String key) {
        try {
            Cache.OrgPartition p = Cache.Org.getPartition(partition);
            if (p != null && p.contains(key)) p.remove(key);
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Cache invalidate failed: ' + e.getMessage());
        }
    }

    private static Object safeGet(String partition, String key) {
        try {
            Cache.OrgPartition p = Cache.Org.getPartition(partition);
            return p == null ? null : p.get(key);
        } catch (Exception e) {
            return null;
        }
    }

    private static void safePut(String partition, String key, Object value, Integer ttlSeconds) {
        try {
            Cache.OrgPartition p = Cache.Org.getPartition(partition);
            if (p != null) p.put(key, value, ttlSeconds);
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Cache put failed: ' + e.getMessage());
        }
    }
}
