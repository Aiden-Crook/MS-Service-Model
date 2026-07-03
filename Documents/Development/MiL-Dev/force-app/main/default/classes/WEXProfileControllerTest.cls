@IsTest
private class WEXProfileControllerTest {

    @TestSetup
    static void setup() {
        Account acc = new Account(
            Name = 'Profile Test Account',
            ABN__c = '50110219460',
            ACN__c = '110219460'
        );
        insert acc;
        Contact con = new Contact(
            FirstName = 'Jane', LastName = 'Doe',
            Email = 'jane@example.com', Phone = '0299999999',
            MobilePhone = '0411111111', AccountId = acc.Id
        );
        insert con;
    }

    @IsTest
    static void testGetMyProfile_returnsMap() {
        Test.startTest();
        Map<String, String> profile = WEXProfileController.getMyProfile();
        Test.stopTest();
        System.assertNotEquals(null, profile, 'Expected non-null profile map');
        System.assert(profile.containsKey('firstName'), 'Expected firstName key');
        System.assert(profile.containsKey('email'), 'Expected email key');
    }

    @IsTest
    static void testUpdateMyProfile_noContactThrows() {
        // Internal test user has no ContactId — must throw gracefully
        Test.startTest();
        Boolean threw = false;
        try {
            WEXProfileController.updateMyProfile('A', 'B', 'a@b.com', '0200000000', '0400000000');
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();
        System.assertEquals(true, threw, 'Expected AuraHandledException when no contact');
    }

    @IsTest
    static void testChangePassword_mismatchThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXProfileController.changePassword('OldPass1!', 'NewPass1!', 'Different1!');
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();
        System.assertEquals(true, threw, 'Expected AuraHandledException for password mismatch');
    }

    @IsTest
    static void testChangePassword_shortPasswordThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXProfileController.changePassword('OldPass1!', 'short', 'short');
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();
        System.assertEquals(true, threw, 'Expected AuraHandledException for short password');
    }

    @IsTest
    static void testChangePassword_blankThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXProfileController.changePassword('OldPass1!', '', '');
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();
        System.assertEquals(true, threw, 'Expected AuraHandledException for blank password');
    }
}
