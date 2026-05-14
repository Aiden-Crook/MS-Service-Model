/**
 * Simple v4 UUID generator using Apex Crypto.
 * Used for WEX_Quote__c.Quote_UUID__c.
 */
public class UUIDGenerator {

    public static String newUUID() {
        Blob b = Crypto.generateAesKey(128);
        String h = EncodingUtil.convertToHex(b);
        return h.substring(0, 8) + '-' +
               h.substring(8, 12) + '-' +
               '4' + h.substring(13, 16) + '-' +
               String.valueOf(Math.mod('0123456789abcdef'.indexOf(h.substring(16, 17).toLowerCase()), 4) + 8) + h.substring(17, 20) + '-' +
               h.substring(20, 32);
    }
}
