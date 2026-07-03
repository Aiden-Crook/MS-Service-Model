import { LightningElement, api } from 'lwc';

const CLASS_MAP = {
    'Received':             'received',
    'In Progress':          'in-progress',
    'Awaiting Information': 'awaiting',
    'Completed':            'completed',
    'Cancelled':            'cancelled',
};

export default class MilWexStatusBadge extends LightningElement {
    @api status;

    get badgeClass() {
        const key = CLASS_MAP[this.status] || 'default';
        return `mil-badge mil-badge--${key}`;
    }
}
