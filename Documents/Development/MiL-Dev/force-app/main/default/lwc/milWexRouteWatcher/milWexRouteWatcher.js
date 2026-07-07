import { LightningElement, wire } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';

export default class MilWexRouteWatcher extends LightningElement {
    @wire(CurrentPageReference)
    wiredPageRef(pageRef) {
        this.dispatchEvent(new CustomEvent('routechange', {
            detail: pageRef,
            bubbles: true,
            composed: true
        }));
    }
}
