import { LightningElement, api } from 'lwc';

const STATUS_CONFIG = {
    'Draft':       { cls: 'draft',       label: 'Draft' },
    'New':         { cls: 'new',         label: 'New' },
    'Submitted':   { cls: 'submitted',   label: 'Submitted' },
    'In_Progress': { cls: 'in-progress', label: 'In Progress' },
    'Completed':   { cls: 'completed',   label: 'Completed' },
    'Cancelled':   { cls: 'cancelled',   label: 'Cancelled' },
    'On_Hold':     { cls: 'on-hold',     label: 'On Hold' },
};

export default class MilWexStatusBadge extends LightningElement {
    @api status;

    get badgeClass() {
        const cfg = STATUS_CONFIG[this.status];
        return `mil-badge mil-badge--${cfg ? cfg.cls : 'default'}`;
    }

    get label() {
        return STATUS_CONFIG[this.status]?.label ?? this.status ?? '';
    }
}
