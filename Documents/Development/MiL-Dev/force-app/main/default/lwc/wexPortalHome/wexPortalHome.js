import { LightningElement } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import userId from '@salesforce/user/Id';

export default class WexPortalHome extends NavigationMixin(LightningElement) {
    userId = userId;

    get isAuthenticated() {
        return !!this.userId;
    }

    navigateToMyAccounts() {
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: {
                name: 'my-accounts'
            }
        });
    }

    navigateToPlaceOrder() {
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: {
                name: 'place-order'
            }
        });
    }

    navigateToMyOrders() {
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: {
                name: 'my-orders'
            }
        });
    }

    navigateToMarket() {
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: { name: 'market' }
        });
    }

    navigateToLogin() {
        this[NavigationMixin.Navigate]({
            type: 'comm__loginPage',
            attributes: {
                actionName: 'login'
            }
        });
    }
}
