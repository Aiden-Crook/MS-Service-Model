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
            MobilePhone = '0411111111', AccountId = acc.Id,
            MailingStreet = '1 River Road', MailingCity = 'Deniliquin',
            MailingState = 'NSW', MailingPostalCode = '2710', MailingCountry = 'Australia'
        );
        insert con;
        // The Account owner must have a role before a portal user can be inserted.
        // System.runAs lifts the mixed-DML restriction so we can update the running
        // user's role and insert the Community user in the same test setup block.
        UserRole r;
        List<UserRole> roles = [SELECT Id FROM UserRole LIMIT 1];
        if (roles.isEmpty()) {
            r = new UserRole(Name = 'Test Role', DeveloperName = 'Test_Role', RollupDescription = 'Test');
            insert r;
        } else {
            r = roles[0];
        }
        System.runAs(new User(Id = UserInfo.getUserId())) {
            update new User(Id = UserInfo.getUserId(), UserRoleId = r.Id);
            Profile p = [SELECT Id FROM Profile WHERE Name = 'Customer Community Plus User' LIMIT 1];
            User u = new User(
                FirstName = 'Jane', LastName = 'Doe',
                Email = 'jane@example.com',
                Username = 'jane@example.com.profiletest',
                Alias = 'jdoe', ProfileId = p.Id, ContactId = con.Id,
                LocaleSidKey = 'en_AU', LanguageLocaleKey = 'en_US',
                TimeZoneSidKey = 'Australia/Sydney', EmailEncodingKey = 'UTF-8',
                CommunityNickname = 'jdoe001'
            );
            insert u;
        }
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

    @IsTest
    static void testGetMyProfile_withContact() {
        User portalUser = [SELECT Id FROM User WHERE Username = 'jane@example.com.profiletest' LIMIT 1];
        Test.startTest();
        Map<String, String> profile;
        System.runAs(portalUser) {
            profile = WEXProfileController.getMyProfile();
        }
        Test.stopTest();
        System.assertEquals('Jane', profile.get('firstName'), 'Expected firstName to be Jane');
        System.assertEquals('jane@example.com', profile.get('email'), 'Expected email to be jane@example.com');
        System.assertEquals('1 River Road', profile.get('mailingStreet'), 'Expected mailingStreet');
        System.assertEquals('Deniliquin', profile.get('mailingCity'), 'Expected mailingCity');
        System.assertEquals('2710', profile.get('mailingPostalCode'), 'Expected mailingPostalCode');
    }

    @IsTest
    static void testUpdateMyProfile_updatesContact() {
        User portalUser = [SELECT Id, ContactId FROM User WHERE Username = 'jane@example.com.profiletest' LIMIT 1];
        Test.startTest();
        System.runAs(portalUser) {
            WEXProfileController.updateMyProfile('Updated', 'Name', 'updated@example.com', '0299998888', '0411998877');
        }
        Test.stopTest();
        Contact con = [SELECT FirstName, Phone FROM Contact WHERE Id = :portalUser.ContactId LIMIT 1];
        System.assertEquals('Updated', con.FirstName, 'Expected FirstName to be Updated');
        System.assertEquals('0299998888', con.Phone, 'Expected Phone to be 0299998888');
    }
}
