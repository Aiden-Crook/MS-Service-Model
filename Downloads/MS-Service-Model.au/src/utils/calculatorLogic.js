/**
 * Pricing Constants based on Blitzy's Calculator Analysis
 */

export const BASE_DEVELOPER_COST = 40000;

export const MULTIPLIERS = {
    complexity: {
        basic: 1.0,
        standard: 1.5,
        premium: 2.0,
    },
    companySize: {
        small: 1.0,
        medium: 1.5,
        large: 2.0,
        enterprise: 2.5,
    },
    timeline: {
        rush: 2.0,
        standard: 1.0,
        flexible: 0.8,
    }
};

export const SERVICES = [
    {
        id: 'd365-ce',
        name: 'D365 Customer Engagement (CRM)',
        baseUnits: 3.5,
        category: 'crm',
        subServices: [
            { id: 'sales-hub', name: 'Sales Hub' },
            { id: 'customer-service-hub', name: 'Customer Service Hub' },
            { id: 'field-service', name: 'Field Service' },
            { id: 'marketing', name: 'Marketing' }
        ]
    },
    {
        id: 'power-platform',
        name: 'Power Platform & Automation',
        baseUnits: 2.0,
        category: 'automation',
        subServices: [
            { id: 'power-platform-dev', name: 'Power Platform Development' },
            { id: 'power-automate', name: 'Power Automate Implementation' },
            { id: 'azure-logic-apps', name: 'Azure Logic Apps Integration' },
            { id: 'power-pages', name: 'Power Pages Portal' }
        ]
    },
    {
        id: 'data-migration',
        name: 'Data Migration (ETL)',
        baseUnits: 1.5,
        category: 'migration',
        subServices: [
            { id: 'data-engineer', name: 'Data Engineer' },
            { id: 'ssis-expert', name: 'SSIS or Azure Pipelines Expert' },
            { id: 'data-scientist', name: 'Data Scientist' }
        ]
    },
    {
        id: 'microsoft-fabric',
        name: 'Microsoft Fabric Platform',
        baseUnits: 3.0,
        category: 'data-architecture',
        subServices: [
            { id: 'fabric-lakehouse-architect', name: 'Fabric Lakehouse Architect' },
            { id: 'fabric-data-warehouse-expert', name: 'Fabric Data Warehouse Expert' },
            { id: 'fabric-real-time-analytics', name: 'Fabric Real-time Analytics Specialist' },
            { id: 'fabric-data-agent-consultant', name: 'Fabric Data Agent Consultant' }
        ]
    },
    {
        id: 'advanced-analytics',
        name: 'Advanced Analytics & AI',
        baseUnits: 4.0,
        category: 'data-architecture',
        subServices: [
            { id: 'medallion-architecture', name: 'Medallion Architecture' },
            { id: 'fabric-semantic-modeling', name: 'Fabric Semantic Modeling & Power BI' }
        ]
    },
    {
        id: 'marketing-add-ons',
        name: 'Marketing & Add-ons',
        baseUnits: 2.0,
        category: 'crm',
        subServices: [
            { id: 'marketing-journeys', name: 'D365CE Marketing Journeys' }
        ]
    }
];

export const CATEGORY_MULTIPLIERS = {
    crm: 1.0,
    automation: 1.0,
    integration: 1.1,
    migration: 1.1,
    'data-architecture': 1.6,
};

/**
 * Calculate the total price based on selection
 */
export const calculatePrice = (selectedIds, complexity, companySize, timeline) => {
    if (selectedIds.length === 0) return { total: 0, duration: 0, discount: 0 };

    // Collect all selected units (from parent services or sub-services)
    let baseUnitsTotal = 0;

    selectedIds.forEach(id => {
        // Check main services
        const mainService = SERVICES.find(s => s.id === id);
        if (mainService) {
            const categoryMult = CATEGORY_MULTIPLIERS[mainService.category] || 1.0;
            baseUnitsTotal += (mainService.baseUnits * categoryMult);
        }

        // Check sub-services
        SERVICES.forEach(s => {
            const sub = s.subServices.find(ss => ss.id === id);
            if (sub) {
                // Usually sub-services have a fraction of the parent or their own weighting
                // The report suggests specific weights for some. I'll use a standard 0.5 for sub-services 
                // unless specified, but for simplicity here I'll just check if it's a sub-service
                // and add a nominal weight if the parent isn't selected.
                // Actually, let's just use the selected IDs and look up their specific weights
                // from the extracted data.
                const weightingMap = {
                    'power-automate': 2.0,
                    'azure-logic-apps': 2.2,
                    'data-scientist': 1.5,
                    'marketing-journeys': 2.0
                };
                baseUnitsTotal += (weightingMap[id] || 0.8);
            }
        });
    });

    const baseSum = baseUnitsTotal * BASE_DEVELOPER_COST;

    // Apply Parameter Multipliers
    const complexityMult = MULTIPLIERS.complexity[complexity] || 1.0;
    const sizeMult = MULTIPLIERS.companySize[companySize] || 1.0;
    const timelineMult = MULTIPLIERS.timeline[timeline] || 1.0;

    let grossTotal = baseSum * complexityMult * sizeMult * timelineMult;

    // Determine Volume Discount (15% over $300k as per report)
    let discountRate = 0;
    if (grossTotal > 300000) discountRate = 0.15;
    else if (grossTotal > 150000) discountRate = 0.10;
    else if (grossTotal > 75000) discountRate = 0.05;

    const discountAmount = grossTotal * discountRate;
    const finalTotal = grossTotal - discountAmount;

    // Estimate Duration in months
    // Original baseline: ~12 months for 3.5 units
    const baseWeeksPerUnit = 3.5;
    const adjustedDurationWeeks = (baseUnitsTotal * baseWeeksPerUnit) * (complexityMult) * (timeline === 'rush' ? 0.6 : timeline === 'flexible' ? 1.4 : 1.0);
    const adjustedDurationMonths = adjustedDurationWeeks / 4.33;

    return {
        subtotal: grossTotal,
        discount: discountAmount,
        discountRate: discountRate * 100,
        total: finalTotal,
        duration: Math.round(adjustedDurationMonths),
    };
};

export const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-AU', {
        style: 'currency',
        currency: 'AUD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(amount) + ' AUD';
};
