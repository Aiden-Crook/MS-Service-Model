/**
 * Custom exception types used across WEX Apex.
 * Centralised here so callers can catch by purpose rather than generic Exception.
 */
public class WEXExceptions {
    public class CommitException extends Exception {}
    public class SettlementException extends Exception {}
    public class EligibilityException extends Exception {}
    public class IntegrationException extends Exception {}
    public class DMSException extends Exception {}
    public class WorkdayException extends Exception {}
    public class BREException extends Exception {}
    public class ValidationException extends Exception {}
    public class CacheException extends Exception {}
    public class ConfigurationException extends Exception {}
}
