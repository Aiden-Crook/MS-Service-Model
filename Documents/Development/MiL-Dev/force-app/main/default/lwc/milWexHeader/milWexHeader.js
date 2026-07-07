import { LightningElement, wire, api, track } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import getAccessibleAccounts from '@salesforce/apex/WEXAuthController.getAccessibleAccounts';
import milLogoUrl from '@salesforce/resourceUrl/milLogo';
import communityBasePath from '@salesforce/community/basePath';

// Top-level tabs per portal navigation spec (v1.2)
// Water Trades dropdown: Available Trades + My Trades only.
// Trade History is an internal sub-tab of My Trades, not a direct nav destination.
const NAV = [
    { label: 'Home',                url: '' },
    { label: 'My Accounts',         url: 'my-accounts' },
    { label: 'My Service Requests', url: 'my-service-requests' },
    { label: 'Water Orders',        url: 'water-orders' },
    {
        label: 'Water Trades',
        url: 'available-trades',
        children: [
            { label: 'Available Trades', url: 'available-trades' },
            { label: 'My Trades',        url: 'my-trades' },
        ]
    },
    { label: 'Invoices & Payments', url: 'invoices' },
];

export default class MilWexHeader extends NavigationMixin(LightningElement) {
    @track _routeVersion = 0;

    @track menuOpen = false;
    @track openDropdown = null;
    @track accountMenuOpen = false;
    @track _accounts = [];
    @track _activeAccount = null;

    @wire(getAccessibleAccounts)
    wiredAccounts({ data }) {
        if (data && data.length) {
            this._accounts = data;
            const storedId = localStorage.getItem('wex_activeAccountId');
            const match = storedId && data.find(a => a.id === storedId);
            this._activeAccount = match || data[0];
        }
    }

    siteLogo = milLogoUrl;

    connectedCallback() {
        this._handleOutsideClick = this.handleOutsideClick.bind(this);
        window.addEventListener('click', this._handleOutsideClick);
    }

    disconnectedCallback() {
        window.removeEventListener('click', this._handleOutsideClick);
    }

    handleRouteChange() {
        this._routeVersion += 1;
    }

    handleOutsideClick(evt) {
        const path = evt.composedPath();
        if (this.openDropdown && !path.some(el => el.classList && el.classList.contains('mil-nav__item'))) {
            this.openDropdown = null;
        }
        if (this.accountMenuOpen && !path.some(el => el.classList && el.classList.contains('mil-account-switcher__control'))) {
            this.accountMenuOpen = false;
        }
    }

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get profileUrl() {
        return `${this._base}/profile`;
    }

    get hasMultipleAccounts() {
        return this._accounts.length > 1;
    }

    get switchableAccounts() {
        const activeId = this._activeAccount && this._activeAccount.id;
        return this._accounts.filter(a => a.id !== activeId);
    }

    get activeAccountName() {
        return this._activeAccount ? this._activeAccount.name : null;
    }

    get accountMenuClass() {
        return `mil-account-menu${this.accountMenuOpen ? ' mil-account-menu--open' : ''}`;
    }

    get navItems() {
        // eslint-disable-next-line no-unused-vars
        const _ref = this._routeVersion; // reactive dep — re-runs on LWR client-side navigation
        const base = this._base;
        const current = window.location.pathname;
        return NAV.map(n => {
            const href = n.url ? `${base}/${n.url}` : `${base}/`;
            const hasChildren = !!(n.children && n.children.length);
            const isOpen = this.openDropdown === n.label;
            const isActive = n.url
                ? current.includes(`/${n.url}`)
                : current === `${base}/` || current === base;
            const children = (n.children || []).map(c => ({
                label: c.label,
                href: `${base}/${c.url}`,
                isActive: current.includes(`/${c.url}`),
            }));
            return {
                label: n.label,
                href,
                hasChildren,
                isOpen,
                isActive,
                children,
                btnClass: `mil-nav__toggle${isActive ? ' mil-nav__toggle--active' : ''}${isOpen ? ' mil-nav__toggle--open' : ''}`,
                cssClass: `mil-nav__link${isActive ? ' mil-nav__link--active' : ''}`,
                dropdownClass: `mil-nav__dropdown${isOpen ? ' mil-nav__dropdown--open' : ''}`,
            };
        });
    }

    get mobileNavItems() {
        const base = this._base;
        const items = [];
        NAV.forEach(n => {
            if (n.children && n.children.length) {
                items.push({ label: n.label, href: null, isGroup: true });
                n.children.forEach(c => items.push({ label: c.label, href: `${base}/${c.url}`, isGroup: false }));
            } else {
                items.push({ label: n.label, href: n.url ? `${base}/${n.url}` : `${base}/`, isGroup: false });
            }
        });
        return items;
    }

    toggleDropdown(evt) {
        evt.stopPropagation();
        const label = evt.currentTarget.dataset.label;
        this.openDropdown = this.openDropdown === label ? null : label;
        this.accountMenuOpen = false;
    }

    closeAll() {
        this.openDropdown = null;
        this.accountMenuOpen = false;
    }

    toggleAccountMenu(evt) {
        evt.stopPropagation();
        this.accountMenuOpen = !this.accountMenuOpen;
        this.openDropdown = null;
    }

    selectAccount(evt) {
        const id = evt.currentTarget.dataset.id;
        const name = evt.currentTarget.dataset.name;
        this._activeAccount = { id, name };
        this.accountMenuOpen = false;
        localStorage.setItem('wex_activeAccountId', id);
        this.dispatchEvent(new CustomEvent('accountswitch', {
            detail: { accountId: id, accountName: name },
            bubbles: true,
            composed: true
        }));
    }

    navigateHome(evt) {
        evt.preventDefault();
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: { name: 'Home' }
        });
    }

    toggleMenu() { this.menuOpen = !this.menuOpen; }
    closeMenu()  { this.menuOpen = false; }
}
