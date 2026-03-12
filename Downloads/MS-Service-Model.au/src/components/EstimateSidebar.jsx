import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calculator, Calendar, Tag, ArrowRight, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../utils/calculatorLogic';

const EstimateSidebar = ({ estimate, onSubmit }) => {
    const hasSelected = estimate.total > 0;

    return (
        <div className="sticky top-8">
            <div className="enterprise-card overflow-hidden">
                <div className="bg-white p-8 border-b border-blitzy-100">
                    <div className="flex items-center gap-2 mb-3 text-slate-500">
                        <Calculator className="w-5 h-5" />
                        <span className="text-xs font-bold uppercase tracking-[0.2em]">Project Estimate</span>
                    </div>
                    <div className="text-5xl font-black text-blitzy-navy tracking-tighter mb-4">
                        {hasSelected ? formatCurrency(estimate.total) : '$0'}
                    </div>
                    {estimate.discount > 0 && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 bg-blitzy-accent/10 border border-blitzy-accent/20 rounded-full text-blitzy-accent text-xs font-black uppercase tracking-wider"
                        >
                            <Tag className="w-3 h-3" />
                            SAVING {estimate.discountRate}% ( -{formatCurrency(estimate.discount)} )
                        </motion.div>
                    )}
                </div>

                <div className="p-8 space-y-8 bg-blitzy-50/50">
                    <div className="space-y-4">
                        <div className="flex justify-between items-center py-3 border-b border-blitzy-200/50">
                            <div className="flex items-center gap-3 text-slate-600">
                                <Calendar className="w-5 h-5 text-blitzy-accent" />
                                <span className="font-medium">Estimated Duration</span>
                            </div>
                            <span className="font-bold text-blitzy-navy text-lg">{hasSelected ? `${estimate.duration} Months` : '--'}</span>
                        </div>

                        <div className="flex justify-between items-center py-3 border-b border-blitzy-200/50">
                            <div className="flex items-center gap-3 text-slate-600">
                                <TrendingUp className="w-5 h-5 text-blitzy-accent" />
                                <span className="font-medium">ROI Timeline</span>
                            </div>
                            <span className="font-bold text-blitzy-navy text-lg">{hasSelected ? '6-8 Months' : '--'}</span>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <button
                            disabled={!hasSelected}
                            onClick={onSubmit}
                            className="primary-button w-full flex items-center justify-center gap-3 py-4 text-lg group shadow-blitzy-navy/10"
                        >
                            Get Detailed Quote
                            <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                        </button>
                        <p className="text-[10px] text-center text-slate-400 font-bold uppercase tracking-[0.1em] leading-relaxed">
                            *Prices are in AUD and approximate - may vary based on specific requirements
                        </p>
                    </div>
                </div>
            </div>

            <div className="mt-6 enterprise-card p-6 flex items-center gap-4 bg-white border-blitzy-accent/10">
                <div className="w-12 h-12 rounded-full bg-blitzy-accent/10 flex items-center justify-center shrink-0">
                    <div className="w-3 h-3 rounded-full bg-blitzy-accent animate-ping" />
                </div>
                <div>
                    <h5 className="text-sm font-bold text-blitzy-navy">Need a custom feature?</h5>
                    <p className="text-xs text-slate-500 leading-snug">Our experts can tailor a roadmap specifically for your business goals.</p>
                </div>
            </div>
        </div>
    );
};

export default EstimateSidebar;
