import { z } from 'zod';

/**
 * Validates Australian phone numbers.
 * Supports:
 * - Mobile: 04xx xxx xxx or +61 4xx xxx xxx
 * - Landline: 02/03/07/08 xxxx xxxx or +61 2/3/7/8 xxxx xxxx
 * - 1300/1800 numbers: 1300 xxx xxx, 1800 xxx xxx
 * - 13 numbers: 13 xx xx
 */
export const isValidAustralianPhone = (val: string) => {
    if (!val) return false;
    
    // Remove spaces, dashes, parentheses, dots
    const cleaned = val.replace(/[\s\-\(\)\.]/g, '');
    
    // 1300, 1800 numbers (10 digits)
    if (cleaned.startsWith('1300') || cleaned.startsWith('1800')) {
        return cleaned.length === 10 && /^\d+$/.test(cleaned);
    }
    
    // 13 numbers (6 digits)
    if (cleaned.startsWith('13')) {
        return cleaned.length === 6 && /^\d+$/.test(cleaned);
    }
    
    // International format (+61...)
    if (cleaned.startsWith('+')) {
        if (!cleaned.startsWith('+61')) return false;
        
        // Check next digit (should be 2, 3, 4, 5, 7, 8)
        // 5 is sometimes used for location independent?
        // Standard geographic: 2, 3, 7, 8. Mobile: 4.
        const afterCountry = cleaned.substring(3);
        if (!/^[2-578]/.test(afterCountry)) return false;
        
        // Should be 9 digits after +61
        return afterCountry.length === 9 && /^\d+$/.test(afterCountry);
    }
    
    // Local format (0...)
    if (cleaned.startsWith('0')) {
         // 02, 03, 04, 05, 07, 08
         const secondDigit = cleaned[1];
         if (!['2','3','4','5','7','8'].includes(secondDigit)) return false;
         
         // Should be 10 digits total
         return cleaned.length === 10 && /^\d+$/.test(cleaned);
    }
    
    return false;
};

export const zAustralianPhone = z.string().refine(isValidAustralianPhone, {
    message: "Invalid Australian phone number. Examples: 0412 345 678, (02) 9876 5432, 1300 000 000"
});
