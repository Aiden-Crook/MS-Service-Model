public with sharing class WEXProfileController {

    @AuraEnabled(cacheable=true)
    public static Map<String, String> getMyProfile() {
        try {
            User u = [SELECT ContactId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
            if (u.ContactId == null) {
                return new Map<String, String>{
                    'firstName'   => UserInfo.getFirstName(),
                    'lastName'    => UserInfo.getLastName(),
                    'email'       => UserInfo.getUserEmail(),
                    'phone'       => '',
                    'mobilePhone' => ''
                };
            }
            Contact c = [
                SELECT FirstName, LastName, Email, Phone, MobilePhone,
                       MailingStreet, MailingCity, MailingState, MailingPostalCode, MailingCountry
                FROM Contact WHERE Id = :u.ContactId LIMIT 1
            ];
            return new Map<String, String>{
                'firstName'       => c.FirstName       != null ? c.FirstName       : '',
                'lastName'        => c.LastName        != null ? c.LastName        : '',
                'email'           => c.Email           != null ? c.Email           : '',
                'phone'           => c.Phone           != null ? c.Phone           : '',
                'mobilePhone'     => c.MobilePhone     != null ? c.MobilePhone     : '',
                'mailingStreet'   => c.MailingStreet   != null ? c.MailingStreet   : '',
                'mailingCity'     => c.MailingCity     != null ? c.MailingCity     : '',
                'mailingState'    => c.MailingState    != null ? c.MailingState    : '',
                'mailingPostalCode' => c.MailingPostalCode != null ? c.MailingPostalCode : '',
                'mailingCountry'  => c.MailingCountry  != null ? c.MailingCountry  : ''
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load profile: ' + e.getMessage());
        }
    }

    @AuraEnabled
    public static void updateMyProfile(
        String firstName, String lastName,
        String email, String phone, String mobilePhone
    ) {
        User u = [SELECT ContactId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
        if (u.ContactId == null) {
            throw new AuraHandledException('No contact record found for your user.');
        }
        try {
            // The Customer Community Plus User profile has read-only on Contact at
            // the object level, so we elevate to without sharing for this DML only.
            // The query above (which determines WHICH contact to update) still runs
            // with sharing so a user cannot update a contact they do not own.
            new ContactWriter().write(new Contact(
                Id          = u.ContactId,
                FirstName   = firstName,
                LastName    = lastName,
                Email       = email,
                Phone       = phone,
                MobilePhone = mobilePhone
            ));
        } catch (Exception e) {
            throw new AuraHandledException('Unable to save profile: ' + e.getMessage());
        }
    }

    private without sharing class ContactWriter {
        void write(Contact c) {
            update c;
        }
    }

    @AuraEnabled
    public static void changePassword(
        String currentPassword, String newPassword, String confirmPassword
    ) {
        if (String.isBlank(newPassword) || String.isBlank(confirmPassword)) {
            throw new AuraHandledException('Please enter and confirm your new password.');
        }
        if (newPassword != confirmPassword) {
            throw new AuraHandledException('New passwords do not match.');
        }
        if (newPassword.length() < 8) {
            throw new AuraHandledException('Password must be at least 8 characters.');
        }
        try {
            Site.changePassword(newPassword, confirmPassword, currentPassword);
        } catch (Exception e) {
            throw new AuraHandledException(
                'Unable to change password. Please check your current password and try again.'
            );
        }
    }
}
